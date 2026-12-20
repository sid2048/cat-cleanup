#!/usr/bin/env python3
"""Mobile playtest: emulates a phone (screen size, touch, coarse pointer) in ONE DevTools session and plays the game
through real multi-touch events: menu, joystick, look, USE, ✋, clap, photo, treats, new sheet, pause, quit, outro,
end card, the ☰ menu, portrait, a tablet, and the briefing after a level switch.

    CDP_PORT=9333 python3 tools/mobile_test.py [base_url] [out_dir]

Needs a Chrome listening on CDP_PORT (e.g. `meta browser.page launch -p 9333 ...`) and the game served at base_url
(default http://localhost:8765/). Screenshots go to out_dir (default /tmp/mob). Exits non-zero if any check fails.
"""
import atexit, base64, json, math, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cdp import WS, PORT  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/mob'
os.makedirs(OUT, exist_ok=True)
SEP = '&' if '?' in BASE else '?'
results = []


def connect():
    # our own fresh tab, brought to the front: background tabs don't render, and input sent to them never completes
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}/json/new?about:blank", method="PUT")
    page = json.load(urllib.request.urlopen(req))
    ws = WS(page["webSocketDebuggerUrl"])
    ws.s.settimeout(120)  # a stuck call fails the run instead of hanging it
    for m in ("Runtime.enable", "Page.enable", "Page.bringToFront"):
        ws.call(m)
    return ws, page["id"]


ws, TAB = connect()
atexit.register(lambda: urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/close/{TAB}").read())


def device(w, h, mobile=True):
    ws.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=2 if mobile else 1, mobile=mobile,
            screenOrientation={"type": "landscapePrimary" if w > h else "portraitPrimary", "angle": 90 if w > h else 0})
    ws.call("Emulation.setTouchEmulationEnabled", enabled=mobile, maxTouchPoints=5 if mobile else 1)
    ws.call("Emulation.setEmitTouchEventsForMouse", enabled=False)


def js(expr):
    r = ws.call("Runtime.evaluate", expression=expr, returnByValue=True, awaitPromise=True)
    if "exceptionDetails" in r:
        raise RuntimeError(r["exceptionDetails"].get("exception", {}).get("description", str(r["exceptionDetails"]))[:400])
    res = r.get("result", {})
    if "unserializableValue" in res:  # -0, NaN, Infinity
        return float(res["unserializableValue"])
    return res.get("value")


def goto(url, wait=3):
    # a new document has a new performance.timeOrigin (a window flag can survive navigating off the initial about:blank)
    old = js("performance.timeOrigin")
    ws.call("Page.navigate", url=url)
    end = time.time() + 90
    while time.time() < end:
        time.sleep(0.5)
        try:
            if js(f"performance.timeOrigin !== {old} && !!(window.game && game.hud) && document.getElementById('panel').innerHTML.length > 0"):
                break
        except Exception:
            pass
    else:
        try:
            st = js("JSON.stringify({href: location.href, ready: document.readyState, t: performance.timeOrigin, game: !!window.game, hud: !!(window.game && game.hud), panel: (document.getElementById('panel') || {}).innerHTML?.length, hidden: document.hidden, vis: document.visibilityState})")
        except Exception as e:
            st = repr(e)
        raise RuntimeError(f'page did not load: {url} (old timeOrigin {old}) state: {st}')
    time.sleep(wait)


def shot(name):
    d = ws.call("Page.captureScreenshot", format="png")
    with open(os.path.join(OUT, name), "wb") as f:
        f.write(base64.b64decode(d["data"]))


def touch(kind, pts):
    ws.call("Input.dispatchTouchEvent", type=kind, touchPoints=[{"x": x, "y": y, "id": i, "radiusX": 8, "radiusY": 8, "force": 1} for (i, x, y) in pts])


def tap(x, y, hold=0.08):
    touch("touchStart", [(0, x, y)])
    time.sleep(hold)
    touch("touchEnd", [])
    time.sleep(0.25)


def center(sel, timeout=8):
    end = time.time() + timeout
    while time.time() < end and not js(f"!!document.querySelector({json.dumps(sel)})"):
        time.sleep(0.2)
    r = js(f"(() => {{ const e = document.querySelector({json.dumps(sel)}); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height, getComputedStyle(e).display]; }})()")
    if not r:
        raise RuntimeError(f"no element {sel}")
    return r


