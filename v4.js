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

  /* the product's pictures, one at a time in the frame: no menu, each advances on its own every 7 s and rests while
     hovered, out of sight, or when motion is reduced (Gio, 10 December 2026: «no micro menu») */
  var demo = document.querySelector('.demo');
  if (!demo) return;
  var panes = [].slice.call(demo.querySelectorAll('.pane')), MS = 7000, timer = null, hover = false, seen = true, at = 0;
  if (panes.length < 2) return;
  function show(i) {
    at = (i + panes.length) % panes.length;
    panes.forEach(function (p, j) { p.hidden = j !== at; });
  }
  function run() {
    clearTimeout(timer);
    if (still || hover || !seen) return;
    timer = setTimeout(function () { show(at + 1); run(); }, MS);
  }
  demo.addEventListener('mouseenter', function () { hover = true; run(); });
  demo.addEventListener('mouseleave', function () { hover = false; run(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; run(); }).observe(demo);
  }
  run();
})();
