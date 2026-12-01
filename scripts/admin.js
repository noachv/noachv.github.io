// Panel d'administration LOCAL : activer ou désactiver des projets, voir le résultat, publier.
// Usage : node scripts/admin.js   puis ouvrir http://127.0.0.1:5518/admin
//
// Ce serveur n'est jamais mis en ligne (il n'est pas dans public/).
// Sécurité :
// - il n'écoute que sur 127.0.0.1 (inaccessible depuis le réseau) ;
// - il refuse les requêtes dont l'en-tête Host n'est pas local (protection contre le « DNS rebinding ») ;
// - chaque action (POST) exige un jeton aléatoire, créé au démarrage et connu seulement de la page /admin :
//   un autre site ouvert dans le navigateur ne peut donc pas déclencher d'action (protection CSRF).
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const PROJETS = path.join(ROOT, "content", "projets.json");
const PAGE = path.join(__dirname, "admin.html");
const PORT = Number(process.argv[2]) || 5518;
const HOST = "127.0.0.1";
const TOKEN = crypto.randomBytes(24).toString("hex");
const ALLOWED_HOSTS = new Set([`${HOST}:${PORT}`, `localhost:${PORT}`]);

const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".pdf": "application/pdf"
};

const readProjets = () => JSON.parse(fs.readFileSync(PROJETS, "utf8"));

function run(cmd, args) {
  return new Promise(resolve => {
    execFile(cmd, args, { cwd: ROOT, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }, timeout: 120000 },
      (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout}${stderr}`.trim() }));
  });
}

const build = () => run(process.execPath, [path.join(ROOT, "scripts", "build.js")]);

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY"
  });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > 10000) { reject(new Error("requête trop volumineuse")); req.destroy(); }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(data || "{}")); } catch { reject(new Error("JSON invalide")); }
    });
  });
}

async function etat() {
  const git = await run("git", ["status", "--porcelain", "content/projets.json"]);
  return {
    projets: readProjets().map(p => ({
      slug: p.slug,
      titre: p.fr.titre,
      type: p.type,
      dates: `${p.dates.debut} → ${p.dates.fin}`,
      actif: p.actif !== false
    })),
    nonPublie: git.ok && git.out.length > 0
  };
}

async function basculer({ slug, actif }) {
  if (typeof slug !== "string" || typeof actif !== "boolean") throw new Error("paramètres invalides");
  const projets = readProjets();
  const p = projets.find(x => x.slug === slug);
  if (!p) throw new Error("projet inconnu");
  p.actif = actif;
  fs.writeFileSync(PROJETS, JSON.stringify(projets, null, 2) + "\n");
  const b = await build();
  return { ok: b.ok, log: b.out };
}

async function publier() {
  const diff = await run("git", ["status", "--porcelain", "content/projets.json"]);
  if (!diff.out) return { ok: true, log: "Rien à publier : aucun changement depuis la dernière mise en ligne." };
  const projets = readProjets();
  const off = projets.filter(p => p.actif === false).map(p => p.slug);
  const message = off.length ? `Projets : masque ${off.join(", ")}` : "Projets : tous les projets sont visibles";
  const steps = [
    await run("git", ["add", "content/projets.json"]),
    await run("git", ["commit", "-m", message]),
    await run("git", ["push", "origin", "main"])
  ];
  const ok = steps.every(s => s.ok);
  return {
    ok,
    log: steps.map(s => s.out).filter(Boolean).join("\n") +
      (ok ? "\n\nPublié. Le site en ligne sera à jour dans une à deux minutes." : "\n\nÉchec : vérifie le message ci-dessus.")
  };
}

function serveStatic(urlPath, res) {
  const file = path.join(PUBLIC, path.normalize(urlPath));
  if (!file.startsWith(PUBLIC)) return send(res, 403, "Interdit", "text/plain; charset=utf-8");
  let target = file;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, "index.html");
  if (!fs.existsSync(target)) target = path.join(PUBLIC, "404.html");
  const status = target.endsWith("404.html") && !urlPath.endsWith("404.html") ? 404 : 200;
  send(res, status, fs.readFileSync(target), TYPES[path.extname(target)] || "application/octet-stream");
}

http.createServer(async (req, res) => {
  if (!ALLOWED_HOSTS.has(req.headers.host)) return send(res, 403, { error: "hôte non autorisé" });
  let url;
  try { url = new URL(req.url, `http://${req.headers.host}`); } catch { return send(res, 400, { error: "adresse invalide" }); }
  const p = decodeURIComponent(url.pathname);

  try {
    if (req.method === "GET" && (p === "/admin" || p === "/admin/")) {
      const html = fs.readFileSync(PAGE, "utf8").replace("__TOKEN__", TOKEN);
      return send(res, 200, html, "text/html; charset=utf-8");
    }

    if (p.startsWith("/api/")) {
      if (req.headers["x-admin-token"] !== TOKEN) return send(res, 403, { error: "jeton invalide" });
      if (req.method === "GET" && p === "/api/etat") return send(res, 200, await etat());
      if (req.method === "POST" && p === "/api/projets") return send(res, 200, await basculer(await readBody(req)));
      if (req.method === "POST" && p === "/api/publier") return send(res, 200, await publier());
      return send(res, 404, { error: "route inconnue" });
    }

    if (req.method === "GET") return serveStatic(p, res);
    send(res, 405, { error: "méthode non autorisée" });
  } catch (err) {
    send(res, 400, { error: err.message });
  }
}).listen(PORT, HOST, async () => {
  await build();
  console.log(`Panel d'administration : http://${HOST}:${PORT}/admin`);
  console.log(`Aperçu du site         : http://${HOST}:${PORT}/`);
});
