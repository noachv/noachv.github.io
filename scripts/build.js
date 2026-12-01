// Génère tout le site dans public/ à partir de content/, src/ et static/.
// Usage : node scripts/build.js
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { allPages, esc, LANGS } = require("../src/templates");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "public");
const CONTENT = path.join(ROOT, "content");

const readJson = file => JSON.parse(fs.readFileSync(path.join(CONTENT, file), "utf8"));

function main() {
  const site = readJson("site.json");
  if (process.env.BASE_URL) site.baseUrl = process.env.BASE_URL.replace(/\/+$/, "");

  const ctx = {
    site,
    textes: Object.fromEntries(LANGS.map(l => [l, readJson(`textes.${l}.json`)])),
    projets: readJson("projets.json"),
    referentiel: readJson("competences-e5.json"),
    syntheses: readJson("syntheses.json"),
    sources: readJson("sources-veille.json"),
    veille: fs.existsSync(path.join(CONTENT, "veille.json"))
      ? readJson("veille.json")
      : { majLe: null, erreurs: [], articles: [] }
  };
  validate(ctx);
  // Projets désactivés depuis le panel d'administration (« actif »: false) : ni carte, ni page, ni ligne E5.
  const masques = ctx.projets.filter(p => p.actif === false).map(p => p.slug);
  ctx.projets = ctx.projets.filter(p => p.actif !== false);
  if (masques.length) console.log("Projets désactivés :", masques.join(", "));

  // 1. On repart d'un dossier vide, puis on copie les fichiers statiques (images, documents, icône).
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.cpSync(path.join(ROOT, "static"), OUT, {
    recursive: true,
    filter: src => path.basename(src) !== "A-LIRE.txt"
  });

  // 2. CSS et JS avec une empreinte dans le nom : le navigateur recharge à chaque nouvelle version.
  ctx.assets = {
    css: hashed(path.join(ROOT, "src", "css", "style.css"), "style", ".css"),
    js: hashed(path.join(ROOT, "src", "js", "main.js"), "main", ".js")
  };

  // 3. Documents téléchargeables : le bouton n'apparaît que si le fichier existe.
  ctx.docs = {
    cv: fs.existsSync(path.join(OUT, site.documents.cv)),
    tableau: fs.existsSync(path.join(OUT, site.documents.tableau))
  };

  // 4. Pages HTML.
  const pages = allPages(ctx);
  for (const page of pages) {
    const file = page.path.endsWith("/")
      ? path.join(OUT, page.path, "index.html")
      : path.join(OUT, page.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, page.html);
  }

  // 5. Référencement : sitemap.xml et robots.txt.
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), sitemap(site, pages));
  fs.writeFileSync(path.join(OUT, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${site.baseUrl}/sitemap.xml\n`);

  report(ctx, pages);
}

function hashed(src, name, ext) {
  const data = fs.readFileSync(src);
  const hash = crypto.createHash("sha256").update(data).digest("hex").slice(0, 10);
  const rel = `/assets/${name}.${hash}${ext}`;
  fs.mkdirSync(path.join(OUT, "assets"), { recursive: true });
  fs.writeFileSync(path.join(OUT, rel), data);
  return rel;
}

function sitemap(site, pages) {
  const seen = new Set();
  const urls = pages
    .filter(p => !p.noindex)
    .filter(p => !seen.has(p.path) && seen.add(p.path))
    .map(p => {
      const alts = p.alternates
        ? LANGS.map(l => `\n    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(site.baseUrl + p.alternates[l])}"/>`).join("")
        : "";
      return `  <url>\n    <loc>${esc(site.baseUrl + p.path)}</loc>${alts}\n  </url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

// Vérifie la cohérence des données avant de générer quoi que ce soit.
function validate(ctx) {
  const errors = [];
  const codes = new Set(ctx.referentiel.flatMap(c => c.items.map(i => i.code)));
  const slugs = new Set();
  for (const p of ctx.projets) {
    if (!/^[a-z0-9-]+$/.test(p.slug)) errors.push(`Projet « ${p.slug} » : slug invalide (minuscules, chiffres, tirets).`);
    if (slugs.has(p.slug)) errors.push(`Projet « ${p.slug} » : slug en double.`);
    slugs.add(p.slug);
    for (const l of LANGS) if (!p[l] || !p[l].titre) errors.push(`Projet « ${p.slug} » : textes ${l} manquants.`);
    for (const c of p.competences) {
      if (!codes.has(c.code)) errors.push(`Projet « ${p.slug} » : compétence ${c.code} absente du référentiel.`);
      for (const l of LANGS) if (!c.pourquoi || !c.pourquoi[l]) errors.push(`Projet « ${p.slug} » : « pourquoi » ${l} manquant pour ${c.code}.`);
    }
  }
  if (errors.length) {
    console.error("Erreurs dans les données :\n- " + errors.join("\n- "));
    process.exit(1);
  }
}

// Liste ce qu'il reste à compléter.
function report(ctx, pages) {
  const todo = [];
  for (const file of fs.readdirSync(CONTENT).filter(f => f.endsWith(".json"))) {
    const n = (fs.readFileSync(path.join(CONTENT, file), "utf8").match(/\[À COMPLÉTER/g) || []).length;
    if (n) todo.push(`${file} : ${n} [À COMPLÉTER]`);
  }
  if (!ctx.docs.cv) todo.push(`CV absent : static${ctx.site.documents.cv}`);
  if (!ctx.docs.tableau) todo.push(`Tableau de synthèse absent : static${ctx.site.documents.tableau}`);
  if (!ctx.syntheses.length) todo.push("Aucune synthèse de veille rédigée (content/syntheses.json)");
  if (!ctx.textes.fr.competences.certifs.length) todo.push("Aucune certification renseignée");
  for (const p of ctx.projets) if (!p.image) todo.push(`Projet « ${p.slug} » : pas d'image`);

  console.log(`Site généré dans public/ : ${pages.length} pages, ${ctx.veille.articles.length} articles de veille.`);
  if (todo.length) console.log("Reste à compléter :\n- " + todo.join("\n- "));
}

main();
