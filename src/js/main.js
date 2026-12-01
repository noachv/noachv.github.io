// Comportements de la page : menu mobile, filtres des projets, lien actif.
// Le site reste entièrement utilisable sans JavaScript.
"use strict";
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* Menu mobile */
  const toggle = $(".nav__toggle");
  const menu = $("#menu");
  if (toggle && menu) {
    const setOpen = open => {
      menu.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(!menu.classList.contains("is-open")));
    $$("a", menu).forEach(a => a.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && menu.classList.contains("is-open")) { setOpen(false); toggle.focus(); }
    });
  }

  /* Défilement lent vers les sections (liens du menu, « Voir mes projets »…) */
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let frame = null;
  const stopScroll = () => { cancelAnimationFrame(frame); frame = null; };

  function slowScrollTo(target) {
    stopScroll();
    const offset = ($(".nav") ? $(".nav").offsetHeight : 0) + 8;
    const startY = window.scrollY;
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    const endY = Math.max(0, Math.min(target.getBoundingClientRect().top + startY - offset, maxY));
    const distance = endY - startY;
    if (reduceMotion.matches || Math.abs(distance) < 2) { window.scrollTo(0, endY); return; }
    // Durée proportionnelle à la distance : entre 0,9 et 1,6 seconde.
    const duration = Math.min(1600, Math.max(900, Math.abs(distance) * 0.4));
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / duration);
      window.scrollTo(0, startY + distance * easeInOut(p));
      frame = p < 1 ? requestAnimationFrame(step) : null;
    };
    frame = requestAnimationFrame(step);
  }

  // Si le visiteur fait défiler lui-même pendant l'animation, on lui rend la main.
  ["wheel", "touchstart", "keydown"].forEach(ev => window.addEventListener(ev, () => frame && stopScroll(), { passive: true }));

  document.addEventListener("click", e => {
    const link = e.target.closest('a[href*="#"]');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(link.href, location.href);
    if (url.pathname !== location.pathname || !url.hash || url.hash === "#contenu") return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    history.pushState(null, "", url.hash);
    slowScrollTo(target);
    // Le focus suit la section, pour la navigation au clavier et les lecteurs d'écran.
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  /* Filtres des projets */
  const filters = $$(".filter");
  filters.forEach(btn => btn.addEventListener("click", () => {
    const f = btn.dataset.filter;
    filters.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    $$(".project").forEach(card => { card.hidden = f !== "all" && card.dataset.type !== f; });
  }));

  if (!("IntersectionObserver" in window)) return;

  /* Lien de navigation actif selon la section visible (page d'accueil) */
  const navLinks = $$('.nav__links a[href^="#"]');
  if (navLinks.length) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navLinks.forEach(a => a.classList.toggle("is-current", a.getAttribute("href") === `#${entry.target.id}`));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach(s => spy.observe(s));
  }
})();
