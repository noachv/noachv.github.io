// Comportements de la page : menu mobile, filtres des projets, lien actif, apparition douce.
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

  /* Apparition douce des éléments situés plus bas dans la page */
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove("is-hidden");
      reveal.unobserve(entry.target);
    });
  }, { threshold: 0.1 });
  $$(".reveal").forEach(el => {
    if (el.getBoundingClientRect().top > window.innerHeight) {
      el.classList.add("is-hidden");
      reveal.observe(el);
    }
  });
})();
