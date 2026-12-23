/* v4: the home's prototype. The header's line once the page scrolls, blocks that appear as they come into view, and the
   product's pictures, which advance on their own every 7 s and rest while hovered, out of sight, or when motion is reduced. */
(function () {
  var body = document.body, still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var top = document.querySelector('.v4top');
  if (top) {
    var mark = function () { top.classList.toggle('scrolled', window.scrollY > 8); };
    mark(); window.addEventListener('scroll', mark, { passive: true });
  }

  if (!still && 'IntersectionObserver' in window) {
    body.classList.add('js-reveal');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (el, i) {
      el.style.transitionDelay = (el.closest('.v4hero') ? i * 70 : 0) + 'ms';
      io.observe(el);
    });
  }

  /* home: the signals and the screeners, one picture every two seconds (Gio, 23 December 2026:
     «un carosello veloce»). It rests while hovered, out of sight, and with reduced motion */
  var turn = document.querySelector('.turn');
  if (turn && !still && 'IntersectionObserver' in window) {
    var pics = [].slice.call(turn.querySelectorAll('img')), label = turn.querySelector('.turnname'), at = 0, tick = null, over = false, near = false;
    var spin = function () {
      clearInterval(tick);
      if (over || !near) return;
      tick = setInterval(function () {
        var next = (at + 1) % pics.length;
        if (!pics[next].complete || !pics[next].naturalWidth) return;      // a picture still on its way is waited for
        pics[at].classList.remove('on');
        at = next;
        pics[at].classList.add('on'); label.textContent = pics[at].getAttribute('data-name');
      }, 2000);
    };
    var card = turn.closest('.card');
    card.addEventListener('mouseenter', function () { over = true; spin(); });
    card.addEventListener('mouseleave', function () { over = false; spin(); });
    new IntersectionObserver(function (es) { near = es[es.length - 1].isIntersecting; spin(); }, { threshold: 0.2 }).observe(turn);
  }

  /* the reel in the home (Gio, 23-24 December 2026): plays while it is in sight and rests out of sight; a click on it stops it and
     starts it again, and a stop by hand stays a stop. The sound is wanted from the start: a browser refuses it before the visitor's
     first gesture, so then it starts silent and the first click or key on the page turns the sound on. With reduced motion it waits */
  var reel = document.getElementById('reel');
  if (!reel) return;
  var box = reel.parentNode, sound = box.querySelector('[data-v="sound"]'), full = box.querySelector('[data-v="full"]'), vol = box.querySelector('input');
  var held = still, wanted = true;
  reel.volume = +vol.value;
  function draw() {
    box.classList.toggle('paused', reel.paused);
    sound.classList.toggle('is-on', !reel.muted);
    sound.setAttribute('aria-label', reel.muted ? 'Turn the sound on' : 'Turn the sound off');
    vol.value = reel.muted ? 0 : reel.volume;
  }
  function play() {
    reel.muted = !wanted;
    var p = reel.play();
    if (p && p.catch) p.catch(function (e) {
      if (e.name === 'NotAllowedError' && !reel.muted) { reel.muted = true; reel.play().catch(draw); } else draw();
    });
  }
  function toggle() { held = !reel.paused; if (held) reel.pause(); else play(); }
  function voice(on) { wanted = on; reel.muted = !on; if (on && !reel.volume) reel.volume = 0.6; if (on && reel.paused) { held = false; play(); } }
  function first(e) {                                         // the first gesture: the sound the browser had refused
    if (e.target.closest && e.target.closest('a')) return;
    document.removeEventListener('click', first, true); document.removeEventListener('keydown', first, true);
    if (!wanted || reel.paused || !reel.muted) return;
    reel.muted = false;
    if (box.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }   // on the video itself it is the sound, not a stop
  }
  document.addEventListener('click', first, true); document.addEventListener('keydown', first, true);
  reel.addEventListener('click', toggle);
  reel.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
  sound.addEventListener('click', function () { voice(reel.muted); });
  vol.addEventListener('input', function () { var v = +vol.value; wanted = v > 0; reel.muted = !wanted; if (wanted) reel.volume = v; });
  full.addEventListener('click', function () {
    if (reel.requestFullscreen) reel.requestFullscreen(); else if (reel.webkitEnterFullscreen) reel.webkitEnterFullscreen();
  });
  ['play', 'pause', 'volumechange'].forEach(function (e) { reel.addEventListener(e, draw); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      if (es[es.length - 1].isIntersecting) { if (!held && reel.paused) play(); } else if (!document.fullscreenElement) reel.pause();
    }, { threshold: 0.25 }).observe(reel);
  }
  draw();
})();
