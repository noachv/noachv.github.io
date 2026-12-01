// Modèles HTML du site. Chaque fonction reçoit les données et renvoie du HTML.
// Règle de sécurité : tout texte venant des données passe par esc() ou txt() avant d'être affiché.
"use strict";
const { articleCover, syntheseCover, projetCover } = require("./covers");

const LANGS = ["fr", "en"];
const TODO = /\[À COMPLÉTER[^\]]*\]/g;

/* ---------- Outils ---------- */

// Échappe les caractères spéciaux HTML.
const esc = (s = "") => String(s).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// N'accepte que les liens http(s), mailto ou internes ; sinon renvoie "#".
const safeUrl = u => /^(https?:\/\/|\/(?!\/)|mailto:)/i.test(String(u || "")) ? String(u) : "#";

// Texte enrichi minimal : **gras**, [lien](https://…), {email}, et repérage des [À COMPLÉTER].
function txt(s, ctx) {
  let h = esc(s);
  h = h.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    (_, label, url) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`);
  if (ctx) {
    const mail = esc(ctx.site.contact.email);
    h = h.replace(/\{email\}/g, `<a href="mailto:${mail}">${mail}</a>`);
  }
  return h.replace(TODO, m => `<mark class="todo">${m}</mark>`);
}

// Texte brut pour les attributs (title, description) : sans balisage.
const plain = s => String(s || "").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

function formatMonth(ym, lang) {
  if (!ym) return "";
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", { month: "long", year: "numeric" })
    .format(new Date(Date.UTC(y, m - 1, 1)));
}

function formatDate(iso, lang) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(d);
}

function projectDates(p, lang) {
  const a = formatMonth(p.dates.debut, lang), b = formatMonth(p.dates.fin, lang);
  return a === b || !b ? a : `${a} — ${b}`;
}

/* ---------- Adresses de chaque page, par langue ---------- */

const routes = {
  fr: {
    home: "/",
    projet: s => `/projets/${s}/`,
    veille: n => (n > 1 ? `/veille/page/${n}/` : "/veille/"),
    legal: "/mentions-legales/",
    privacy: "/confidentialite/"
  },
  en: {
    home: "/en/",
    projet: s => `/en/projects/${s}/`,
    veille: n => (n > 1 ? `/en/tech-watch/page/${n}/` : "/en/tech-watch/"),
    legal: "/en/legal-notice/",
    privacy: "/en/privacy/"
  }
};

// Renvoie { fr: "/…", en: "/…" } pour une même page dans les deux langues.
const both = fn => Object.fromEntries(LANGS.map(l => [l, fn(routes[l])]));

/* ---------- Gabarit commun ---------- */

function layout(ctx, lang, page) {
  const { site, assets } = ctx;
  const t = ctx.textes[lang];
  const url = site.baseUrl + page.path;
  const alt = page.alternates;
  const hreflang = alt ? [
    ...LANGS.map(l => `<link rel="alternate" hreflang="${l}" href="${esc(site.baseUrl + alt[l])}">`),
    `<link rel="alternate" hreflang="x-default" href="${esc(site.baseUrl + alt.fr)}">`
  ].join("\n  ") : "";

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${esc(plain(page.title))}</title>
  <meta name="description" content="${esc(plain(page.description))}">
  ${page.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`}
  ${hreflang}
  <meta property="og:type" content="${page.ogType || "website"}">
  <meta property="og:site_name" content="${esc(site.nom)}">
  <meta property="og:title" content="${esc(plain(page.title))}">
  <meta property="og:description" content="${esc(plain(page.description))}">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:locale" content="${t.locale}">
  <meta name="twitter:card" content="summary">
  <meta name="theme-color" content="#161616">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${assets.css}">
  <script src="${assets.js}" defer></script>