def tap_el(sel, hold=0.08):
    x, y, *_ = center(sel)
    tap(x, y, hold)


def check(name, ok, info=''):
    results.append((name, bool(ok), info))
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {info}")


def wait_until(expr, timeout=12):
    end = time.time() + timeout
    while time.time() < end:
        if js(expr):
            return True
        time.sleep(0.2)
    return False


def play_now():
    """tap PLAY; if it moved on to the next level (page reload into its briefing), tap "Start shift" there"""
    tap_el('#play')
    end = time.time() + 90
    while time.time() < end:
        time.sleep(0.5)
        try:
            if js("!!(window.game && game.state === 'playing')"):
                return True
            if js("!!(window.game && game.hud && document.getElementById('go'))"):
                js(ERRS)
                tap_el('#go')
        except Exception:
            pass
    return False


ERRS = "window.__errs = []; addEventListener('error', e => __errs.push(e.message)); addEventListener('unhandledrejection', e => __errs.push(String(e.reason)));"

# ======================= phone, landscape (iPhone 14-ish) =======================
W, H = 844, 390
device(W, H)
goto(BASE + SEP + 'level=apartment', wait=1)
js("localStorage.removeItem('catcleanup.save.v1')")
goto(BASE + SEP + 'level=apartment')
js(ERRS)
check('touch mode detected (coarse pointer)', js("game.touch && document.body.classList.contains('touch')"), js("JSON.stringify({coarse: matchMedia('(pointer: coarse)').matches, mtp: navigator.maxTouchPoints, dpr: game.renderer.getPixelRatio()})"))
check('render resolution capped on touch', js("game.renderer.getPixelRatio() <= 1.5"))
shot('01_menu.png')
fits = js("(() => { const p = document.getElementById('panel').getBoundingClientRect(); return [p.top >= 0 && p.bottom <= innerHeight, Math.round(p.top), Math.round(p.bottom)]; })()")
check('home menu fits on screen', fits[0], str(fits))
px, py, pw, ph, _ = center('#play')
check('PLAY button is big enough to tap', pw >= 180 and ph >= 44, f'{pw:.0f}x{ph:.0f}')

# burger menu by touch
tap_el('#burger')
check('☰ opens by tap', js("document.getElementById('burger-menu').classList.contains('open')"))
shot('02_burger.png')
tap_el('[data-tab=shop]')
check('☰ → Shop opens', js("document.querySelector('#panel h2') && document.querySelector('#panel h2').textContent.includes('Shop')"))
scroll = js("(() => { const p = document.getElementById('panel'); return [p.scrollHeight, p.clientHeight]; })()")
# drag the panel to scroll it
touch("touchStart", [(0, W / 2, H - 60)])
for k in range(1, 8):
    touch("touchMove", [(0, W / 2, H - 60 - k * 30)])
    time.sleep(0.03)
touch("touchEnd", [])
time.sleep(0.4)
check('long panels scroll by dragging', js("document.getElementById('panel').scrollTop > 0") or scroll[0] <= scroll[1], f'scrollTop={js("document.getElementById(`panel`).scrollTop")} sizes={scroll}')
shot('03_shop.png')
tap_el('#back')
check('Back returns to the PLAY screen', js("!!document.getElementById('play')"))
tap_el('#burger'); tap_el('[data-tab=help]')
check('How to play shows touch controls', js("document.getElementById('panel').textContent.includes('Left thumb')"))
shot('04_help.png')
tap_el('#back')

# ---------- start a shift by tapping PLAY ----------
tap_el('#play')
check('tapping PLAY starts the shift', wait_until("game.state === 'playing'"), js("game.state"))
check('touch controls visible while playing', js("!document.getElementById('touch').classList.contains('off')"))
time.sleep(1.5)
shot('05_play.png')

# no overlaps between controls, tool bar and HUD panels
ov = js("""(() => {
  const sel = ['.tb.use', '.tb.ctx', '.tb.clap', '.tb.photo', '.tb.treat', '.tb.sheet', '.tb.pause', '#toolbar', '#top', '#goals', '#feed', '.stick-ghost'];
  const R = sel.map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0)
    .map(([s, e]) => [s, e.getBoundingClientRect()]);
  const out = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i][1], b = R[j][1];
    if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(R[i][0] + ' x ' + R[j][0]);
  }
  const off = R.filter(([s, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([s]) => s);
  return { overlaps: out, offscreen: off };
})()""")
check('controls and HUD do not overlap or go off screen (landscape)', not ov['overlaps'] and not ov['offscreen'], json.dumps(ov))

