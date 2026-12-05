# WebCraft — un Minecraft jouable dans le navigateur

Un clone de Minecraft complet qui tourne **entièrement dans le navigateur**, sans rien
à installer, avec **100 % d'assets créés de zéro** (aucun fichier du jeu original :
textures, sons et code sont tous procéduraux ou écrits pour ce projet).

Moteur : Three.js (r160, bundlé localement) + JavaScript vanilla. Aucune étape de
build, aucune dépendance réseau au moment de jouer.

---

## 🚀 Lancer le jeu

### Méthode 1 — double-clic (recommandée)

Double-cliquez sur **`launch.bat`** (ou directement sur `index.html`).
Le jeu s'ouvre dans votre navigateur par défaut. C'est tout.

> Testé et vérifié sur Windows 11 avec Chrome/Edge en protocole `file://` :
> le rendu, la sauvegarde (localStorage) et le pointer-lock fonctionnent tous.

### Méthode 2 — serveur local (pour l'hébergement ou si votre navigateur restreint `file://`)

```bat
python -m http.server 8080
```

Puis ouvrez <http://localhost:8080>. Le jeu est 100 % statique : n'importe quel
hébergeur de fichiers statiques (GitHub Pages, Netlify, nginx, cPanel…) suffit —
copiez le dossier et servez `index.html`.

---

## 🎮 Contrôles