</head>
<body>
${header(ctx, lang, page)}
<main id="contenu" tabindex="-1">
${page.body}
</main>
${footer(ctx, lang)}
</body>
</html>
`;
}

function header(ctx, lang, page) {
  const t = ctx.textes[lang];
  const r = routes[lang];
  const pre = page.isHome ? "" : r.home;
  const other = lang === "fr" ? "en" : "fr";
  const otherHref = (page.alternates && page.alternates[other]) || routes[other].home;
  const [i1, i2] = ctx.site.initiales;
  const links = [
    ["about", t.nav.apropos], ["path", t.nav.parcours], ["projects", t.nav.projets],
    ["internships", t.nav.stages], ["e5", t.nav.synthese], ["watch", t.nav.veille]
  ];
  return `<a class="skip" href="#contenu">${esc(t.nav.skip)}</a>
<header class="nav">
  <div class="container nav__inner">
    <a href="${r.home}" class="nav__logo" aria-label="${esc(t.nav.accueil)}">${esc(i1)}${esc(i2)}</a>
    <button class="nav__toggle" type="button" aria-label="${esc(t.nav.menu)}" aria-expanded="false" aria-controls="menu"><span></span><span></span><span></span></button>
    <nav class="nav__links" id="menu" aria-label="${esc(t.nav.principale)}">
      ${links.map(([id, label]) => `<a href="${pre}#${id}">${esc(label)}</a>`).join("\n      ")}
      <a href="${otherHref}" class="nav__lang" hreflang="${other}" lang="${other}">${esc(t.nav.autreLangue)}</a>
      <a href="${pre}#contact" class="btn btn--outline btn--small">${esc(t.nav.contact)}</a>
    </nav>
  </div>
</header>`;
}

function footer(ctx, lang) {
  const t = ctx.textes[lang];
  const r = routes[lang];
  return `<footer class="footer">
  <div class="container footer__inner">
    <p>© ${new Date().getFullYear()} ${esc(ctx.site.nom)} · BTS SIO SLAM</p>
    <p><a href="${r.legal}">${esc(t.footer.mentions)}</a> · <a href="${r.privacy}">${esc(t.footer.confidentialite)}</a></p>
  </div>
</footer>`;
}

const sectionHead = (eyebrow, titre, intro, ctx) => `<header class="section__head">
      ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ""}
      <h2>${esc(titre)}</h2>
      ${intro ? `<p class="section__intro">${txt(intro, ctx)}</p>` : ""}
    </header>`;

/* ---------- Page d'accueil ---------- */

function home(ctx, lang) {
  const t = ctx.textes[lang];
  const { site, docs } = ctx;
  const body = [
    hero(ctx, lang),
    about(ctx, lang),
    path(ctx, lang),
    skills(ctx, lang),
    projectsSection(ctx, lang),
    internships(ctx, lang),
    synthese(ctx, lang),
    watch(ctx, lang),
    contact(ctx, lang)
  ].join("\n");
  return {
    path: routes[lang].home,
    alternates: both(r => r.home),
    isHome: true,
    title: t.meta.titre,
    description: t.meta.description,
    ogType: "profile",
    body
  };

  function hero() {
    // Le visuel du héros est un extrait réel de la veille automatique : les 3 dernières publications.
    const latest = ctx.veille.articles.slice(0, 3);
    const r = routes[lang];
    const bulletin = latest.length ? `<aside class="bulletin" aria-label="${esc(t.hero.bulletinTitre)}">
      <div class="bulletin__head">
        <p class="bulletin__title">${esc(t.hero.bulletinTitre)}</p>
        <span class="bulletin__status">${esc(t.hero.bulletinStatut)}</span>
      </div>
      <ol class="bulletin__list">
        ${latest.map(a => `<li class="bulletin__item"><a href="${esc(safeUrl(a.lien))}" target="_blank" rel="noopener noreferrer">
          <span class="bulletin__meta">${esc(formatDate(a.date, lang) || ctx.textes[lang].veillePage.dateInconnue)} · ${esc(a.source)}</span>
          <span class="bulletin__name">${esc(a.titre)}</span>
        </a></li>`).join("\n        ")}
      </ol>
      <a class="bulletin__foot link-arrow" href="${r.veille(1)}">${esc(t.hero.bulletinVoir)}</a>
    </aside>` : "";
    return `<section class="hero">
  <div class="container hero__inner">
    <div class="hero__text">
      <h1>${esc(site.prenom)} ${esc(site.nomFamille)}</h1>
      <p class="hero__title">${esc(t.hero.intitule)}</p>
      <p class="hero__subtitle">${txt(t.hero.accroche)}</p>
      <div class="hero__actions">
        <a href="#projects" class="btn btn--gold">${esc(t.hero.ctaProjets)}</a>
        ${docs.cv ? `<a href="${site.documents.cv}" class="btn btn--outline" download>${esc(t.hero.ctaCv)}</a>` : ""}
      </div>
    </div>
    ${bulletin}
  </div>