# freeze the cats so they don't wander into the tests; we drive the player through real touches
js("game.cats.forEach(c => { c._u = c.update; c.update = () => {}; c.pos.set(4, 0, 3); })")

# ---------- joystick ----------
# speeds are measured in game time (the machine running this may be slow; real-time sleeps would be flaky)
def speed_over(sec):
    a = js("[game.player.pos.x, game.player.pos.z, game.elapsed]")
    time.sleep(sec)
    b = js("[game.player.pos.x, game.player.pos.z, game.elapsed]")
    dt = max(1e-3, b[2] - a[2])
    return (b[0] - a[0]) / dt, (b[1] - a[1]) / dt, dt

js("game.debug.lookAt(0, 2.5, 0, 1.6, -3)")  # stand in the room facing -z
touch("touchStart", [(1, 150, 300)])
touch("touchMove", [(1, 150, 285)]); touch("touchMove", [(1, 150, 275)])  # ~45% push: walk
ok = wait_until("game.player.stick && game.player.stick.y < -0.3")
st = js("game.player.stick && [game.player.stick.x, game.player.stick.y]")
check('joystick appears and reads the push', ok and abs(st[0]) < 0.05 and -0.6 < st[1] < -0.3, str(st))
speed_over(0.6)  # let it get up to speed
vx, vz, dt = speed_over(2.0)
walk = math.hypot(vx, vz)
check('half push walks forward at a gentle pace', 0.8 < walk < 2.2 and vz < 0, f'{walk:.2f} m/s over {dt:.2f} game-s (heading z {vz:+.2f})')
js("game.debug.lookAt(0, 2.5, 0, 1.6, -3)")
touch("touchMove", [(1, 150, 230)]); touch("touchMove", [(1, 150, 200)])  # full throw: run (the stick slides along)
wait_until("game.player.stick && game.player.stick.y < -0.95")
speed_over(0.4)
vx, vz, dt = speed_over(1.0)
run = math.hypot(vx, vz)
shot('06_joystick.png')
touch("touchEnd", [])
check('full push runs', run > 3.5 and run > walk * 1.8, f'run {run:.2f} m/s vs walk {walk:.2f} m/s')
check('joystick released', wait_until("game.player.stick === null && !document.getElementById('touch').classList.contains('sticking')"))
# strafe right (judged by distance from the start: furniture further along may stop us, which is fine)
js("game.debug.lookAt(0, 1.5, 0, 1.6, -3)")
q0 = js("[game.player.pos.x, game.player.pos.z]")
touch("touchStart", [(1, 150, 300)]); touch("touchMove", [(1, 170, 300)]); touch("touchMove", [(1, 190, 300)])
moved = wait_until(f"game.player.pos.x - {q0[0]} > 0.6", 15)
q1 = js("[game.player.pos.x, game.player.pos.z]")
touch("touchEnd", [])
check('joystick strafes sideways', moved and abs(q1[1] - q0[1]) < 0.15, f'dx {q1[0]-q0[0]:+.2f} dz {q1[1]-q0[1]:+.2f}')
wait_until("game.player.stick === null")

# ---------- look ----------
y0 = js("game.player.yaw"); pi0 = js("game.player.pitch")
touch("touchStart", [(2, 600, 200)])
for k in range(1, 11):
    touch("touchMove", [(2, 600 - k * 10, 200 + k * 4)])
    time.sleep(0.02)
touch("touchEnd", [])
time.sleep(0.1)
y1 = js("game.player.yaw"); pi1 = js("game.player.pitch")
want = 100 * 4.2 / W
check('dragging right half turns the camera', abs((y1 - y0) - want) < 0.06, f'yaw +{y1 - y0:.3f} (expected {want:.3f})')
check('dragging down looks down', pi1 < pi0 - 0.1, f'pitch {pi0:.2f}->{pi1:.2f}')
check('look drag does not move the player', js("game.player.stick === null"))

# ---------- both thumbs at once ----------
js("game.debug.lookAt(0, 1.5, 0, 1.6, -3)")
a0 = js("[game.player.pos.x, game.player.pos.z, game.player.yaw]")
touch("touchStart", [(1, 150, 300)])
touch("touchStart", [(1, 150, 300), (2, 600, 200)])
for k in range(1, 11):
    touch("touchMove", [(1, 150, 300 - min(k * 6, 30)), (2, 600 + k * 8, 200)])
    time.sleep(0.05)
