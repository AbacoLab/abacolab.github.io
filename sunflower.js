/* sunflower.js — the sunflower of Phisys's door, behind every page of the site (3 December 2026, Gio: «the image we
   use behind Phisys's login, behind the home's hero; better still generative and gently animated behind every page; the
   centre behind the hero on the home, on the other pages where it makes more sense to draw the eye»).
   The same formula as Phisys's login (`system/app/page/login.js`): beads at the golden angle, 137.5°, at 17·√(n+1) from
   the centre in a 1600 x 1000 frame scaled to cover the screen, growing with their distance; every 89th copper draws the
   spiral that leaves the centre, every 21st a lighter grey. The centre is the element a page marks with `data-sun`, else
   its first h1; it moves up with a fifth of the scroll, so the field stays behind the whole page while the centre drifts
   away; on a heading the centre is its words, not its box. A page of long reading (`data-sun-quiet` on the body: the
   terms, a study) keeps the field at half its strength, so the dots never sit under a paragraph; the home
   (`data-sun-full`) has it whole, every other page at three quarters, and all of it at two thirds of the login's
   strength (Gio: «the whole drawing less bright, it bothers the site's content»), so the copper spiral
   never fights a heading. The parallax (Gio: «a bit of parallax too») is the
   whole field at once: it slides at a fifth of the page, so the beads always keep their Fibonacci order (Gio, after
   a version with three depths: «the orange row comes loose and breaks the drawing»). The beads fade with their distance from the centre: the eye goes where the page wants it, the text stays clear.
   It answers the scroll (Gio: «reactive to the scrolling»), gently (Gio: «it all moves too much, it makes your head
   spin», then «a touch less»): a sixteenth of a turn every 2,000 px scrolled, reached with an ease so it glides.
   At rest nothing turns: the light moves through the beads, which never leave their place. The design, Gio's of
   4 December 2026: the copper is a pulse of five or six beads that leaves the centre along one 89-arm (the branch
   of the login, under 2° a bead) at a steady count of beads a second, quick out of the centre and slowing as it opens
   out, and once it has left the screen it starts again
   from the centre on another branch, drawn at random; the light greys stay one bead in 21 and each glides, in a
   crossfade, to the bead 34 further on (4.7° round, a touch outwards): the whole lighter spiral turns, roughly
   concentric, a circle in about two minutes, while the copper runs outwards. A step of 21 would show nothing (the
   lit set would not change), a step of 89 runs radial, 34 is the Fibonacci step that runs round. Each lit bead is
   its grey with the light laid over it, so a fade never changes how much of the bead shows; the copper pulse keeps
   its strength out to the edge of the screen, where the greys fade, or it would vanish halfway.
   Still for whoever asks the system for less motion,
   paused when the tab is hidden, at most 30 frames a second while it glides and 15 at rest; only the ring of beads that
   can reach the screen is computed. No data, nothing sent. */