</section>`;
  }
}

function about(ctx, lang) {
  const t = ctx.textes[lang].apropos;
  return `<section class="section" id="about">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre)}
    <div class="about">
      <div class="about__text">
        <p class="lead">${txt(t.lead)}</p>
        ${t.paragraphes.map(p => `<p>${txt(p)}</p>`).join("\n        ")}
      </div>
      <dl class="about__info">
        ${t.infos.map(i => `<div><dt>${esc(i.label)}</dt><dd>${txt(i.valeur)}</dd></div>`).join("\n        ")}
      </dl>
    </div>
  </div>
</section>`;
}

function path(ctx, lang) {
  const t = ctx.textes[lang].parcours;
  return `<section class="section" id="path">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre, t.intro)}
    <ol class="timeline timeline--blocs">
      ${t.blocs.map(b => `<li>
        <span class="timeline__date">${esc(b.num)}</span>
        <h3>${esc(b.titre)}</h3>
        <p>${txt(b.texte)}</p>
      </li>`).join("\n      ")}
    </ol>
    <ol class="timeline">
      ${t.etapes.map(e => `<li>
        <span class="timeline__date">${esc(e.dates)}</span>
        <h3>${esc(e.titre)}</h3>
        <p>${txt(e.lieu)}</p>
      </li>`).join("\n      ")}
    </ol>
  </div>
</section>`;
}

function skills(ctx, lang) {
  const t = ctx.textes[lang].competences;
  const groupes = t.groupes.filter(g => g.items.length);
  return `<section class="section" id="skills">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre)}
    <div class="skills">
      ${groupes.map(g => `<div class="skill-group">
        <h3>${esc(g.label)}</h3>
        <ul class="tags">${g.items.map(i => `<li>${txt(i)}</li>`).join("")}</ul>
      </div>`).join("\n      ")}
    </div>
    ${t.certifs.length ? `<h3 class="subhead">${esc(t.certifsTitre)}</h3>
    <div class="certifs">
      ${t.certifs.map(c => `<div class="certif"><h4>${esc(c.titre)}</h4><p>${txt(c.detail)}</p></div>`).join("\n      ")}
    </div>` : ""}
  </div>
</section>`;
}

function projectsSection(ctx, lang) {
  const t = ctx.textes[lang].projets;
  const types = [...new Set(ctx.projets.map(p => p.type))];
  const filters = types.length > 1 ? `<div class="filters" role="group" aria-label="${esc(t.filtrer)}">
      <button type="button" class="filter" data-filter="all" aria-pressed="true">${esc(t.filtres.all)}</button>
      ${types.map(ty => `<button type="button" class="filter" data-filter="${esc(ty)}" aria-pressed="false">${esc(t.filtres[ty] || ty)}</button>`).join("\n      ")}
    </div>` : "";
  return `<section class="section" id="projects">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre, t.intro)}
    ${filters}
    <div class="projects">
      ${ctx.projets.map((p, i) => projectCard(ctx, lang, p, i)).join("\n      ")}
    </div>
  </div>