wait_until("game.player.stick && game.player.stick.y < -0.3")
both = wait_until(f"Math.hypot(game.player.pos.x - {a0[0]}, game.player.pos.z - {a0[1]}) > 0.3 && game.player.yaw < {a0[2]} - 0.3", 15)
a1 = js("[game.player.pos.x, game.player.pos.z, game.player.yaw]")
touch("touchEnd", [(2, 680, 200)])
touch("touchEnd", [])
check('walk and look at the same time (multi-touch)', both, f'moved {math.hypot(a1[0]-a0[0], a1[1]-a0[1]):.2f} m, yaw {a0[2]:.2f}->{a1[2]:.2f}')
check('all fingers released after multi-touch', wait_until("game.player.stick === null && game.touchCtl.looks.size === 0 && game.touchCtl.held.size === 0"))

# ---------- tool bar ----------
tap_el('#toolbar .slot:nth-child(3)')
check('tapping the tool bar switches tools', js("game.tools.idx === 2"), js("game.tools.current.name"))
time.sleep(0.4)
tap_el('#toolbar .slot:nth-child(1)')
time.sleep(0.4)
check('…and back to the roller', js("game.tools.idx === 0"))
check('USE button wears the tool icon', js("document.querySelector('.tb.use .ic').textContent === game.tools.current.icon"))

# ---------- USE: roll fur off the couch ----------
js("game.debug.lookAt(-2.5, -2.6, -3.0, 0.5, -3.3)")
time.sleep(0.3)
pr = js("document.getElementById('prompt').innerHTML")
check('prompt speaks touch ("Hold USE", no LMB)', 'USE' in pr and 'LMB' not in pr, pr)
f0 = js("game.messes.furCount")
ux, uy, *_ = center('.tb.use')
touch("touchStart", [(3, ux, uy)])
time.sleep(0.2)
check('holding USE = holding the mouse button', js("game.lmb === true"))
for k in range(1, 25):  # drag the USE thumb to sweep the roller along the couch
    touch("touchMove", [(3, ux - k * 3, uy)])
    time.sleep(0.06)
wait_until(f"game.messes.furCount < {f0}", 15)
touch("touchEnd", [])
time.sleep(0.2)
f1 = js("game.messes.furCount")
check('USE rolls fur up (and the USE thumb aims)', f1 < f0, f'fur {f0}->{f1}, sheet {js("game.tools.list[0].sheet")}')
check('releasing USE releases the tool', js("game.lmb === false"))

# ---------- 🧻↻ new sheet ----------
check('🧻↻ shows once the sheet has fur on it', js("!document.querySelector('.tb.sheet').classList.contains('gone')"))
js("game.tools.list[0].sheet = game.tools.list[0].cap")
time.sleep(0.3)
check('🧻↻ pulses when the sheet is full', js("document.querySelector('.tb.sheet').classList.contains('full')"))
check('full-sheet prompt points at 🧻↻', '🧻↻' in js("document.getElementById('prompt').innerHTML"), js("document.getElementById('prompt').innerHTML"))
tap_el('.tb.sheet')
check('🧻↻ tears a fresh sheet', js("game.tools.list[0].sheet === 0"))

# ---------- scoop with a tap of USE ----------
tap_el('#toolbar .slot:nth-child(2)'); time.sleep(0.4)
js("(() => { const p = game.messes.poops[0]; game.debug.lookAt(-3.6, 2.6, p.pos.x, p.pos.y, p.pos.z); })()")
time.sleep(0.3)
pr = js("document.getElementById('prompt').innerHTML")
check('"Click to scoop" becomes "Tap USE to scoop"', 'Tap <b>USE</b>' in pr, pr)
tap_el('.tb.use', hold=0.15)
wait_until("game.tools.list[1].carried >= 1", 15)
check('tapping USE scoops the poop', js("game.tools.list[1].carried >= 1"), f'carried {js("game.tools.list[1].carried")}')

