/* Menu: mark the section in view (aria-current). Plain DOM, so it works
   without the CDN scripts and with "reduce motion" switched on. */
(function () {
  "use strict";
  var pairs = Array.prototype.slice.call(document.querySelectorAll('nav a[href^="#"]'))
    .map(function (a) { return { a: a, s: document.getElementById(a.getAttribute("href").slice(1)) }; })
    .filter(function (p) { return p.s; });
  if (!pairs.length) return;
  var current = null, pinned = null, queued = false;
  function pairFor(id) {
    for (var i = 0; i < pairs.length; i++) { if (pairs[i].s.id === id) return pairs[i]; }
    return null;
  }
  function update() {
    queued = false;
    var doc = document.documentElement, line = window.innerHeight * 0.3, active = pinned;
    /* At the very bottom the last, short section (Contact) can never reach the line */
    if (!active && window.scrollY + window.innerHeight >= doc.scrollHeight - 2) active = pairs[pairs.length - 1];
    else if (!active) for (var i = 0; i < pairs.length; i++) { if (pairs[i].s.getBoundingClientRect().top <= line) active = pairs[i]; }
    if (active === current) return;
    if (current) current.a.removeAttribute("aria-current");
    if (active) active.a.setAttribute("aria-current", "location");
    current = active;
  }
  function queue() { if (!queued) { queued = true; window.requestAnimationFrame(update); } }
  /* A menu choice, or the section named in the address on arrival, stays marked until
     the reader scrolls themselves: near the bottom, Next steps and Contact share one scroll position. */
  function unpin() { if (pinned) { pinned = null; queue(); } }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('nav a[href^="#"]');
    if (a) { pinned = pairFor(a.getAttribute("href").slice(1)); queue(); }
  });
  window.addEventListener("wheel", unpin, { passive: true });
  window.addEventListener("pointerdown", unpin, { passive: true });
  window.addEventListener("keydown", function (e) { if (/^(Arrow|Page|Home|End| |Spacebar)/.test(e.key)) unpin(); });
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  if (location.hash.length > 1) pinned = pairFor(decodeURIComponent(location.hash.slice(1)));
  update();
})();

/* Scroll motion: GSAP ScrollTrigger reveals and Lenis smooth scrolling.
   Progressive enhancement only. If a CDN script fails, or the reader has
   "reduce motion" switched on, nothing here runs and the page stays fully visible. */
(function () {
  "use strict";
  var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  var mm = gsap.matchMedia();

  mm.add("(prefers-reduced-motion: no-preference)", function () {
    var root = document.documentElement;
    var lenis = null, raf = null;
    var onAnchorClick = null;

    /* 1. Smooth scrolling (mouse wheel and trackpad; touch keeps native scrolling) */
    if (window.Lenis) {
      lenis = new window.Lenis({ lerp: 0.12, wheelMultiplier: 1, autoRaf: false });
      lenis.on("scroll", ScrollTrigger.update);
      raf = function (time) { lenis.raf(time * 1000); };
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      /* In-page links: scroll with Lenis, keep the sticky nav clear, keep the URL and focus right */
      onAnchorClick = function (e) {
        var link = e.target.closest && e.target.closest('a[href^="#"]');
        if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var id = link.getAttribute("href").slice(1);
        var target = id ? document.getElementById(id) : null;
        if (!target) return;
        e.preventDefault();
        var pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
        var y = target.getBoundingClientRect().top + window.scrollY - pad;
        lenis.scrollTo(Math.max(0, y));
        if (history.pushState) history.pushState(null, "", "#" + id);
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      };
      document.addEventListener("click", onAnchorClick);

    }

    /* 2. Reveals: text fades up, the poster is uncovered top to bottom. The hero and contact stay static. */
    var textTargets = gsap.utils.toArray(
      "main > section:not(.hero):not(#contact) > h2," +
      "main > section:not(.hero):not(#contact) > p," +
      "main .card, main .index li, main table, main .timeline li"
    );
    var figures = gsap.utils.toArray("main figure");

    /* Leave alone anything already on screen (or above it) when the page opens,
       including when it opens straight to a section (#artefact-5), so the first
       view is never blank while the animation waits to start. */
    var pad0 = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    var hashEl = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    var viewTop = hashEl ? hashEl.getBoundingClientRect().top + window.scrollY - pad0 : window.scrollY;
    var fold = viewTop + window.innerHeight * 0.92;
    var belowFold = function (el) { return el.getBoundingClientRect().top + window.scrollY > fold; };
    textTargets = textTargets.filter(belowFold);
    figures = figures.filter(belowFold);

    textTargets.forEach(function (el) { el.classList.add("js-reveal"); });
    figures.forEach(function (el) { el.classList.add("js-reveal"); });

    if (textTargets.length) gsap.set(textTargets, { opacity: 0, y: 12 });
    var posters = figures.map(function (f) { return f.querySelector("img") || f; });
    if (posters.length) gsap.set(posters, { clipPath: "inset(0% 0% 100% 0%)" });

    if (textTargets.length) ScrollTrigger.batch(textTargets, {
      start: "top 92%",
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { opacity: 1, y: 0, duration: 0.45, ease: "power4.out", stagger: 0.04, overwrite: true, clearProps: "opacity,transform" });
      }
    });
    figures.forEach(function (fig, i) {
      ScrollTrigger.create({
        trigger: fig, start: "top 85%", once: true,
        onEnter: function () {
          gsap.to(posters[i], { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power3.inOut", overwrite: true, clearProps: "clipPath" });
        }
      });
    });

    /* 3. The one authored moment: the capabilities table is ticked off row by row,
       as a reviewer ticks a working paper. Skipped if the table is already in view. */
    var table = document.querySelector("#capabilities table");
    var ticks = table && belowFold(table) ? gsap.utils.toArray("#capabilities td .tm") : [];
    if (ticks.length) {
      gsap.set(ticks, { clipPath: "inset(0% 100% 0% 0%)" });
      ScrollTrigger.create({
        trigger: table, start: "top 70%", once: true,
        onEnter: function () {
          gsap.to(ticks, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.3, ease: "power3.out", stagger: 0.1, delay: 0.2, overwrite: true, clearProps: "clipPath" });
        }
      });
    }

    /* Printing or saving as PDF always shows everything */
    var showAll = function () {
      gsap.set(textTargets, { clearProps: "opacity,transform" });
      if (posters.length) gsap.set(posters, { clearProps: "clipPath" });
      if (ticks.length) gsap.set(ticks, { clearProps: "clipPath" });
    };
    window.addEventListener("beforeprint", showAll);

    /* Runs when "reduce motion" is switched on mid-visit: undo everything */
    return function () {
      window.removeEventListener("beforeprint", showAll);
      if (onAnchorClick) document.removeEventListener("click", onAnchorClick);
      if (lenis) { gsap.ticker.remove(raf); gsap.ticker.lagSmoothing(500, 33); lenis.destroy(); }
      textTargets.concat(figures).forEach(function (el) { el.classList.remove("js-reveal"); });
      if (posters.length) gsap.set(posters, { clearProps: "clipPath" });
      if (ticks.length) gsap.set(ticks, { clearProps: "clipPath" });
    };
  });
})();