</section>`;
}

function projectCard(ctx, lang, p, i) {
  const t = ctx.textes[lang].projets;
  const c = p[lang];
  return `<a class="project" href="${routes[lang].projet(p.slug)}" data-type="${esc(p.type)}">
        ${p.image
          ? `<img class="project__cover" src="${esc(safeUrl(p.image))}" alt="" loading="lazy">`
          : `<span class="project__cover">${projetCover(p, t.types[p.type] || p.type)}</span>`}
        <span class="project__body">
          <span class="project__type">${esc(t.types[p.type] || p.type)} · ${esc(projectDates(p, lang))}</span>
          <span class="project__title">${esc(c.titre)}</span>
          <span class="project__resume">${txt(c.resume)}</span>
          <span class="tags project__techs">${p.technos.map(x => `<span>${esc(x)}</span>`).join("")}</span>
          <span class="project__more">${esc(t.voir)}</span>
        </span>
      </a>`;
}

function internships(ctx, lang) {
  const t = ctx.textes[lang].stages;
  return `<section class="section" id="internships">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre)}
    <div class="stages">
      ${t.liste.map(s => `<article class="stage">
        <p class="stage__badge">${esc(s.badge)}</p>
        <h3>${esc(s.titre)}</h3>
        <p class="stage__meta">${esc(s.meta)}</p>
        <p>${txt(s.texte)}</p>
        ${s.details.length ? `<dl class="stage__details">${s.details.map(d => `<div><dt>${esc(d.label)}</dt><dd>${txt(d.valeur)}</dd></div>`).join("")}</dl>` : ""}
        ${s.missions.length ? `<h4>${esc(s.missionsTitre)}</h4>
        <ul class="checklist">${s.missions.map(m => `<li>${txt(m)}</li>`).join("")}</ul>` : ""}
        ${s.projet && ctx.projets.some(p => p.slug === s.projet) ? `<a class="link-arrow" href="${routes[lang].projet(s.projet)}">${esc(t.voirProjet)}</a>` : ""}
      </article>`).join("\n      ")}
    </div>
  </div>
</section>`;
}

function synthese(ctx, lang) {
  const t = ctx.textes[lang].synthese;
  const ref = ctx.referentiel;
  const covers = (p, cat) => p.competences.some(c => c.code.split(".")[0] === cat.code);
  const totals = ref.map(cat => ctx.projets.filter(p => covers(p, cat)).length);
  return `<section class="section" id="e5">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre, t.intro)}
    <ol class="comp-legend">
      ${ref.map(c => `<li><b>${esc(c.code)}</b><span>${esc(c[lang])}</span></li>`).join("\n      ")}
    </ol>
    <div class="table-wrap">
      <table class="synth">
        <thead><tr><th scope="col">${esc(t.colonneProjet)}</th>${ref.map(c => `<th scope="col"><abbr title="${esc(c[lang])}">${esc(c.code)}</abbr></th>`).join("")}</tr></thead>
        <tbody>
          ${ctx.projets.map(p => `<tr><th scope="row"><a href="${routes[lang].projet(p.slug)}">${esc(p[lang].titre)}</a></th>${ref.map(cat => `<td>${covers(p, cat) ? `<span class="dot" role="img" aria-label="${esc(t.couverte)}"></span>` : ""}</td>`).join("")}</tr>`).join("\n          ")}
        </tbody>
        <tfoot><tr><th scope="row">${esc(t.total)}</th>${totals.map(n => `<td>${n}</td>`).join("")}</tr></tfoot>
      </table>
    </div>
    ${ctx.docs.tableau ? `<p class="center"><a href="${ctx.site.documents.tableau}" class="btn btn--green" download>${esc(t.telecharger)}</a></p>` : ""}
  </div>
