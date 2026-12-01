# Portfolio de Noa Chevrel · BTS SIO SLAM

Site statique bilingue (français / anglais) généré par un petit script Node.js sans dépendance,
déployé sur GitHub Pages par GitHub Actions, avec une veille cybersécurité mise à jour chaque jour.

Adresse : https://noachv.github.io

## Organisation

| Dossier / fichier | Rôle | À modifier ? |
|---|---|---|
| `content/projets.json` | Projets FR + EN, et justification des compétences E5 (M2) | **Oui** |
| `content/textes.fr.json`, `content/textes.en.json` | Tous les textes du site (M1) | **Oui** |
| `content/syntheses.json` | Synthèses de veille rédigées à la main | **Oui** |
| `content/sources-veille.json` | Flux RSS de la veille automatique (M3) | Oui |
| `content/site.json` | Nom, contacts, documents, adresse du site | Rarement |
| `content/competences-e5.json` | Référentiel du bloc 1 (E5) | Non |
| `content/veille.json` | Articles collectés par le robot | **Jamais à la main** |
| `static/` | Fichiers copiés tels quels : `docs/` (PDF), images, icône | Oui |
| `src/templates.js` | Modèles HTML de toutes les pages | Code |
| `src/css/style.css`, `src/js/main.js` | Design et comportements | Code |
| `scripts/build.js` | Génère le site dans `public/` | Code |
| `scripts/veille.js` | Lit les flux RSS, dédoublonne, enregistre | Code |
| `scripts/check.js` | Vérifie liens, balises, images, sitemap | Code |
| `public/` | **Site généré**, jamais modifié ni commité | Non |

## Commandes

```
node scripts/build.js     # génère le site dans public/
node scripts/check.js     # vérifie le site généré
node scripts/serve.js     # sert public/ sur http://localhost:8080
node scripts/veille.js    # lance la veille à la main
node scripts/admin.js     # panel d'administration local (http://127.0.0.1:5518/admin)
```

## Panel d'administration (local)

`node scripts/admin.js`, puis ouvrir http://127.0.0.1:5518/admin.

- Un interrupteur par projet : **Visible** / **Masqué** (champ `"actif"` de `content/projets.json`).
  Le site local est régénéré aussitôt ; « Voir le site local » ouvre l'aperçu sur le même port.
- **Publier en ligne** : commit de `content/projets.json` puis `git push` ; GitHub Actions remet le site en ligne.
- Un projet masqué n'a plus de carte, plus de page ni de ligne dans le tableau E5 ; ses données sont conservées.
- Le panel n'est **jamais publié** (il n'est pas dans `public/`) et n'écoute que sur `127.0.0.1`.
  Chaque action exige un jeton aléatoire créé au démarrage, et les requêtes dont l'hôte n'est pas local
  sont refusées (protection contre le CSRF et le DNS rebinding).

## Ajouter un projet

1. Dans `content/projets.json`, copier un bloc de projet existant et le modifier :
   - `slug` : l'adresse de la page (minuscules, chiffres, tirets), par exemple `gestion-stock`
   - `type` : `formation`, `stage` ou `personnel`
   - `dates` : `"debut": "2026-09"`, `"fin": "2026-10"`
   - `equipe` : `"seul"` ou un nombre, par exemple `3`
   - `liens.code` : une adresse, `""` (pas de bouton) ou `"prive"` (bouton « non public »)
   - `image` : par exemple `/img/gestion-stock.png`, fichier placé dans `static/img/`
   - les textes `fr` et `en`
   - `competences` : codes du référentiel (`C1.1` à `C6.4`, voir `content/competences-e5.json`)
     avec un « pourquoi » en une ligne, qui correspond à quelque chose que tu peux montrer
2. `node scripts/build.js`, puis `node scripts/check.js`.

La carte, la page du projet (FR et EN), le tableau de synthèse et le sitemap se mettent à jour tout seuls.

## Ajouter une synthèse de veille

Dans `content/syntheses.json` :

```json
[
  {
    "date": "Déc. 2026",
    "categorie": { "fr": "Injection", "en": "Injection" },
    "titre": { "fr": "…", "en": "…" },
    "resume": { "fr": "…", "en": "…" },
    "source": "Nom du site",
    "url": "https://…"
  }
]
```

## Veille automatique

- Chaque jour à 6 h (UTC), GitHub Actions lance `scripts/veille.js`.
- Le script lit chaque flux de `content/sources-veille.json`, garde uniquement les liens http/https,
  retire le HTML, et ajoute les nouveaux articles (identifiant = empreinte du lien, donc pas de doublon).
- S'il y a du nouveau, `content/veille.json` est commité par le robot, puis le site est régénéré et mis en ligne.
- Une source en erreur est signalée sur la page Veille ; le détail est dans le journal de GitHub Actions.
- Lancement manuel : onglet **Actions** du dépôt → « Veille et mise en ligne » → **Run workflow**.

## Mise en ligne (première fois)

1. Sur GitHub, créer un dépôt **public** nommé exactement `noachv.github.io`.
2. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. En local :
   ```
   git remote add origin https://github.com/noachv/noachv.github.io.git
   git push -u origin main
   ```
4. Suivre le déploiement dans l'onglet **Actions**, puis vérifier https://noachv.github.io.

Ensuite, chaque `git push` sur `main` remet le site en ligne automatiquement.

## Sécurité

- Aucun secret : le robot utilise le jeton fourni par GitHub (`GITHUB_TOKEN`), avec les droits minimum par tâche.
- `.env` est ignoré par Git ; `.env.example` ne contient aucune vraie valeur.
- Tout texte affiché est échappé (`esc()` dans `src/templates.js`) ; les liens externes sont filtrés.
- Politique de sécurité du contenu (CSP) : le navigateur ne charge que les fichiers du site.
- Aucun cookie, aucune statistique, aucun formulaire.
- Avant de rendre public un nouveau contenu : vérifier qu'il n'y a ni mot de passe, ni adresse IP,
  ni nom de tiers, ni capture d'écran révélant des données (par exemple dans l'interface d'administration de l'association).
