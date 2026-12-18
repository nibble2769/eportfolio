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

    /* 2. Reveals: text fades up, the poster slides in. The hero and contact stay static. */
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
    if (figures.length) gsap.set(figures, { opacity: 0, x: -20 });

    if (textTargets.length) ScrollTrigger.batch(textTargets, {
      start: "top 92%",
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, { opacity: 1, y: 0, duration: 0.4, ease: "power1.out", stagger: 0.04, overwrite: true, clearProps: "opacity,transform" });
      }
    });
    figures.forEach(function (fig) {
      ScrollTrigger.create({
        trigger: fig, start: "top 88%", once: true,
        onEnter: function () {
          gsap.to(fig, { opacity: 1, x: 0, duration: 0.55, ease: "power2.out", overwrite: true, clearProps: "opacity,transform" });
        }
      });
    });

    /* Printing or saving as PDF always shows everything */
    var showAll = function () {
      gsap.set(textTargets.concat(figures), { clearProps: "opacity,transform" });
    };
    window.addEventListener("beforeprint", showAll);

    /* Runs when "reduce motion" is switched on mid-visit: undo everything */
    return function () {
      window.removeEventListener("beforeprint", showAll);
      if (onAnchorClick) document.removeEventListener("click", onAnchorClick);
      if (lenis) { gsap.ticker.remove(raf); gsap.ticker.lagSmoothing(500, 33); lenis.destroy(); }
      textTargets.concat(figures).forEach(function (el) { el.classList.remove("js-reveal"); });
    };
  });
})();