</section>`;
}

function watch(ctx, lang) {
  const t = ctx.textes[lang].veille;
  const latest = ctx.veille.articles.slice(0, 3);
  const syntheses = ctx.syntheses;
  return `<section class="section" id="watch">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre, t.question)}
    <div class="veille-grid">
      <article><h3>${esc(t.sujetTitre)}</h3><p class="muted">${txt(t.sujet)}</p></article>
      <article><h3>${esc(t.pourquoiTitre)}</h3><p class="muted">${txt(t.pourquoi)}</p></article>
    </div>

    <h3 class="subhead">${esc(t.methodeTitre)}</h3>
    <div class="tools">
      ${t.methode.map(m => `<div class="tool"><h4>${esc(m.titre)}</h4><p>${txt(m.texte)}</p></div>`).join("\n      ")}
    </div>
    <p class="method-note">${txt(t.rythme)}</p>

    ${syntheses.length ? `<h3 class="subhead">${esc(t.synthesesTitre)}</h3>
    <ul class="vcards vcards--2">
      ${syntheses.map(s => vcard(ctx, lang, {
        href: s.url,
        cover: syntheseCover(s),
        meta: `${s.date} · ${s.source}`,
        titre: s.titre[lang],
        texte: s.resume[lang],
        long: true
      })).join("\n      ")}
    </ul>` : ""}

    <h3 class="subhead">${esc(t.fluxTitre)}</h3>
    ${latest.length ? `<ul class="vcards">
      ${latest.map(a => articleCard(ctx, lang, a)).join("\n      ")}
    </ul>` : `<p class="notice">${esc(ctx.textes[lang].veillePage.vide)}</p>`}
    <p class="vcards__foot">${sourcesLine(ctx, lang)} · <a class="link-arrow" href="${routes[lang].veille(1)}">${esc(t.fluxVoir)}</a></p>

    ${t.conclusion ? `<aside class="panel">
      <h3>${esc(t.conclusionTitre)}</h3>
      <p>${txt(t.conclusion)}</p>
    </aside>` : ""}
  </div>
</section>`;
}

// Carte de veille : couverture, date et source, titre, extrait, lien vers l'article d'origine.
function vcard(ctx, lang, { href, cover, meta, titre, texte, long }) {
  const t = ctx.textes[lang].veille;
  const max = long ? 420 : 170;
  const extrait = texte && texte.length > max ? texte.slice(0, max).trimEnd() + "…" : texte;
  return `<li class="vcard${long ? " vcard--long" : ""}">
        <a class="vcard__link" href="${esc(safeUrl(href))}" target="_blank" rel="noopener noreferrer">
          <span class="vcard__cover">${cover}<span class="vcard__open" aria-hidden="true">↗</span></span>
          <span class="vcard__body">
            <span class="vcard__meta">${esc(meta)}</span>
            <span class="vcard__title">${esc(titre)}</span>
            ${extrait ? `<span class="vcard__text">${esc(extrait)}</span>` : ""}
            <span class="vcard__more">${esc(t.lireArticle)}</span>
          </span>
        </a>
      </li>`;
}

function articleCard(ctx, lang, a) {
  const tv = ctx.textes[lang].veillePage;
  return vcard(ctx, lang, {
    href: a.lien,
    cover: articleCover(a),
    meta: `${formatDate(a.date, lang) || tv.dateInconnue} · ${a.source}`,
    titre: a.titre,
    texte: a.description
  });
}

function sourcesLine(ctx, lang) {
  const tv = ctx.textes[lang].veillePage;
  const { majLe } = ctx.veille;
  const sources = [...new Set(ctx.sources.map(s => s.nom.split(" · ")[0]))].join(", ");
  return `${esc(tv.sources)} ${esc(sources)}${majLe ? ` · ${esc(tv.majLe)} ${esc(formatDate(majLe, lang))}` : ""}`;
}

function contact(ctx, lang) {
  const t = ctx.textes[lang].contact;
  const c = ctx.site.contact;
  return `<section class="contact" id="contact">
  <div class="container">
    ${sectionHead(t.eyebrow, t.titre, t.accroche)}
    <ul class="contact__links">
      <li><a href="mailto:${esc(c.email)}"><span>${esc(t.email)}</span>${esc(c.email)}</a></li>
      <li><a href="https://github.com/${esc(c.github)}" target="_blank" rel="noopener"><span>${esc(t.github)}</span>github.com/${esc(c.github)}</a></li>
      <li><div class="contact__card"><span>${esc(t.discord)}</span>${esc(c.discord)}</div></li>
    </ul>
  </div>
