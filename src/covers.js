// Couvertures des cartes de veille, dessinées en SVG dans la palette du site.
// Les sources (CERT-FR, OWASP…) ne fournissent pas d'image : chaque carte reçoit donc
// une couverture générée à partir du type de publication, de son code et de son identifiant.
"use strict";
const crypto = require("crypto");

// Pictogrammes au trait (24 × 24), dans l'esprit de lucide.
const ICONS = {
  alerte: ["M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z", "M12 9v4", "M12 17h.01"],
  actu: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M16 13H8", "M16 17H8", "M10 9H8"],
  cadenas: ["M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z", "M7 11V7a5 5 0 0 1 10 0v4"],
  bouclier: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z", "M9 12l2 2 4-4"],
  liste: ["M8 6h13", "M8 12h13", "M8 18h13", "M3 6h.01", "M3 12h.01", "M3 18h.01"]
};

const THEMES = {
  or: { bg: "#231f16", ink: "#D4AF37" },
  vert: { bg: "#14211b", ink: "#3fae73" },
  creme: { bg: "#201e1b", ink: "#F7F3E3" }
};

const MONO = "ui-monospace, 'Cascadia Mono', Consolas, monospace";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function cover({ code, label, icone, theme, seed }) {
  const th = THEMES[theme] || THEMES.creme;
  const hash = crypto.createHash("sha256").update(String(seed)).digest();

  // Tampon de points : 12 colonnes × 6 lignes, différent pour chaque article.
  let dots = "";
  for (let i = 0; i < 72; i++) {
    const b = hash[i % 32] ^ ((i * 37) & 255);
    if (b % 3 === 0) continue;
    const x = 400 + (i % 12) * 18;
    const y = 40 + Math.floor(i / 12) * 18;
    dots += `<rect x="${x}" y="${y}" width="10" height="10" rx="2" fill="${th.ink}" opacity="${(0.12 + (b % 5) * 0.12).toFixed(2)}"/>`;
  }

  const icon = (ICONS[icone] || ICONS.actu).map(d => `<path d="${d}"/>`).join("");

  return `<svg class="vcard__svg" viewBox="0 0 640 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
<rect width="640" height="240" fill="${th.bg}"/>
<rect x="16.5" y="16.5" width="607" height="207" rx="8" fill="none" stroke="${th.ink}" stroke-opacity=".14"/>
<g transform="translate(40 40) scale(1.75)" fill="none" stroke="${th.ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
${dots}
<text x="40" y="172" font-family="${MONO}" font-size="44" fill="${th.ink}">${esc(code)}</text>
<text x="40" y="204" font-family="${MONO}" font-size="15" fill="#aaa398">${esc(label)}</text>
</svg>`;
}

// Couverture d'une publication de la veille (CERT-FR : ALE = alerte, ACT = actualité…).
function articleCover(a) {
  const m = /CERTFR-\d{4}-([A-Z]{3})-(\d+)/.exec(a.lien || "");
  const type = m ? m[1] : "";
  const alerte = type === "ALE";
  return cover({
    code: m ? `${m[1]}-${m[2]}` : String(a.source || "").split(" ")[0].toUpperCase(),
    label: a.source,
    icone: alerte ? "alerte" : "actu",
    theme: alerte ? "or" : "vert",
    seed: a.id
  });
}

// Couverture d'une synthèse rédigée (champ « visuel » dans content/syntheses.json).
function syntheseCover(s) {
  const v = s.visuel || {};
  return cover({ code: v.code || s.source, label: s.source, icone: v.icone, theme: v.theme, seed: s.url });
}

// Couverture d'un projet sans capture (champ « visuel » dans content/projets.json).
function projetCover(p, label) {
  const v = p.visuel || {};
  return cover({ code: v.code || p.technos[0], label, icone: v.icone, theme: v.theme, seed: p.slug });
}

module.exports = { articleCover, syntheseCover, projetCover };
