/* =========================================================
   main.js — small, shared behaviour for every public page.
   No libraries: plain JavaScript only.
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 1. Mobile menu ---------- */
  var toggle = document.querySelector('[data-menu-toggle]');
  var menu = document.getElementById('mobile-menu');

  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr-only').textContent = open ? 'Close menu' : 'Open menu';
    menu.hidden = !open;
    document.body.classList.toggle('overflow-hidden', open); // stop the page scrolling behind the menu
  }

  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    // Close after choosing a link, pressing Escape, or rotating to a wider screen
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', function (e) {
      if (e.matches) setMenu(false);
    });
  }

  /* ---------- 2. Soft border under the header once you scroll ---------- */
  var header = document.querySelector('[data-site-header]');
  if (header) {
    var onScroll = function () {
      header.toggleAttribute('data-scrolled', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- 3. Gentle fade-in as sections come into view ---------- */
  var observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    : null;

  // Also used by the archive and post pages for content added by JavaScript.
  function observeReveal(root) {
    var items = (root || document).querySelectorAll('.reveal:not(.is-visible)');
    items.forEach(function (el) {
      if (observer) observer.observe(el);
      else el.classList.add('is-visible');
    });
  }
  observeReveal(document);

  /* ---------- 4. Photographs inside .media frames ----------
     - Fade a photo in once it has loaded.
     - If a photo fails to load, remove it so the soft empty frame
       shows instead of a broken-image icon.                        */
  /* Adaptive frames: <div class="media media--landscape" data-fit="auto">
     The class written in the HTML is the shape shown while empty.
     Once a photo is known, the frame switches to the shape that suits it,
     so a tall book photo is not squeezed into a wide frame (or vice versa). */
  var SHAPES = ['media--portrait', 'media--square', 'media--landscape', 'media--wide'];
  function shapeFor(width, height) {
    var ratio = width / height;
    if (ratio < 0.9) return 'media--portrait';   // tall: book covers, upright shots
    if (ratio <= 1.1) return 'media--square';
    if (ratio < 1.65) return 'media--landscape'; // ordinary wide photos
    return 'media--wide';                        // panoramas, banners
  }
  function fitFrame(frame, width, height) {
    if (!frame || frame.getAttribute('data-fit') !== 'auto' || !width || !height) return;
    frame.classList.remove.apply(frame.classList, SHAPES);
    frame.classList.add(shapeFor(width, height));
  }

  function watchImage(img) {
    function done() {
      fitFrame(img.parentNode, img.naturalWidth, img.naturalHeight);
      img.classList.add('is-loaded');
    }
    function failed() { img.remove(); }
    if (img.complete) {
      img.naturalWidth ? done() : failed();
    } else {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', failed, { once: true });
    }
  }
  document.querySelectorAll('.media > img').forEach(watchImage);

  /* Put a real photograph into an empty frame.
     Example:
       TheFootnote.fillImage('hero', { src: '/images/hero.jpg', alt: 'My reading desk' });
     In Phase 3 this is how photos from Sanity will be placed on the page. */
  function fillImage(slot, image) {
    var frame = typeof slot === 'string'
      ? document.querySelector('[data-image-slot="' + slot + '"]')
      : slot;
    if (!frame || !image || !image.src) return null;

    var img = frame.querySelector('img') || document.createElement('img');
    img.classList.remove('is-loaded');
    img.alt = image.alt || '';
    img.decoding = 'async';
    img.loading = image.eager ? 'eager' : 'lazy';
    if (image.width && image.height) {
      img.width = image.width;
      img.height = image.height;
      // Size known in advance (Sanity provides it): set the right shape
      // BEFORE the photo downloads, so the page never jumps.
      fitFrame(frame, image.width, image.height);
    }
    if (image.position) img.style.objectPosition = image.position; // e.g. '50% 30%' to choose the focus point
    img.src = image.src;
    if (!img.parentNode) frame.appendChild(img);
    watchImage(img);
    return img;
  }
  window.TheFootnote = {
    fillImage: fillImage,
    watchImage: watchImage,
    fitFrame: fitFrame,
    observeReveal: observeReveal
  };

  /* ---------- 5. Current year in the footer ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