</section>`;
}

/* ---------- Pages de projet ---------- */

function projectPage(ctx, lang, p) {
  const t = ctx.textes[lang].projet;
  const types = ctx.textes[lang].projets.types;
  const c = p[lang];
  const r = routes[lang];

  const equipe = p.equipe === "seul" ? t.seul : fill(t.enEquipe, { n: p.equipe });
  const liens = [];
  if (p.liens.site) liens.push(`<a class="btn btn--gold" href="${esc(safeUrl(p.liens.site))}" target="_blank" rel="noopener">${esc(t.site)}</a>`);
  if (p.liens.code === "prive") liens.push(`<span class="btn btn--disabled" aria-disabled="true">${esc(t.codePrive)}</span>`);
  else if (p.liens.code) liens.push(`<a class="btn btn--outline" href="${esc(safeUrl(p.liens.code))}" target="_blank" rel="noopener">${esc(t.code)}</a>`);
  if (p.liens.doc) liens.push(`<a class="btn btn--outline" href="${esc(safeUrl(p.liens.doc))}">${esc(t.doc)}</a>`);

  // M2 : compétences groupées par catégorie, catégories vides masquées.
  const groupes = ctx.referentiel.map(cat => ({
    cat,
    items: p.competences
      .filter(x => x.code.split(".")[0] === cat.code)
      .map(x => ({ ...x, ref: cat.items.find(i => i.code === x.code) }))
  })).filter(g => g.items.length);

  const body = `<article class="page container">
  <p><a class="link-back" href="${r.home}#projects">← ${esc(t.retour)}</a></p>
  <header class="page__head">
    <p class="eyebrow">${esc(types[p.type] || p.type)} · ${esc(c.duree)}</p>
    <h1>${esc(c.titre)}</h1>
    <p class="lead">${txt(c.resume)}</p>
  </header>

  <dl class="facts">
    <div><dt>${esc(t.dates)}</dt><dd>${esc(projectDates(p, lang))}</dd></div>
    <div><dt>${esc(t.equipe)}</dt><dd>${esc(equipe)}</dd></div>
    <div><dt>${esc(t.technos)}</dt><dd><span class="tags">${p.technos.map(x => `<span>${esc(x)}</span>`).join("")}</span></dd></div>
  </dl>

  ${p.image && !(p.captures || []).length ? `<img class="page__image" src="${esc(safeUrl(p.image))}" alt="${esc(t.image)} : ${esc(c.titre)}">` : ""}

  <div class="page__sections">
    <section><h2>${esc(t.contexte)}</h2><p>${txt(c.contexte)}</p></section>
    <section><h2>${esc(t.objectif)}</h2><p>${txt(c.objectif)}</p></section>
    <section><h2>${esc(t.role)}</h2><p>${txt(c.role)}</p></section>
    <section><h2>${esc(t.resultat)}</h2><p>${txt(c.resultat)}</p></section>
  </div>

  ${(p.captures || []).length ? `<section class="shots">
    <h2>${esc(t.captures)}</h2>
    ${p.captures.map(s => `<figure class="shot">
      <a href="${esc(safeUrl(s.src))}" target="_blank" rel="noopener"><img src="${esc(safeUrl(s.src))}" alt="${esc(s.alt[lang])}" loading="lazy"></a>
      <figcaption>${txt(s.legende[lang])}</figcaption>
    </figure>`).join("\n    ")}
  </section>` : ""}

  ${liens.length ? `<section class="page__links"><h2>${esc(t.liens)}</h2><p class="btn-row">${liens.join("\n    ")}</p></section>` : ""}

  ${groupes.length ? `<section class="comp">
    <h2>${esc(t.competencesTitre)}</h2>
    <p class="muted">${esc(t.competencesIntro)}</p>
    ${groupes.map(g => `<div class="comp__group">
      <h3><b>${esc(g.cat.code)}</b> ${esc(g.cat[lang])}</h3>
      <ul>
        ${g.items.map(x => `<li><p class="comp__item">${esc(x.ref ? x.ref[lang] : x.code)}</p><p class="comp__why">${txt(x.pourquoi[lang])}</p></li>`).join("\n        ")}
      </ul>
    </div>`).join("\n    ")}
  </section>` : ""}
