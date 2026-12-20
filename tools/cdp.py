"""Stdlib-only Chrome DevTools client for playtesting (Chrome must listen on :9222, or $CDP_PORT; e.g. `meta browser.page launch [-p PORT]`).
usage:
  python3 tools/cdp.py goto <url> [wait_s]     navigate, report console errors/exceptions during load
  python3 tools/cdp.py eval '<js>'            evaluate JS (promises awaited), print JSON result + errors
  python3 tools/cdp.py watch [s]               listen for console errors/exceptions for s seconds
  python3 tools/cdp.py shot <path.png>        screenshot the viewport (1600x900)
"""
import base64, json, os, socket, struct, sys, time, urllib.request

PORT = int(os.environ.get('CDP_PORT', 9222))  # CDP_PORT=9333 to drive a second browser

class WS:
    def __init__(self, url):
        host_port, path = url[len("ws://"):].split("/", 1)
        host, port = host_port.split(":")
        self.s = socket.create_connection((host, int(port)))
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET /{path} HTTP/1.1\r\nHost: {host_port}\r\nUpgrade: websocket\r\n"
                        f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.s.recv(4096)
        self.extra = buf.split(b"\r\n\r\n", 1)[1]
        self.id = 0

    def _read(self, n):
        while len(self.extra) < n:
            chunk = self.s.recv(1 << 20)
            if not chunk:
                raise EOFError
            self.extra += chunk
        out, self.extra = self.extra[:n], self.extra[n:]
        return out

    def send(self, method, **params):
        self.id += 1
        data = json.dumps({"id": self.id, "method": method, "params": params}).encode()
        hdr = bytearray([0x81])
        n = len(data)
        if n < 126: hdr.append(0x80 | n)
        elif n < 65536: hdr += bytes([0x80 | 126]) + struct.pack(">H", n)
        else: hdr += bytes([0x80 | 127]) + struct.pack(">Q", n)
        mask = os.urandom(4)
        self.s.sendall(bytes(hdr) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
        return self.id

    def recv(self):
        msg = b""
        while True:
            b1, b2 = self._read(2)
            n = b2 & 0x7F
            if n == 126: n = struct.unpack(">H", self._read(2))[0]
            elif n == 127: n = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(n)
            msg += payload
            if b1 & 0x80:
                return json.loads(msg)

    def call(self, method, **params):
        i = self.send(method, **params)
        while True:
            m = self.recv()
            if m.get("method") == "Runtime.consoleAPICalled" and m["params"]["type"] in ("error", "warning"):
                print("  console:", " ".join(str(a.get("value", a.get("description", ""))) for a in m["params"]["args"])[:300])
            if m.get("method") == "Runtime.exceptionThrown":
                print("  EXCEPTION:", m["params"]["exceptionDetails"].get("exception", {}).get("description", m["params"])[:500])
            if m.get("id") == i:
                return m.get("result", m)



def connect():
    pages = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json"))
    page = next(p for p in pages if p["type"] == "page")
    ws = WS(page["webSocketDebuggerUrl"])
    ws.call("Runtime.enable")
    ws.call("Page.enable")
    ws.call("Network.enable")
    ws.call("Network.setCacheDisabled", cacheDisabled=True)
    ws.call("Emulation.setDeviceMetricsOverride", width=1600, height=900, deviceScaleFactor=1, mobile=False)
    return ws


def drain(ws, seconds):
    end = time.time() + seconds
    ws.s.settimeout(0.2)
    while time.time() < end:
        try:
            ws.call("Runtime.evaluate", expression="0")
        except Exception:
            pass
        time.sleep(0.2)


def main():
    cmd, args = sys.argv[1], sys.argv[2:]
    ws = connect()
    if cmd == "goto":
        ws.call("Page.navigate", url=args[0])
        drain(ws, float(args[1]) if len(args) > 1 else 4)
        print("loaded", args[0])
    elif cmd == "eval":
        r = ws.call("Runtime.evaluate", expression=args[0], returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in r:
            print("EXCEPTION:", r["exceptionDetails"].get("exception", {}).get("description", r["exceptionDetails"]))
        else:
            print(json.dumps(r.get("result", {}).get("value"), indent=1))
    elif cmd == "watch":
        drain(ws, float(args[0]) if args else 5)
        print("watched", args[0] if args else 5, "s")
    elif cmd == "shot":
        shot = ws.call("Page.captureScreenshot", format="png")
        with open(args[0], "wb") as f:
            f.write(base64.b64decode(shot["data"]))
        print("saved", args[0])


if __name__ == "__main__":
    main()
