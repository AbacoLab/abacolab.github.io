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

  /* home: the signals and the screeners, one picture every two seconds, the name in use lit beside it (Gio, 23 December 2026:
     «un carosello veloce»). It rests while hovered, out of sight, and with reduced motion */
  var turn = document.querySelector('.turn');
  if (turn && !still && 'IntersectionObserver' in window) {
    var pics = [].slice.call(turn.querySelectorAll('img')), names = document.querySelectorAll('.turnnames i'), at = 0, tick = null, over = false, near = false;
    var spin = function () {
      clearInterval(tick);
      if (over || !near) return;
      tick = setInterval(function () {
        var next = (at + 1) % pics.length;
        if (!pics[next].complete || !pics[next].naturalWidth) return;      // a picture still on its way is waited for
        pics[at].classList.remove('on'); names[at].classList.remove('on');
        at = next;
        pics[at].classList.add('on'); names[at].classList.add('on');
      }, 2000);
    };
    var card = turn.closest('.card');
    card.addEventListener('mouseenter', function () { over = true; spin(); });
    card.addEventListener('mouseleave', function () { over = false; spin(); });
    new IntersectionObserver(function (es) { near = es[es.length - 1].isIntersecting; spin(); }, { threshold: 0.2 }).observe(turn);
  }

  /* the reel in the home's frame (Gio, 23 December 2026): plays muted while it is in sight, rests out of sight; a stop by hand
     stays a stop, and with reduced motion it waits for the button */
  var reel = document.getElementById('reel');
  if (!reel) return;
  var ctl = {}, held = still;
  document.querySelectorAll('.vctl button').forEach(function (b) { ctl[b.getAttribute('data-v')] = b; });
  function draw() {
    ctl.play.classList.toggle('is-on', !reel.paused);
    ctl.play.setAttribute('aria-label', reel.paused ? 'Play the video' : 'Pause the video');
    ctl.sound.classList.toggle('is-on', !reel.muted);
    ctl.sound.setAttribute('aria-label', reel.muted ? 'Turn the sound on' : 'Turn the sound off');
  }
  function play() { var p = reel.play(); if (p && p.catch) p.catch(draw); }
  function toggle() { held = !reel.paused; if (held) reel.pause(); else play(); }
  ctl.play.addEventListener('click', toggle);
  reel.addEventListener('click', toggle);
  ctl.sound.addEventListener('click', function () { reel.muted = !reel.muted; if (!reel.muted && reel.paused) { held = false; play(); } });
  ctl.full.addEventListener('click', function () {
    if (reel.requestFullscreen) reel.requestFullscreen(); else if (reel.webkitEnterFullscreen) reel.webkitEnterFullscreen();
  });
  ['play', 'pause', 'volumechange'].forEach(function (e) { reel.addEventListener(e, draw); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      if (es[es.length - 1].isIntersecting) { if (!held) play(); } else if (!document.fullscreenElement) reel.pause();
    }, { threshold: 0.25 }).observe(reel);
  }
  draw();
})();
