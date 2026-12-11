# Sources des oiseaux

Planches d’origine des cinq oiseaux, 12 poses en grille 4 × 3. La provenance et
les droits sont centralisés dans `src/data/credits.ts`. Les règles chiffrées
que doivent respecter les exports sont dans la
[direction artistique](../../.ai/direction-artistique.md).

- `*-spritesheet.png` : planches d’origine, en haute définition et à
  transparence adoucie. Les cases du merle, de la mésange et du moineau ne
  font pas un nombre entier de pixels (250 × 166,67).
- `palette.hex` : couleurs propres aux oiseaux, ajoutées à
  `tools/garden-source/palette.hex` pour former la palette de la scène.
- `../build-bird-assets.mjs` : reconstruction de `src/assets/images/birds/` et
  de `src/data/bird-sprites.ts`.

## Reconstruction

```sh
node tools/build-bird-assets.mjs
npm run assets:check
```

Le script ne dépend d’aucune bibliothèque d’image. Pour chaque oiseau, il :

1. mesure l’oiseau dans la première pose et fixe l’échelle d’après sa longueur
   cible, en pixels du décor ;
2. recadre toutes les poses sur le même rectangle, pour que l’oiseau ne
   bouge pas d’une pose à l’autre ;
3. échantillonne chaque pixel de sprite : opaque si l’oiseau en couvre une
   part suffisante, avec la couleur moyenne des pixels couverts, ou celle de
   leur partie presque noire pour garder l’œil, le bec et le contour ;
4. retire les pixels isolés et, pour le merle, la teinte des reflets chauds ;
5. ramène chaque pixel à la palette de la scène et écrit une planche indexée
   à cases entières, ainsi que la taille, les pattes et le retournement de
   chaque oiseau, et la couleur de leur ombre, prise dans la palette du décor.

Les longueurs, retournements et réglages sont définis en tête du script.
`palette.hex` est réutilisée telle quelle. `--new-palette` recalcule les
couleurs d’oiseaux : quelques couleurs par espèce pour les pixels que la
palette rend mal, fusionnées deux à deux au-delà de 16. Cela change toutes les
planches ; les revoir sur une planche de validation avant de valider.
`--out <dossier>` écrit les planches ailleurs, pour les comparer.

## Limites connues

- Le cercle jaune de l’œil du merle et l’œil de la mésange, dans sa tête
  noire, disparaissent à cette taille.
- Le rouge-gorge garde un petit trait de 2 pixels sous les pattes dans la
  pose 5.
