/* Fadhli Amin website: small, dependency-free script */
(function () {
  'use strict';
  var nav = document.querySelector('.nav');
  var burger = document.querySelector('.burger');
  var links = document.querySelectorAll('#menu a');

  // Mobile menu
  function setMenu(open) {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  burger.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  links.forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', function (e) { if (!nav.contains(e.target)) setMenu(false); });

  // Shadow under the header once scrolled
  window.addEventListener('scroll', function () { nav.classList.toggle('scrolled', window.scrollY > 8); }, { passive: true });

  if (!('IntersectionObserver' in window)) return;

  // Highlight the menu link for the section on screen
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      links.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + en.target.id;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach(function (s) { io.observe(s); });

  // Fade content in as it scrolls into view (skipped for reduced motion)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('js');
  var rv = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); rv.unobserve(en.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.sec h2, .sec .sub, .prose, .snap, .card, .steps li, .cols > div, details, .contact > div').forEach(function (el) {
    el.classList.add('reveal'); rv.observe(el);
  });
})();
