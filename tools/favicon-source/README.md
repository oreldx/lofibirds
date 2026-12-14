# Source du favicon

Plume en pixel art, redessinée d’après le visuel fourni avec le projet. La
provenance et les droits sont centralisés dans `src/data/credits.ts`.

- `plume.txt` : dessin de la plume, une lettre par pixel, sans le contour.
  `d` barbes de gauche, à l’ombre ; `a` barbes de droite ; `b` lumière sur le
  bord des barbes ; `r` rachis ; `.` transparent.
- `../build-favicon.mjs` : couleurs, contour et reconstruction des icônes de
  `public/`.

## Reconstruction

```sh
node tools/build-favicon.mjs
```

Le script ajoute un contour d’un pixel autour de la plume, la centre sur une
grille de 32 × 32 et écrit chaque icône à échelle entière, sans lissage :

- `favicon.svg`, `favicon.ico` (32 et 64 px) et `favicon-96x96.png`, sur fond
  transparent : un seul dessin pour les thèmes clair et sombre ;
- `apple-touch-icon.png` et `web-app-manifest-*.png`, sur le fond lin de la
  page, avec la plume dans la zone sûre des icônes masquables.

`--out <dossier>` écrit les icônes ailleurs, pour relecture.
