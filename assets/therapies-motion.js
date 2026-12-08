/* Θεραπείες (κεντρική σελίδα): scroll effects in the same family as the therapy pages.
   1. Each card opens: the coloured rule draws, the photo rises from it like a curtain, the symbol lands.
   2. The photo inside each frame moves a little slower than the page (depth).
   3. The list «Οι θεραπείες μας» follows the reading: the therapy in the middle of the screen is marked in its colour.
      The ring around each symbol fills while its card is being read: empty when the card arrives, full when the reader is half way through it.
   4. Section titles rise word by word.
   5. «Η προσέγγισή μας»: seven therapy symbols appear, and a line draws through three of them while the section scrolls
      (one child, its own route). Each of the three takes its full colour when the line reaches it.
   Decorative only. Without JS the page is complete; with reduced motion nothing moves (states are shown settled).
   Positions are measured once (and again on resize), never inside the scroll frame. */
(function () {
  var main = document.querySelector('main.therapies-refined');
  if (!main || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var entries = Array.prototype.slice.call(main.querySelectorAll('.therapy-entry'));
  var links = Array.prototype.slice.call(main.querySelectorAll('.therapies-guide li'));
  if (!entries.length) return;
  main.classList.add('tp-on');

  function clamp(x, a, b) { return Math.min(Math.max(x, a), b); }

  /* ---- 1. cards open once, when the card has come a fifth of the way up the screen.
     The card is observed, not the photo: the photo is clipped while closed, so it never counts as visible. ---- */
  var cio = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      /* a card that is already above the screen (page opened at an anchor) is shown settled */
      if (e.isIntersecting || e.boundingClientRect.bottom < 0) { e.target.classList.add('tp-in'); cio.unobserve(e.target); }
    });
  }, { threshold: 0, rootMargin: '0px 0px -20% 0px' });
  entries.forEach(function (a) { cio.observe(a); });

  /* ---- 4. section titles rise word by word ---- */
  function splitWords(node, counter) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        var parts = n.textContent.split(/([ \t\n\r]+)/), frag = document.createDocumentFragment();   /* a non-breaking space keeps its two words together */
        parts.forEach(function (p) {
          if (!p) return;
          if (/^[ \t\n\r]+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          var w = document.createElement('span'); w.className = 'tm-w'; w.textContent = p; w.style.setProperty('--w', counter.i++); frag.appendChild(w);
        });
        n.parentNode.replaceChild(frag, n);
      } else if (n.nodeType === 1) splitWords(n, counter);
    });
  }
  var hio = new IntersectionObserver(function (en) {
    en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('tm-show'); hio.unobserve(e.target); } });
  }, { threshold: 0.5 });
  Array.prototype.forEach.call(main.querySelectorAll('section:not(.therapies-hero) h2'), function (h) {
    splitWords(h, { i: 0 }); h.classList.add('tm-words'); hio.observe(h);
  });

  /* ---- 5. the route: symbols appear once; where each stop sits along the line is measured once ---- */
  var way = main.querySelector('.therapies-way'), stops = [], wayTop = 0, wayP = '';
  if (way) {
    var wio = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { way.classList.add('tw-in'); wio.unobserve(way); } });
    }, { threshold: 0.35 });
    wio.observe(way);
    var route = way.querySelector('.tw-route'), len = route && route.getTotalLength ? route.getTotalLength() : 0;
    Array.prototype.forEach.call(way.querySelectorAll('.tw-r'), function (g) {
      var x = +g.getAttribute('data-x'), yy = +g.getAttribute('data-y'), bestAt = 0, bestD = Infinity, k, pt, dd;
      for (k = 0; len && k <= 160; k++) { pt = route.getPointAtLength(len * k / 160); dd = (pt.x - x) * (pt.x - x) + (pt.y - yy) * (pt.y - yy); if (dd < bestD) { bestD = dd; bestAt = k / 160; } }
      stops.push({ el: g, at: Math.max(0, bestAt - 0.04), on: false });
    });
  }

  /* ---- 2, 3, 5. one scroll loop, on measured positions ---- */
  var boxes = [], vh = window.innerHeight, active = -1, ticking = false;
  function measure() {
    var y = window.scrollY; vh = window.innerHeight;
    boxes = entries.map(function (a) {
      var r = a.getBoundingClientRect(), ph = a.querySelector('.therapy-photo'), pr = ph ? ph.getBoundingClientRect() : r;
      return { el: a, fill: '', top: r.top + y, bottom: r.bottom + y, pmid: pr.top + y + pr.height / 2, ph: pr.height, img: ph && ph.querySelector('img') };
    });
    if (way) wayTop = way.getBoundingClientRect().top + y;
  }
  function frame() {
    ticking = false;
    var y = window.scrollY, mid = y + vh / 2, best = -1, bestDist = Infinity, i, b, d, f;
    for (i = 0; i < boxes.length; i++) {
      b = boxes[i];
      d = (b.top <= mid && b.bottom >= mid) ? 0 : Math.min(Math.abs(b.top - mid), Math.abs(b.bottom - mid));
      if (d < bestDist) { bestDist = d; best = i; }
      /* the ring: 0 when the top of the card is three quarters down the screen, 1 when the middle of the card reaches the middle of the screen */
      f = clamp((y + vh * 0.75 - b.top) / ((b.bottom - b.top) / 2 + vh * 0.25), 0, 1).toFixed(3);
      if (f !== b.fill) { b.fill = f; b.el.style.setProperty('--fill', f); }
      /* depth: only for photos near the screen; the photo travels up to 5% of its height each way */
      if (b.img && b.pmid > y - b.ph && b.pmid < y + vh + b.ph) {
        b.img.style.setProperty('--py', (clamp((b.pmid - mid) / (vh / 2 + b.ph / 2), -1, 1) * -b.ph * 0.05).toFixed(1) + 'px');
      }
    }
    if (way) {
      /* the line starts when the drawing comes into the screen and is complete when its top reaches the middle,
         so the whole route is drawn while the drawing is still in full view */
      var p = clamp((y + vh * 0.85 - wayTop) / (vh * 0.35), 0, 1), ps = p.toFixed(3);
      if (ps !== wayP) {
        wayP = ps; way.style.setProperty('--p', ps);
        for (i = 0; i < stops.length; i++) if ((p >= stops[i].at && p > 0) !== stops[i].on) { stops[i].on = !stops[i].on; stops[i].el.classList.toggle('is-on', stops[i].on); }
      }
    }
    /* nothing is marked before the list reaches the middle of the screen or after it has left */
    if (!boxes.length || mid < boxes[0].top - vh * 0.25 || mid > boxes[boxes.length - 1].bottom + vh * 0.25) best = -1;
    if (best !== active) {
      active = best;
      for (i = 0; i < entries.length; i++) {
        entries[i].classList.toggle('is-on', i === active);
        if (links[i]) links[i].classList.toggle('is-on', i === active);
      }
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function remeasure() { measure(); onScroll(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(main);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  measure(); frame();
})();
