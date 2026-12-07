/* Bhaveshwar Aqua landing page: the phone menu, the banner slideshow, the gallery (tabs, carousel, lightbox) and the scroll fade-ins.
 * Lead capture lives in lead.js. Everything here is an enhancement: without it the page still reads,
 * the gallery scrolls sideways and nothing stays hidden.
 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lightbox = initLightbox(document.getElementById('lightbox'));
  var carousels = [];

  initMenu();
  // A click on a frosted plan acts as its "Unlock Plan" button, so focus returns to that button afterwards.
  document.querySelectorAll('.plan__frame').forEach(function (frame) {
    var button = frame.parentElement.querySelector('button[data-lead]');
    if (button) frame.addEventListener('click', function () { button.click(); });
  });
  document.querySelectorAll('[data-carousel]').forEach(function (root) { carousels.push(initCarousel(root)); });
  document.querySelectorAll('[role="tablist"]').forEach(initTabs);
  initReveal();
  initWhatsApp();
  initHero();

  // 7. Banner slideshow: three pictures, a new one every 5 seconds (Lavie's carousel timing), with dots and a
  //    pause button. It waits while the pointer or keyboard focus is on it, and starts paused under reduced motion.
  function initHero() {
    var root = document.querySelector('[data-hero]');
    if (!root) return;
    var slides = Array.prototype.slice.call(root.querySelectorAll('.hero__slide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.hero__dot'));
    var pause = root.querySelector('.hero__pause');
    if (slides.length < 2 || !pause) return;
    var index = 0;
    var timer = null;
    var paused = reduceMotion.matches;
    var hovered = false;
    var focused = false; // keyboard focus only: a mouse click on a dot shouldn't stop the show

    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (slide, n) { slide.classList.toggle('is-active', n === index); });
      dots.forEach(function (dot, n) {
        if (n === index) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    }
    function schedule() {
      window.clearInterval(timer);
      timer = null;
      if (!paused && !hovered && !focused && !document.hidden) timer = window.setInterval(function () { show(index + 1); }, 5000);
    }
    function setPaused(value) {
      paused = value;
      pause.setAttribute('aria-label', paused ? 'Play the slideshow' : 'Pause the slideshow');
      pause.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
      schedule();
    }

    dots.forEach(function (dot, n) { dot.addEventListener('click', function () { show(n); schedule(); }); });
    pause.addEventListener('click', function () { setPaused(!paused); });
    root.addEventListener('mouseenter', function () { hovered = true; schedule(); });
    root.addEventListener('mouseleave', function () { hovered = false; schedule(); });
    root.addEventListener('focusin', function (event) {
      try { focused = event.target.matches(':focus-visible'); } catch (e) { focused = true; }
      schedule();
    });
    root.addEventListener('focusout', function (event) { if (!root.contains(event.relatedTarget)) { focused = false; schedule(); } });
    document.addEventListener('visibilitychange', schedule);
    setPaused(paused);
  }

  // 6. The WhatsApp bubble steps aside while it would sit on the banner (short laptop windows, small phones),
  //    so it never covers the price line. Lavie's phone bar is separate and always shows.
  function initWhatsApp() {
    var bubble = document.querySelector('.wa');
    var banner = document.querySelector('.banner');
    if (!bubble || !banner) return;
    var desktop = window.matchMedia('(min-width: 48rem)');
    var queued = false;
    function update() {
      queued = false;
      var reserve = desktop.matches ? 90 : 126; // the bubble's height plus its gap from the bottom (and the phone bar)
      bubble.classList.toggle('is-tucked', banner.getBoundingClientRect().bottom > window.innerHeight - reserve);
    }
    function queue() {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }

  // 1. Phone menu: Lavie's logo-and-burger header below 992px, with a panel from the right.
  function initMenu() {
    var nav = document.querySelector('.nav');
    var toggle = nav && nav.querySelector('.nav__toggle');
    var menu = document.getElementById('site-menu');
    if (!toggle || !menu) return;
    var icon = toggle.querySelector('use');

    function isOpen() { return nav.classList.contains('is-open'); }
    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      icon.setAttribute('href', open ? '#i-x' : '#i-menu');
    }

    toggle.addEventListener('click', function () { setOpen(!isOpen()); });
    menu.addEventListener('click', function (event) { if (event.target.closest('a')) setOpen(false); });
    nav.addEventListener('click', function (event) { if (event.target === nav && isOpen()) setOpen(false); }); // the dimmed page
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) { setOpen(false); toggle.focus(); }
    });
    window.matchMedia('(min-width: 62rem)').addEventListener('change', function (query) { if (query.matches) setOpen(false); });
  }

  // 2. Gallery tabs (arrow keys move between them, as the tabs pattern expects).
  function initTabs(list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      carousels.forEach(function (c) { c.refresh(); });
    }
    list.addEventListener('click', function (event) {
      var tab = event.target.closest('[role="tab"]');
      if (tab) select(tab, false);
    });
    list.addEventListener('keydown', function (event) {
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length], true);
    });
  }

  // 3. Carousel: Lavie's owl set-up, the centre picture full size and its neighbours a little smaller, looping.
  //    The list is drawn three times (copy, real, copy) so there is always a picture on each side.
  function initCarousel(root) {
    var viewport = root.querySelector('.carousel__viewport');
    var track = root.querySelector('.carousel__track');
    var originals = Array.prototype.slice.call(track.children);
    var n = originals.length;
    var slides = originals.map(function (item, i) {
      var shot = item.querySelector('.shot');
      var label = shot.querySelector('.shot__label').textContent;
      var tag = shot.querySelector('.shot__tag').textContent;
      shot.setAttribute('aria-label', 'Open photo: ' + label + ' (' + tag.toLowerCase() + ')');
      item.setAttribute('data-index', String(i));
      return { src: shot.getAttribute('data-full'), alt: shot.querySelector('img').alt, caption: label + ' · ' + tag };
    });

    function copy(item) {
      var c = item.cloneNode(true);
      c.classList.add('is-clone');
      c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('button').forEach(function (b) { b.tabIndex = -1; });
      return c;
    }
    originals.map(copy).forEach(function (c) { track.insertBefore(c, originals[0]); });
    originals.map(copy).forEach(function (c) { track.appendChild(c); });
    var items = Array.prototype.slice.call(track.children);
    var index = n;
    var swiped = false;
    var startX = null;

    function mod(i) { return ((i % n) + n) % n; }

    function place(animate) {
      var width = items[0].getBoundingClientRect().width;
      if (!width) return; // hidden tab; refreshed when shown
      var offset = viewport.clientWidth / 2 - (index + 0.5) * width;
      var smooth = animate && !reduceMotion.matches;
      track.style.transition = smooth ? '' : 'none';
      track.style.transform = 'translate3d(' + offset + 'px, 0, 0)';
      items.forEach(function (item, i) { item.classList.toggle('is-center', i === index); });
      if (!smooth) {
        void track.offsetWidth;
        track.style.transition = '';
      }
    }

    // After sliding into a copy, jump back to the same picture in the real set without animating.
    function settle() {
      if (index >= n && index < 2 * n) return;
      index = n + mod(index);
      place(false);
    }

    function go(delta) {
      settle();
      index += delta;
      place(true);
      if (reduceMotion.matches) settle();
    }

    track.addEventListener('transitionend', function (event) {
      if (event.target === track && event.propertyName === 'transform') settle();
    });
    root.querySelector('.carousel__prev').addEventListener('click', function () { go(-1); });
    root.querySelector('.carousel__next').addEventListener('click', function () { go(1); });

    viewport.addEventListener('pointerdown', function (event) { startX = event.clientX; swiped = false; });
    viewport.addEventListener('pointerup', function (event) {
      if (startX === null) return;
      var dx = event.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) { swiped = true; go(dx < 0 ? 1 : -1); }
    });
    viewport.addEventListener('pointercancel', function () { startX = null; });
    // Focus can scroll a hidden overflow; the transform does the moving here.
    viewport.addEventListener('scroll', function () { viewport.scrollLeft = 0; });

    track.addEventListener('click', function (event) {
      var shot = event.target.closest('.shot');
      if (!shot) return;
      if (swiped) { swiped = false; return; }
      var i = Number(shot.closest('.carousel__item').getAttribute('data-index'));
      if (lightbox) lightbox.open(slides, i, originals[i].querySelector('.shot'));
    });

    viewport.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      go(event.key === 'ArrowRight' ? 1 : -1);
      originals[mod(index)].querySelector('.shot').focus({ preventScroll: true });
    });

    // Tabbing onto a picture brings it to the centre.
    track.addEventListener('focusin', function (event) {
      var item = event.target.closest('.carousel__item');
      if (!item || item.classList.contains('is-clone')) return;
      var i = Number(item.getAttribute('data-index'));
      if (i === mod(index)) return;
      settle();
      index = n + i;
      place(true);
    });

    window.addEventListener('resize', function () { place(false); });
    place(false);
    return { refresh: function () { place(false); } };
  }

  // 4. Lightbox: the picture large, arrows and Esc, focus back to the picture that opened it.
  function initLightbox(dialog) {
    if (!dialog || typeof dialog.showModal !== 'function') return null;
    var img = dialog.querySelector('img');
    var caption = dialog.querySelector('figcaption');
    var list = [];
    var at = 0;
    var opener = null;

    function show() {
      var slide = list[at];
      img.src = slide.src;
      img.alt = slide.alt;
      caption.textContent = slide.caption;
    }
    function step(delta) { at = (at + delta + list.length) % list.length; show(); }

    dialog.querySelector('.lightbox__prev').addEventListener('click', function () { step(-1); });
    dialog.querySelector('.lightbox__next').addEventListener('click', function () { step(1); });
    dialog.querySelector('.lightbox__close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === 'ArrowRight') step(1);
    });
    dialog.addEventListener('close', function () {
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    });

    return {
      open: function (slides, start, from) {
        list = slides;
        at = start;
        opener = from;
        show();
        dialog.showModal();
      }
    };
  }

  // 5. Scroll animations, as Lavie's AOS runs them: each block slides or flips in (data-reveal names the
  //    animation) once it is 120px into the window, and plays again whenever it comes back up from below.
  //    Skipped under reduced motion.
  function initReveal() {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!els.length || reduceMotion.matches || !('IntersectionObserver' in window)) return;
    els.forEach(function (el) {
      if (el.style.getPropertyValue('--d')) return;
      var peers = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.hasAttribute('data-reveal'); });
      if (peers.length > 3) el.style.setProperty('--d', ((peers.indexOf(el) % 4) + 1) * 0.1 + 's'); // Lavie's 100-400ms steps
    });
    document.documentElement.classList.add('reveal-ready');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) entry.target.classList.add('is-in');
        else if (entry.boundingClientRect.top > 0) entry.target.classList.remove('is-in'); // below the window again
      });
    }, { rootMargin: '0px 0px -120px 0px' });
    els.forEach(function (el) { observer.observe(el); });
  }
})();
