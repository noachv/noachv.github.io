// Veille automatique (M3) : lit les flux RSS/Atom de content/sources-veille.json
// et enregistre les nouveaux articles, sans doublon, dans content/veille.json.
// Usage : node scripts/veille.js   (lancé chaque jour par GitHub Actions)
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const SOURCES = path.join(ROOT, "content", "sources-veille.json");
const DATA = path.join(ROOT, "content", "veille.json");
const MAX_ARTICLES = 300;          // on garde les 300 plus récents
const MAX_BYTES = 5 * 1024 * 1024; // un flux de plus de 5 Mo est refusé
const TIMEOUT_MS = 15000;

async function main() {
  const sources = JSON.parse(fs.readFileSync(SOURCES, "utf8"));
  const old = fs.existsSync(DATA)
    ? JSON.parse(fs.readFileSync(DATA, "utf8"))
    : { majLe: null, erreurs: [], articles: [] };

  // L'identifiant d'un article est une empreinte de son lien : c'est ce qui évite les doublons.
  const articles = new Map(old.articles.map(a => [a.id, a]));
  const erreurs = [];
  let ajoutes = 0;

  for (const source of sources) {
    try {
      const xml = await fetchFeed(source.url);
      const items = parseFeed(xml);
      if (!items.length) throw new Error("aucun article trouvé dans le flux");
      for (const item of items) {
        const lien = cleanUrl(item.link);
        if (!lien || !item.title) continue;
        const id = crypto.createHash("sha256").update(lien).digest("hex").slice(0, 12);
        if (articles.has(id)) continue;
        articles.set(id, {
          id,
          titre: clip(item.title, 200),
          lien,
          date: toIso(item.date),
          description: clip(item.description, 600),
          source: source.nom
        });
        ajoutes++;
      }
      console.log(`OK     ${source.nom} : ${items.length} articles dans le flux`);
    } catch (err) {
      // Le détail technique reste dans le journal ; le site n'affiche que le nom de la source.
      console.error(`ERREUR ${source.nom} : ${err.message}`);
      erreurs.push({ source: source.nom });
    }
  }

  const liste = [...articles.values()]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, MAX_ARTICLES);

  // On n'écrit le fichier que s'il y a du nouveau, pour éviter des commits inutiles.
  const changed = ajoutes > 0 || JSON.stringify(erreurs) !== JSON.stringify(old.erreurs || []);
  if (changed) {
    const data = { majLe: ajoutes > 0 ? new Date().toISOString() : old.majLe, erreurs, articles: liste };
    fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");
  }
  console.log(`${ajoutes} nouvel(s) article(s), ${liste.length} au total, ${erreurs.length} source(s) en erreur.`);
}

async function fetchFeed(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "portfolio-veille/1.0", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: "follow"
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error("flux trop volumineux");
  return text;
}

/* ---------- Lecture du XML (RSS 2.0 et Atom), sans dépendance ---------- */

function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.map(b => ({
    title: toText(tag(b, "title")),
    link: tag(b, "link") || atomLink(b),
    date: tag(b, "pubDate") || tag(b, "published") || tag(b, "updated") || tag(b, "dc:date"),
    description: toText(tag(b, "description") || tag(b, "summary") || tag(b, "content"))
  }));
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? unCdata(m[1]).trim() : "";
}

function atomLink(block) {
  const links = [...block.matchAll(/<link\b([^>]*)\/?>/gi)].map(m => m[1]);
  const pick = links.find(a => /rel=["']alternate["']/i.test(a)) || links.find(a => !/rel=/i.test(a)) || links[0];
  const m = pick && pick.match(/href=["']([^"']+)["']/i);
  return m ? m[1] : "";
}

const unCdata = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");

function decode(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
const safeChar = n => (n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "");

// Texte brut : on décode, on retire toute balise HTML, on normalise les espaces.
// L'échappement final est fait au moment de l'affichage (src/templates.js).
function toText(s) {
  let t = decode(s);
  t = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ");
  return decode(t).replace(/\s+/g, " ").trim();
}

// Seuls les liens http et https sont acceptés (pas de javascript:, data:, etc.).
function cleanUrl(raw) {
  try {
    const u = new URL(decode(String(raw || "")).trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

function toIso(s) {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s || "");

main().catch(err => {
  console.error(err);
  process.exit(1);
});
