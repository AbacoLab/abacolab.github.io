/* v4: the home's prototype. The header's line once the page scrolls, blocks that appear as they come into view, and the
   product's tabs, which advance on their own every 7 s and rest while hovered, out of sight, or when motion is reduced. */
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

  var demo = document.querySelector('.demo');
  if (!demo) return;
  var tabs = [].slice.call(demo.querySelectorAll('[role="tab"]')), MS = 12000, timer = null, hover = false, seen = true, at = 0;
  demo.style.setProperty('--tab-ms', MS + 'ms');
  if (still) demo.classList.add('still');
  function show(i, focus) {
    at = (i + tabs.length) % tabs.length;
    tabs.forEach(function (t, j) {
      var on = j === at, pane = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      var bar = t.querySelector('i'); if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      if (pane) pane.hidden = !on;
    });
    if (focus) tabs[at].focus();
  }
  function run() {
    clearTimeout(timer);
    if (still || hover || !seen) return;
    timer = setTimeout(function () { show(at + 1); run(); }, MS);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(i); run(); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(at + (e.key === 'ArrowRight' ? 1 : -1), true); run(); }
    });
  });
  demo.addEventListener('mouseenter', function () { hover = true; demo.classList.add('paused'); run(); });
  demo.addEventListener('mouseleave', function () { hover = false; demo.classList.remove('paused'); show(at); run(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; run(); }).observe(demo);
  }
  run();
})();