</article>`;

  return {
    path: r.projet(p.slug),
    alternates: both(rr => rr.projet(p.slug)),
    title: `${c.titre} · ${ctx.site.nom}`,
    description: c.resume,
    ogType: "article",
    body
  };
}

/* ---------- Pages de veille (M3) ---------- */

function veillePages(ctx, lang) {
  const t = ctx.textes[lang].veillePage;
  const r = routes[lang];
  const { articles, erreurs } = ctx.veille;
  const per = ctx.site.veilleParPage;
  const total = Math.max(1, Math.ceil(articles.length / per));
  const pages = [];

  for (let n = 1; n <= total; n++) {
    const slice = articles.slice((n - 1) * per, n * per);
    const pager = total > 1 ? `<nav class="pager" aria-label="${esc(t.pagination)}">
    ${n > 1 ? `<a href="${r.veille(n - 1)}" rel="prev">← ${esc(t.precedent)}</a>` : "<span></span>"}
    <span>${esc(fill(t.page, { n, total }))}</span>
    ${n < total ? `<a href="${r.veille(n + 1)}" rel="next">${esc(t.suivant)} →</a>` : "<span></span>"}
  </nav>` : "";

    const body = `<section class="page container">
  <header class="page__head">
    <p class="eyebrow">${esc(ctx.textes[lang].veille.eyebrow)}</p>
    <h1>${esc(t.titre)}</h1>
    <p class="lead">${esc(t.intro)}</p>
    <p class="muted">${sourcesLine(ctx, lang)}</p>
  </header>
  ${erreurs.length ? `<div class="notice notice--error" role="status"><p>${esc(t.erreur)}</p><ul>${erreurs.map(e => `<li>${esc(e.source)}</li>`).join("")}</ul></div>` : ""}
  ${slice.length ? `<ul class="vcards">
      ${slice.map(a => articleCard(ctx, lang, a)).join("\n      ")}
  </ul>` : `<p class="notice">${esc(t.vide)}</p>`}
  ${pager}
</section>`;

    pages.push({
      path: r.veille(n),
      alternates: both(rr => rr.veille(n)),
      title: `${t.titre}${n > 1 ? ` · ${fill(t.page, { n, total })}` : ""} · ${ctx.site.nom}`,
      description: t.description,
      body
    });
  }

  return pages;
}

/* ---------- Pages légales et 404 ---------- */

function legalPage(ctx, lang, key, routeKey) {
  const t = ctx.textes[lang][key];
  const body = `<article class="page page--narrow container">
  <header class="page__head"><h1>${esc(t.titre)}</h1></header>
  ${t.sections.map(s => `<section><h2>${esc(s.titre)}</h2>${s.paragraphes.map(p => `<p>${txt(p, ctx)}</p>`).join("")}</section>`).join("\n  ")}
</article>`;
  return {
    path: routes[lang][routeKey],
    alternates: both(r => r[routeKey]),
    title: `${t.titre} · ${ctx.site.nom}`,
    description: t.description,
    body
  };
}

function notFound(ctx) {
  const fr = ctx.textes.fr.e404, en = ctx.textes.en.e404;
  return {
    path: "/404.html",
    noindex: true,
    title: `${fr.titre} · ${ctx.site.nom}`,
    description: fr.texte,
    body: `<section class="page page--narrow container center">
  <p class="eyebrow">404</p>
  <h1>${esc(fr.titre)}</h1>
  <p>${esc(fr.texte)}</p>
  <p><a class="btn btn--gold" href="/">${esc(fr.retour)}</a></p>
  <p class="muted" lang="en">${esc(en.texte)} <a href="/en/">${esc(en.retour)}</a></p>
</section>`
  };
}

/* ---------- Liste de toutes les pages ---------- */

function allPages(ctx) {
  const out = [];
  for (const lang of LANGS) {
    const pages = [
      home(ctx, lang),
      ...ctx.projets.map(p => projectPage(ctx, lang, p)),
      ...veillePages(ctx, lang),
      legalPage(ctx, lang, "legal", "legal"),
      legalPage(ctx, lang, "confidentialite", "privacy")
    ];
    for (const page of pages) out.push({ ...page, lang, html: layout(ctx, lang, page) });
  }
  const nf = notFound(ctx);
  out.push({ ...nf, lang: "fr", html: layout(ctx, "fr", nf) });
  return out;
}

module.exports = { allPages, esc, LANGS };
