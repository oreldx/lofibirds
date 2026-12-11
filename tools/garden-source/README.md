# Sources du jardin d’origine

Décor et calques fournis pour Lofibirds, pixelisés à la main selon la méthode
Canvas de Pixel Art Village. La provenance et les droits sont centralisés dans
`src/data/credits.ts` (`gardenCredit`). Les règles chiffrées que doivent
respecter les exports sont dans la [direction artistique](../../.ai/direction-artistique.md).

- `garden.png` : décor complet de 1672 × 941 pixels. Il sert de référence pour
  retrouver la grille native : ses pixels réels font 3 × 3 pixels source, sauf
  deux colonnes et une ligne de 2 pixels.
- `01-ciel.png` : ciel fixe, en dégradé continu sans grille.
- `02-nuages-spritesheet.png`, `03-arriere-plan-spritesheet.png`,
  `04-premier-plan-spritesheet.png` : 16 poses de 1672 × 941 pixels en grille 4 × 4.
  Seule la première pose des nuages est gardée ; les deux calques de feuillage
  gardent leurs 16 poses.
- `palette.hex` : palette commune, une couleur `RRGGBB` par ligne.
- `../build-garden-assets.mjs` : reconstruction des exports dans
  `src/assets/images/garden/` et de `src/data/garden-layout.ts`.

## Reconstruction

```sh
node tools/build-garden-assets.mjs
npm run assets:check
```

Le script ne dépend d’aucune bibliothèque d’image. Il :

1. retrouve la grille native à partir des frontières de couleur de `garden.png` ;
2. réduit chaque case à sa couleur la plus fréquente (la moyenne pour le ciel) ;
   une case devient transparente quand la majorité de ses pixels l’est ;
3. ramène chaque pixel à la couleur la plus proche de `palette.hex` ;
4. recompose l’image fixe à partir du ciel et de la première pose de chaque calque ;
5. assemble les 16 poses de l’arrière-plan et du premier plan en atlas 4 × 4 ;
6. découpe chaque nuage de la première pose, en complétant par symétrie celui
   que coupe le bord droit ;
7. écrit des PNG indexés, ainsi que le module des positions et vitesses des
   nuages et des couleurs de la pluie, choisies dans la palette.

L’écart de regroupement et les vitesses des nuages sont définis en tête du
script, en pixels du décor.

`palette.hex` est réutilisée telle quelle. `--new-palette` la recalcule à partir
du ciel et des calques ; cela change les couleurs de toutes les images qui
l’utilisent, à vérifier visuellement avant de valider.

## Limites connues

- L’image fixe d’origine était plus contrastée que les calques ; l’image fixe
  recomposée reprend les couleurs des calques.
- Les 16 poses du feuillage ne comptent que 9 poses distinctes, et tout le
  feuillage d’un calque bouge en même temps.