# ---------- ✋: fill the bowl, then pet a cat ----------
js("game.world.bowl.setLevel(0.2)")
bowl = js("[game.world.bowl.x, game.world.bowl.z, game.world.bowl.access.x, game.world.bowl.access.z]")
# stand back from the bowl along its access side and look down at it
ax, az = bowl[2] - bowl[0], bowl[3] - bowl[1]
al = math.hypot(ax, az) or 1
js(f"game.debug.lookAt({bowl[0] + ax / al * 0.9}, {bowl[1] + az / al * 0.9}, {bowl[0]}, 0.04, {bowl[1]})")
time.sleep(0.4)
lab = js("document.querySelector('.tb.ctx small').textContent")
check('✋ label follows the crosshair (bowl → "Fill bowl")', lab == 'Fill bowl', f'label={lab!r} aim={js("game.aim.kind")}')
tap_el('.tb.ctx')
check('tapping ✋ fills the bowl', js("game.world.bowl.level > 0.95 && game.stats.fills === 1"), js("game.world.bowl.level"))
js("game.debug.lookAt(0, -1, 0, 1.6, -3)")
time.sleep(0.3)
check('✋ dims when there is nothing to do', js("document.querySelector('.tb.ctx').classList.contains('idle')"))
js("game.cats.forEach(c => { if (c.name !== 'Mochi') c.pos.set(4, 0, 3); })")
js("""(() => { const m = game.debug.cat('Mochi'); m.update = m._u; m.queue = []; m.step = m.sWait(9999, 'sit'); m.activity = 'idle';
  m.pos.set(0, 0, 0.8); m.yaw = 0.5; m.poseName = 'sit'; for (let i = 0; i < 20; i++) m.animate(0.05); game.debug.lookAt(0, 2.0, 0, 0.25, 0.8); })()""")
time.sleep(0.4)
lab = js("document.querySelector('.tb.ctx small').textContent")
check('✋ offers to pet the cat under the crosshair', lab.startswith('Pet'), lab)
cx, cy, *_ = center('.tb.ctx')
touch("touchStart", [(4, cx, cy)])
wait_until("game.stats.cuddles > 0.6", 20)
petting = js("game.petting && game.petting.name")
shot('07_petting.png')
touch("touchEnd", [])
time.sleep(0.3)
check('holding ✋ pets the cat', petting == 'Mochi' and js("game.stats.cuddles > 0.3"), f'petting={petting} cuddles={js("game.stats.cuddles")}')
check('letting go of ✋ stops petting', js("!game.player.keys.KeyE"))

# ---------- 📸 / 👏 / 🐟 ----------
# standing back up after petting a floor cat tips the view up: aim at Mochi again
wait_until("Math.abs(game.player.eye - 1.6) < 0.02", 10)
js("(() => { const m = game.debug.cat('Mochi'); m.pos.set(0, 0, 0.8); game.debug.lookAt(0, 2.0, 0, 0.25, 0.8); })()")
time.sleep(0.4)
check('crosshair back on Mochi', js("game.aim.cat && game.aim.cat.name") == 'Mochi', str(js("game.aim.cat && game.aim.cat.name")))
tap_el('.tb.photo')
wait_until("game.stats.photos === 1", 8)
check('📸 takes a photo of the cat', js("game.stats.photos === 1"), js("Object.keys(JSON.parse(localStorage.getItem('catcleanup.save.v1')).photos).join(',')"))
tap_el('.tb.clap')
check('👏 claps', js("game.clapCd > 0"))
check('🐟 hidden until the treats upgrade is bought', js("document.querySelector('.tb.treat').classList.contains('gone')"))
# buy the treats upgrade (same module instance the game uses), then the 🐟 button appears
js("(async () => { const { Save } = await import('/src/save.js'); Save.d.upgrades.treats = 1; game.gadgets.reset(); })()")
# the clap just scared Mochi off: sit her back down in front of us
js("(() => { const m = game.debug.cat('Mochi'); m.queue = []; m.step = m.sWait(9999, 'sit'); m.activity = 'idle'; m.fleeCooldown = 99; m.pos.set(0, 0, 0.8); game.debug.lookAt(0, 2.0, 0, 0.25, 0.8); })()")
time.sleep(0.4)
check('🐟 appears after buying the treats upgrade', not js("document.querySelector('.tb.treat').classList.contains('gone')"))
tap_el('.tb.treat')
check('🐟 gives a treat', js("game.gadgets.treats === 2"), f'treats {js("game.gadgets.treats")}')