(function () {
  var body = document.body; if (!body || !window.HTMLCanvasElement) return;
  var cv = document.createElement('canvas'), ctx = cv.getContext('2d'); if (!ctx) return;
  cv.className = 'sunfield'; cv.setAttribute('aria-hidden', 'true');
  body.insertBefore(cv, body.firstChild); body.classList.add('has-sun');

  var GA = Math.PI * (3 - Math.sqrt(5)), STEP = 17, EDGE = 10, LOGIN_REACH = 1010;
  var SCROLL_TURN = 32000, EASE = 0.08, FPS = 30;
  var DEPTH = 0.2;                                    // the share of the scroll the whole field follows
  var RUN_RATE = 5, RUN_LEN = 8, RUN_GAP = 600;       // the copper pulse: beads a second, beads long, ms between runs
  var GREY = 0.36;                                   // the greys, dark and light, under the copper (Gio, 4 Dec: darker twice, then «a touch» more; 24 Dec: darker again, from 0.55)
  var FLOW_MS = 1500, FLOW_W = 1.4;                   // the light greys: ms to glide one bead round, beads the light spans
  var runArm = 88, runStart = 0;                      // the branch the copper runs on (the login's first), and since when
  var INK = { s: '#3d4048', m: '#6a6e77', c: '#e07c4e' };
  var QUIET = 0.65 * (body.hasAttribute('data-sun-quiet') ? 0.5 : body.hasAttribute('data-sun-full') ? 1 : 0.75);
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var anchor = document.querySelector('[data-sun]') || document.querySelector('main h1, h1');
  var W, H, dpr, k, count = 0, ax = 0, ay = 0, t0 = performance.now(), last = 0, raf = 0, spin = 0, sy = window.scrollY;

  function place() {                       // the anchor's centre in the page, at scroll 0
    if (!anchor) { ax = W / 2; ay = H * 0.4; return; }
    var r = anchor.getBoundingClientRect();
    if (/^H[1-3]$/.test(anchor.tagName) && document.createRange) {   // a heading: the box of its words
      var rg = document.createRange(); rg.selectNodeContents(anchor); var t = rg.getBoundingClientRect(); if (t.width) r = t;
    }
    ax = r.left + r.width / 2 + window.scrollX; ay = r.top + r.height / 2 + window.scrollY;
  }

  function build() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    k = Math.max(W / 1600, H / 1000);       // the login's frame, `slice`: the same bead size on the same screen
    place();
    // far enough to cover the screen wherever the centre drifts: the screen's diagonal plus the drift over the page
    var doc = Math.max(document.documentElement.scrollHeight, H);
    var reach = (Math.hypot(W, H) + doc * DEPTH + Math.abs(ay - H / 2)) / k;
    count = Math.ceil(Math.pow(reach / STEP, 2));                 // the beads as far as `reach`: d = 17·√(n+1)
  }

  function draw(now) {
    // the scroll's turn and the centre's drift follow the scroll with an ease, so a flick glides instead of jumping
    sy = still ? window.scrollY : sy + (window.scrollY - sy) * EASE;
    spin = sy / SCROLL_TURN * 2 * Math.PI;
    var turn = spin, el = still ? 0 : now - t0;
    var flowT = el / FLOW_MS;
    var cx = ax - window.scrollX, cy = ay - sy * DEPTH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // only the ring of beads whose distance from the centre can fall on the screen: n follows from d = 17·√(n+1)
    var lo = Math.hypot(Math.max(0, -cx, cx - W), Math.max(0, -cy, cy - H));
    var hi = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    var pad = EDGE * 1.6, i0 = Math.max(0, Math.floor(Math.pow((lo / k - pad) / STEP, 2)) - 2);
    var i1 = Math.min(count, Math.ceil(Math.pow((hi / k + pad) / STEP, 2)) + 2);
    // the copper pulse: its middle, in beads along the branch, at a steady count of beads a second; as d = 17·√(89m+89)
    // grows like the root of the bead, the pulse leaves the centre quickly and slows as it opens out, like a ripple
    var P = Math.max(0, el - runStart) / 1000 * RUN_RATE - RUN_LEN / 2;
    var seen = false;                                   // does any bead of the pulse still fall on the screen?
    var groups = {};
    for (var n = i0; n < i1; n++) {
      var d = STEP * Math.sqrt(n + 1), t = (n + 1) * GA + turn, r89 = n % 89, lit = 'c', w = 0;
      if (r89 === runArm) {                      // the copper pulse on its branch; the whole branch when motion is off
        var xm = Math.floor(n / 89) - P;
        if (still) w = 1; else if (Math.abs(xm) < RUN_LEN / 2) { var cc = Math.cos(Math.PI * xm / RUN_LEN); w = cc * cc; }
      }
      if (!w) {                                  // the light greys: bead n lights at step s when n − 34·s ≡ 20 (mod 21)
        var sn = (13 * (n % 21 - 20 + 21)) % 21, dl = ((sn - flowT) % 21 + 21) % 21;   // 13 = 34⁻¹ mod 21
        if (dl > 10.5) dl -= 21;
        if (Math.abs(dl) < FLOW_W) { var cg = Math.cos(Math.PI * dl / (2 * FLOW_W)); w = cg * cg; lit = 'm'; }
      }
      var R = k * (1 + (EDGE - 1) * Math.pow(Math.min(d, LOGIN_REACH * 1.25) / LOGIN_REACH, 1.4));
      var x = cx + d * k * Math.cos(t), y = cy + d * k * Math.sin(t);
      if (x < -R || x > W + R || y < -R || y > H + R) continue;
      if (lit === 'c' && w > 0.02) seen = true;
      var al = GREY * QUIET * (d < 700 ? 0.7 : Math.max(0.16, 0.7 - 0.54 * (d - 700) / 1300));   // full near the centre, faint far away
      // the grey under, the light over: together they cover the bead as much as the grey alone would
      // the copper pulse keeps its own strength out to the edge, so it can be followed all the way out
      var a2 = (lit === 'c' ? QUIET * 1.3 : al) * w, a1 = w ? Math.max(0, (al - a2) / (1 - a2)) : al;
      if (a1 > 0.004) bead(groups, 's', a1, x, y, R);
      if (a2 > 0.004) bead(groups, lit, a2, x, y, R);
    }
    // the pulse has left the screen on its branch (not merely the ring the far corner reaches): another branch
    if (!still && !seen && P > RUN_LEN) { runArm = Math.floor(Math.random() * 89); runStart = el + RUN_GAP; }
    for (var o = 0; o < 3; o++) for (var g in groups) if (groups[g].c === 'smc'[o]) {
      ctx.globalAlpha = groups[g].a; ctx.fillStyle = INK[groups[g].c]; ctx.fill(groups[g].p);
    }
    ctx.globalAlpha = 1;
  }

  function bead(groups, kind, a, x, y, R) {   // one path per colour and alpha step: few fills a frame
    var key = kind + Math.round(a * 80), g = groups[key] || (groups[key] = { c: kind, a: Math.round(a * 80) / 80, p: new Path2D() });
    g.p.moveTo(x + R, y); g.p.arc(x, y, R, 0, 2 * Math.PI);
  }

  function loop(now) {
    raf = 0;
    if (document.hidden) return;
    var moving = Math.abs(window.scrollY - sy) > 0.5;                // gliding after a scroll: 30 a second; at rest: 15
    if (now - last >= 1000 / (moving ? FPS : FPS / 2)) { last = now; draw(now); }
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (still) { draw(performance.now()); return; } if (!raf) raf = requestAnimationFrame(loop); }

  build(); draw(performance.now()); kick();
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { build(); draw(performance.now()); }, 120); });
  window.addEventListener('scroll', function () { if (still) draw(performance.now()); }, { passive: true });
  window.addEventListener('load', function () { build(); draw(performance.now()); });
  document.addEventListener('visibilitychange', kick);
})();
