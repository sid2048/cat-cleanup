"""Dev server for Purrfectly Spotless: static files with caching disabled so edits show up on reload.
usage: python3 serve.py [port]   then open http://localhost:8765/
"""
import http.server, socketserver, sys, os

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class NoCache(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 128  # the default backlog of 5 drops some of the ~25 parallel module requests on a busy machine


with Server(("", PORT), NoCache) as httpd:
    print(f"Purrfectly Spotless running at http://localhost:{PORT}/")
    httpd.serve_forever()