# ---------- layout again, with every optional button showing (🐟 bought, 🧻↻ with fur on the sheet) ----------
tap_el('#toolbar .slot:nth-child(1)'); time.sleep(0.4)
js("game.tools.list[0].sheet = 5")
time.sleep(0.5)
ov = js("""(() => {
  const sel = ['.tb.use', '.tb.ctx', '.tb.clap', '.tb.photo', '.tb.treat', '.tb.sheet', '.tb.pause', '#toolbar', '#top', '#goals', '#feed', '.stick-ghost'];
  const R = sel.map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map(([s, e]) => [s, e.getBoundingClientRect()]);
  const out = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i][1], b = R[j][1];
    if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(R[i][0] + ' x ' + R[j][0]); }
  return { shown: R.map(([s]) => s), overlaps: out, offscreen: R.filter(([s, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([s]) => s) };
})()""")
shot('07b_all_buttons.png')
check('landscape, all buttons showing: no overlaps', not ov['overlaps'] and not ov['offscreen'] and '.tb.treat' in ov['shown'] and '.tb.sheet' in ov['shown'], json.dumps(ov))

# ---------- bonus goals: touch wording, and the chip ----------
js("game.objectives.push({ id: 'photoT', type: 'goal', text: 'Take a 📸 photo of a cat (F)', state: 'pending', check: () => false }); game.hud.goalsOpenUntil = performance.now() + 60000")
time.sleep(0.5)
gt = js("document.getElementById('goals').textContent")
check('bonus goals speak touch ((📸) not (F))', '(📸)' in gt and '(F)' not in gt, gt[-60:])
js("game.objectives.pop()")
time.sleep(0.5)  # (that counts as a change, which pops the list open for a few seconds)
js("game.hud.goalsOpenUntil = 0; game.hud.goalsAt = -99")
time.sleep(0.5)
check('bonus goals fold into a chip on touch', js("document.getElementById('goals').classList.contains('mini')"), js("document.getElementById('goals').textContent"))

# ---------- feed wording ----------
js("game.notify('🍽️ Test: fill the bowl (E) and pet them (hold E)')")
note = js("document.querySelector('#feed .note').innerHTML")
check('notifications speak touch (✋ instead of E)', '(✋)' in note and 'hold ✋' in note, note)

# ---------- party via ✋ on the boombox ----------
js(f"(() => {{ const b = game.world.boomboxPos; const dx = 0, dz = 1.1; game.debug.lookAt(b.x + dx, b.z + dz, b.x, b.y, b.z); }})()")
time.sleep(0.3)
lab = js("document.querySelector('.tb.ctx small').textContent")
if lab != 'Party!':
    for dx, dz in ((1.1, 0), (-1.1, 0), (0, -1.1), (0.8, 0.8), (-0.8, 0.8)):
        js(f"(() => {{ const b = game.world.boomboxPos; game.debug.lookAt(b.x + {dx}, b.z + {dz}, b.x, b.y, b.z); }})()")
        time.sleep(0.3)
        lab = js("document.querySelector('.tb.ctx small').textContent")
        if lab == 'Party!':
            break
check('✋ on the boombox says "Party!"', lab == 'Party!', f'label={lab!r} aim={js("game.aim.kind")}')
tap_el('.tb.ctx')
check('tapping ✋ starts the dance party', js("game.party.active"))

# ---------- pause / sound / resume / quit ----------
tap_el('.tb.pause')
check('⏸ pauses', js("game.state === 'paused'"))
check('touch controls hide while paused (fingers released)', js("document.getElementById('touch').classList.contains('off') && game.lmb === false"))
shot('08_pause.png')
m0 = js("game.audio.muted")
tap_el('#sound')
check('pause menu toggles sound', js("game.audio.muted") != m0)
tap_el('#sound')
tap_el('#resume')
check('Resume continues the shift', js("game.state === 'playing'"))
js("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))")
check('switching apps pauses the game', js("game.state === 'paused'"))
js("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })")
tap_el('#quit')
check('Quit to menu goes back to the PLAY screen', js("game.state === 'menu' && !!document.getElementById('play')"))

