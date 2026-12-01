// Vérifications automatiques du site généré (à lancer après le build) :
// liens internes, titres et descriptions uniques, balises de référencement, images décrites, sitemap.
// Usage : node scripts/check.js
"use strict";
const fs = require("fs");
const path = require("path");

const OUT = path.resolve(__dirname, "..", "public");
const problems = [];
const titles = new Map();
const descriptions = new Map();

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

const urlOf = file => "/" + path.relative(OUT, file).replace(/\\/g, "/").replace(/index\.html$/, "");

function resolves(href) {
  const clean = href.split("#")[0].split("?")[0];
  if (!clean) return true;
  const target = path.join(OUT, decodeURIComponent(clean));
  if (clean.endsWith("/")) return fs.existsSync(path.join(target, "index.html"));
  return fs.existsSync(target);
}

const htmlFiles = walk(OUT).filter(f => f.endsWith(".html"));
for (const file of htmlFiles) {
  const url = urlOf(file);
  const html = fs.readFileSync(file, "utf8");
  const noindex = /<meta name="robots" content="noindex">/.test(html);

  if (!/<html lang="(fr|en)">/.test(html)) problems.push(`${url} : attribut lang manquant`);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (html.match(/<meta name="description" content="([^"]*)">/) || [])[1];
  if (!title) problems.push(`${url} : <title> manquant`);
  if (!desc) problems.push(`${url} : description manquante`);
  if (!noindex) {
    if (!/<link rel="canonical"/.test(html)) problems.push(`${url} : adresse canonique manquante`);
    if (!/property="og:title"/.test(html)) problems.push(`${url} : balises de partage manquantes`);
    if (titles.has(title)) problems.push(`${url} : titre identique à ${titles.get(title)}`);
    if (descriptions.has(desc) && !url.includes("/page/")) problems.push(`${url} : description identique à ${descriptions.get(desc)}`);
    titles.set(title, url);
    descriptions.set(desc, url);
  }

  for (const [, tag] of html.matchAll(/(<img\b[^>]*>)/g)) {
    if (!/\balt="/.test(tag)) problems.push(`${url} : image sans attribut alt`);
  }
  for (const [, href] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    if (!href.startsWith("/")) { problems.push(`${url} : lien relatif ${href}`); continue; }
    if (!resolves(href)) problems.push(`${url} : lien cassé ${href}`);
  }
}

// Chaque adresse du sitemap doit exister.
const sitemap = fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8");
const base = (sitemap.match(/<loc>(https?:\/\/[^/<]+)/) || [])[1] || "";
for (const [, loc] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  if (!resolves(loc.replace(base, ""))) problems.push(`sitemap : ${loc} n'existe pas`);
}

const todo = htmlFiles.reduce((n, f) => n + (fs.readFileSync(f, "utf8").match(/\[À COMPLÉTER/g) || []).length, 0);

console.log(`${htmlFiles.length} pages vérifiées.`);
if (todo) console.log(`${todo} mention(s) [À COMPLÉTER] encore visibles sur le site.`);
if (problems.length) {
  console.log(`${problems.length} problème(s) :\n- ` + problems.join("\n- "));
  process.exit(1);
}
console.log("Aucun problème détecté.");