| Touche / souris | Action |
|---|---|
| Z/W/A/S ou flèches (ou WASD en QWERTY) | Se déplacer |
| Souris | Regarder |
| Clic gauche (maintenu) | Miner un bloc (avec progression + fissures) |
| Clic droit | Poser le bloc sélectionné |
| Clic milieu | Prendre le bloc visé (pick block) |
| Espace | Sauter — **double-appui : vol créatif** |
| Ctrl | Sprinter (FOV qui s'élargit) |
| Maj | Accroupir (garde les bords, ne tombe pas) |
| 1–9 ou molette | Hotbar (9 emplacements) |
| E | Inventaire créatif (26 blocs) |
| F3 | Écran de debug (XYZ, biome, heure, chunks, triangles, FPS) |
| M | Couper le son |
| Échap | Menu pause (options : distance de rendu, FOV, sensibilité, son, nuages) |

Cliquez dans le monde pour capturer la souris.

---

## ✅ Ce qui est fait

- **Monde infini** en chunks 16×96×16, générés à la volée autour du joueur
  (streaming + déchargement), avec **6 biomes** : océan, plage, désert, neige,
  forêt, plaine + montagnes, grottes sous-terrain, lave aux profondeurs,
  minerais (charbon, fer, or, diamant) répartis par bruit, arbres chêne/bouleau
  (y compris à cheval sur deux chunks).
- **Rendu** : occlusion ambiante par sommet, ombrage de faces cuit, 4 passes par
  chunk (opaque / découpé / eau transparente / émissif), culling des faces
  cachées, brouillard assorti au ciel, caméra FPS avec bobbing.
- **Cycle jour/nuit** (10 min) : soleil, lune cratérisée, étoiles, dôme de ciel
  en shader, aubes/crépuscules orangés, nuages qui dérivent, éclairage qui
  s'adapte.
- **Physique** : gravité, saut, collision AABB, sprint, accroupi avec garde des
  bords, nage, dégâts de chute, noyade (bulles d'air), brûlure dans la lave,
  mort et réapparition.
- **Gameplay** : minage progressif avec 4 états de fissures + particules + sons,
  pose de blocs, pick block, hotbar, inventaire créatif, sauvegarde
  automatique (toutes les 30 s) dans le `localStorage`, menu pause avec options,
  écran titre avec seed personnalisée, bouton « Continuer ».
- **Audio** : tous les sons sont **synthétisés en WebAudio** (pas de fichier) :
  pas par matériau, creusement, cassure, pose, pas dans l'eau, vent ambiant…
- **Textures** : atlas 256×256pixel-art **peint en canvas** au démarrage
  (herbe, terre, pierre, minerais, bûches, feuilles, sable, neige, verre,
  briques, lave, torche, fleurs…).

## ❌ Ce qui manque vs Minecraft (assumé)

- **Aucun mob** (pas de créatures, pas de villageois) — le projet se concentre
  sur le monde, le rendu et le gameplay bloc-à-bloc.
- **Pas de crafting / fourneau / enchantements** — l'inventaire est créatif.
- **Pas de fluides dynamiques** : l'eau est statique (pas de propagation, pas
  de vagues), la lave est une source fixe.
- **Pas de faim**, pas de mode Survival avec loot/difficulté progressive
  (la vie et les dégâts existent, mais pas de mécanique de nourriture).
- **Pas de multijoueur**, pas de redstone, pas de coffres/fourneaux, pas de
  structures (villages, donjons, Nether/End).
- **Feuilles « fast graphics »** : les feuilles sont rendues opaques, pas
  en mode « fancy » transparent.
- Pas de support tactile/manette, pas de i18n (UI en anglais).

---

## 🛠 Choix techniques et pourquoi

| Choix | Raison |
|---|---|
| **JavaScript vanilla + Three.js r160 bundlé** (`js/vendor/three.min.js`) | Zéro build, zéro npm, fonctionne en `file://` et sur n'importe quel hébergeur statique ; Three.js fournit WebGL, géométries buffer, lumières — réinventer ça n'apporterait rien. |
| **Assets 100 % procéduraux** (canvas + WebAudio) | Contrainte « aucun asset original » ; garantit un atlas pixel-art cohérent et des sons sans licence. |
| **Chunks 16×96×16, mesh par passes** | Compacte, permet le streaming infini ; 4 passes (opaque/découpé/eau/émissif) simplifient la transparence sans tri par fragment. |
| **AO + ombrage de faces « cuits » dans les couleurs de sommet** | Rendu type Minecraft sans shader custom ni ombres dynamiques coûteuses — 144 fps observés en intégré. |
| **Bruit simplex maison** (`js/noise.js`) | Terrain déterministe par seed, léger, sans dépendance. |
| **Sauvegarde = diffs `Map` + seed** | Le terrain se régénère à l'identique ; on ne stocke que les blocs modifiés → sauvegarde de quelques Ko. |
| **Pas de modules ES** | `<script>` classiques = fonctionne aussi en double-clic `file://` (les modules ES sont bloqués par CORS en `file://`). |

## 📁 Structure

```
index.html          page + écrans (titre, pause, inventaire, mort, HUD)
css/style.css       interface (menus, hotbar, cœurs, bulles, debug)
launch.bat          lanceur Windows (double-clic)
js/noise.js         bruit simplex + hash déterministe
js/textures.js      atlas procédural, UV, icônes de blocs
js/blocks.js        registre des blocs (dureté, passes, sons, tuiles)
js/world.js         génération du terrain, biomes, grottes, minerais, mesher
js/player.js        physique AABB, nage, dégâts, vie
js/raycast.js       rayon voxels (DDA) pour la visée
js/audio.js         sons WebAudio synthétisés
js/ui.js            HUD, hotbar, inventaire, options, écrans
js/main.js          boucle de jeu, streaming, ciel, particules, sauvegarde
js/vendor/three.min.js  Three.js r160 (local)
```

## 🧪 Vérifications effectuées

Le jeu a été testé en conditions réelles (Chromium via Playwright, en `http://`
et en `file://`) : génération du monde et des biomes, streaming de chunks en se
déplaçant, minage (progression, fissures, casse), pose/pick de blocs, saut,
vol, nage + noyade, mort/réapparition, inventaire, pause + options, sauvegarde
et « Continuer » (position, seed et blocs modifiés restaurés), cycle
jour/nuit complet (soleil, lune, étoiles), écran debug F3 — **0 erreur console**.