# ---------- a shift that's won: outro, tap to skip, end card ----------
play_now()
js("game.cats.forEach(c => { if (c._u) c.update = c._u; })")
js("game.elapsed = game.level.shift - 0.5")
check('shift ends → the guests arrive', wait_until("game.state === 'outro'", 15), js("game.state"))
time.sleep(1.0)
tap(W / 2, H / 2)  # tap anywhere to skip
check('tapping skips to the end card', wait_until("game.outro && game.outro.card", 8))
time.sleep(1.0)
shot('09_endcard.png')
sc = js("(() => { const p = document.getElementById('panel'); const b = p.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), p.scrollHeight, p.clientHeight, innerHeight]; })()")
check('end card fits (or scrolls) on a short screen', sc[0] >= 0 and sc[1] <= H, str(sc))
js("document.getElementById('again').scrollIntoView({ block: 'center' })")
time.sleep(0.3)
tap_el('#again')
check('"Play again" on the end card starts a new shift', wait_until("game.state === 'playing'"))
# a lost shift's card
js("game.end(false)")
time.sleep(0.6)
shot('10_losecard.png')
js("document.getElementById('tomenu').scrollIntoView({ block: 'center' })")
time.sleep(0.3)
tap_el('#tomenu')
check('lose card → Menu works by tap', js("game.state === 'menu' && !!document.getElementById('play')"))

# ---------- portrait ----------
device(390, 844)
time.sleep(1.0)
check('portrait: PLAY (now the next level) starts a shift', play_now())
time.sleep(1.0)
check('portrait shows the "turn sideways" hint', js("document.getElementById('touch').classList.contains('portrait')"))
shot('11_portrait.png')
js("(async () => { const { Save } = await import('/src/save.js'); Save.d.upgrades.treats = 1; game.gadgets.reset(); game.tools.select(0); game.tools.list[0].sheet = 5; })()")
time.sleep(0.6)
shot('11b_portrait_all_buttons.png')
ov = js("""(() => {
  const sel = ['.tb.use', '.tb.ctx', '.tb.clap', '.tb.photo', '.tb.treat', '.tb.sheet', '.tb.pause', '#toolbar', '#top', '#goals', '#feed', '.stick-ghost', '.rotate-hint'];
  const R = sel.map(s => [s, document.querySelector(s)]).filter(([s, e]) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map(([s, e]) => [s, e.getBoundingClientRect()]);
  const out = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i][1], b = R[j][1];
    if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) out.push(R[i][0] + ' x ' + R[j][0]); }
  return { overlaps: out, offscreen: R.filter(([s, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([s]) => s) };
})()""")
check('portrait: controls and HUD do not overlap or go off screen', not ov['overlaps'] and not ov['offscreen'], json.dumps(ov))
tap_el('.rotate-hint span')
time.sleep(0.3)
check('the hint can be dismissed', not js("document.getElementById('touch').classList.contains('portrait')"))
js("game.debug.lookAt(0, 1.5, 0, 1.6, -3)")
touch("touchStart", [(1, 100, 700)]); touch("touchMove", [(1, 100, 680)]); touch("touchMove", [(1, 100, 660)])
wait_until("game.player.stick && game.player.stick.y < -0.3")
vx, vz, dt = speed_over(1.0)
touch("touchEnd", [])
check('portrait: joystick still walks', math.hypot(vx, vz) > 0.8, f'{math.hypot(vx, vz):.2f} m/s')
tap_el('.tb.pause'); tap_el('#quit')

# ---------- tablet ----------
device(1180, 820)
time.sleep(1.0)
shot('12_tablet_menu.png')
check('tablet: PLAY starts a shift', play_now())
time.sleep(1.0)
shot('13_tablet_play.png')
tap_el('.tb.pause'); tap_el('#quit')

# ---------- level switch → briefing → start, by touch ----------
device(W, H)
goto(BASE + SEP + 'level=bedroom&mode=shift&go=1')
js(ERRS)
shot('14_briefing.png')
br = js("(() => { const p = document.getElementById('panel').getBoundingClientRect(); return [Math.round(p.top), Math.round(p.bottom)]; })()")
check('briefing card fits on a phone', br[0] >= 0 and br[1] <= H, str(br))
tap_el('#go')
check('tapping "Start shift" on the briefing starts the level', wait_until("game.state === 'playing' && game.levelId === 'bedroom'"))
time.sleep(1.5)
shot('15_bedroom.png')

errs = js("window.__errs || []")
check('no JavaScript errors', not errs, json.dumps(errs)[:300])

fails = [r for r in results if not r[1]]
print(f"\n{len(results) - len(fails)}/{len(results)} checks passed; screenshots in {OUT}")
sys.exit(1 if fails else 0)
