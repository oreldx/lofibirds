import type { AmbienceId, AssetCredit, SpeciesId } from '../types'

const publicDomain = {
  author: 'Oona Räisänen (Mysid)',
  license: 'Domaine public',
  licenseUrl: 'https://commons.wikimedia.org/wiki/Template:PD-self',
} as const

export const gardenCredit: AssetCredit = {
  author: null,
  rightsHolder: 'Propriétaire du projet Lofibirds',
  source: 'Décor et calques fournis pour Lofibirds',
  sourceUrl: null,
  license: 'Utilisation autorisée dans Lofibirds — sans licence publique',
  licenseUrl: null,
  modifications: [
    'Animation du feuillage par transformations des calques originaux',
    'Pixelisation des frames avec une taille de pixel de 3, sans lissage, selon la méthode Canvas de Pixel Art Village',
    '16 frames par calque de feuillage, assemblées en spritesheets 4 × 4',
    'Remise sur la grille native de 558 × 314 pixels, palette commune de 48 couleurs et transparence tout ou rien',
    'Nuages découpés dans le calque d’origine et animés par une dérive d’un pixel à la fois',
    'Superposition sur un ciel fixe ; image fixe recomposée depuis la première pose et affichée pendant le chargement',
  ],
}

export const faviconCredit: AssetCredit = {
  author: null,
  source: 'Plume d’après le visuel fourni avec le projet',
  sourceUrl: null,
  license: 'Licence du visuel original non renseignée',
  licenseUrl: null,
  modifications: [
    'Plume redessinée en pixel art sur une grille de 32 × 32, avec contour sombre et barbes aux tons chauds',
    'Icônes générées à échelle entière, sans lissage',
    'Nom et couleurs du manifeste adaptés à Lofibirds',
  ],
}

export const spriteCredit: AssetCredit = {
  author: null,
  source: 'Sprites créés avec OpenAI imagegen',
  sourceUrl: null,
  license: 'Création pour Lofibirds — sans licence publique',
  licenseUrl: null,
  modifications: [],
}

export const speciesPhotoCredit: AssetCredit = {
  author: null,
  source: 'Photodoiso',
  sourceUrl: 'https://www.photodoiso.fr/',
  license: 'CC BY-NC-ND 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
  modifications: ['Fichiers renommés selon les espèces', 'Recadrage à l’affichage dans les cartes ; fichiers originaux inchangés'],
}

export const ambiencePhotoCredit: AssetCredit = {
  author: null,
  source: 'Pixabay',
  sourceUrl: 'https://pixabay.com/',
  license: 'Pixabay Content License',
  licenseUrl: 'https://pixabay.com/service/license-summary/',
  modifications: ['Fichiers renommés selon les ambiances', 'Recadrage à l’affichage dans les cartes ; fichiers originaux inchangés'],
}

export const robinSpritesheetCredit: AssetCredit = {
  author: null,
  source: 'Spritesheet du rouge-gorge fourni dans le dépôt Lofibirds',
  sourceUrl: null,
  license: 'Licence non renseignée',
  licenseUrl: null,
  modifications: [
    'Réduction à un demi-pixel du décor par pixel de sprite, à la taille relative réelle de l’espèce',
    'Couleurs ramenées à la palette commune du décor, élargie de 16 couleurs d’oiseaux ; transparence tout ou rien',
    'Affichage des 12 cases en CSS ; original conservé dans tools/bird-source',
  ],
}

export const generatedSpritesheetCredit: AssetCredit = {
  author: null,
  source: 'Sprite original et 11 poses créés avec OpenAI imagegen pour Lofibirds',
  sourceUrl: null,
  license: 'Création pour Lofibirds — sans licence publique',
  licenseUrl: null,
  modifications: [
    '11 poses générées à partir du sprite original',
    'Réduction au plus proche voisin et assemblage en grille 4 × 3',
    'Réduction à un demi-pixel du décor par pixel de sprite, aux tailles relatives réelles des espèces',
    'Couleurs ramenées à la palette commune du décor, élargie de 16 couleurs d’oiseaux ; transparence tout ou rien',
    'Reflets chauds du plumage du merle neutralisés',
    'Affichage des 12 cases en CSS ; originaux conservés dans tools/bird-source',
  ],
}

export const audioCredits = {
  'merle-noir': {
    ...publicDomain,
    source: 'Turdus merula 2 — Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Turdus_merula_2.ogg',
    modifications: ['Extrait, volume ajusté, conversion en mono MP3 et fondus'],
  },
  'mesange-charbonniere': {
    ...publicDomain,
    source: 'Parus major — Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Parus_major.ogg',
    modifications: ['Volume ajusté, conversion en mono MP3 et fondus'],
  },
  'moineau-domestique': {
    ...publicDomain,
    source: 'Passer domesticus — Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Passer_domesticus.ogg',
    modifications: ['Volume ajusté, conversion en mono MP3 et fondus'],
  },
  'pinson-des-arbres': {
    ...publicDomain,
    source: 'Fringilla coelebs short — Wikimedia Commons',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Fringilla_coelebs_short.ogg',
    modifications: ['Volume ajusté, conversion en mono MP3 et fondus'],
  },
} satisfies Partial<Record<SpeciesId, AssetCredit>>

const preparedBirdModifications = [
  'Silences de bord raccourcis ; vitesse et hauteur conservées',
  'Gain statique visant −23 dBFS RMS, avec crêtes plafonnées à −5 dBFS avant encodage',
  'Fondus de bord de 20 ms ; réencodage MP3 mono 44,1 kHz à 128 kbit/s',
]

export const additionalBirdAudioCredits = {
  'merle-noir-3486': {
    author: 'Le tiroir du fond',
    source: 'Merle noir #13 · 3486 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/merle-noir-13-s3486.html',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    modifications: [...preparedBirdModifications, 'Extrait de 0,20 à 4,50 s'],
  },
  'rouge-gorge-1670': {
    author: 'Joseph SARDIN',
    source: 'Rouge-gorge #4 · 1670 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/rouge-gorge-4-s1670.html',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    modifications: [...preparedBirdModifications, 'Extrait de 0,05 à 3,05 s'],
  },
  'rouge-gorge-1671': {
    author: 'Joseph SARDIN',
    source: 'Rouge-gorge #5 · 1671 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/rouge-gorge-5-s1671.html',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    modifications: [...preparedBirdModifications, 'Extrait de 0,02 à 2,15 s'],
  },
  'pinson-sonotheque': {
    author: null,
    source: 'pinson.mp3 fourni pour Lofibirds ; provenance LaSonothèque indiquée par le propriétaire du projet, fiche exacte non identifiée',
    sourceUrl: 'https://lasonotheque.org/',
    license: 'Licence non confirmée — fiche source à identifier',
    licenseUrl: null,
    modifications: [
      ...preparedBirdModifications,
      'Extrait de 3,85 à 7,50 s ; repos gérés par le planificateur',
    ],
  },
} satisfies Record<string, AssetCredit>

const ambienceCredit: AssetCredit = {
  author: 'o_ciz',
  source: 'Wind(leaves) · 475448 — Freesound',
  sourceUrl: 'https://freesound.org/people/o_ciz/sounds/475448/',
  license: 'CC0 1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  modifications: ['Extrait, volume ajusté et réencodage en MP3'],
}

const sonothequeCredit = {
  author: 'Joseph SARDIN',
  license: 'CC0 1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  modifications: ['Fichier MP3 original renommé ; raccord avec fondu croisé d’une seconde à la lecture'],
}

export const ambienceCredits = {
  'brise-feuillage': ambienceCredit,
  'pluie-douce': {
    ...sonothequeCredit,
    source: 'Pluie d’été sur terrasse · 1019 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/pluie-d-ete-sur-terrasse-s1019.html',
  },
  'ruisseau': {
    ...sonothequeCredit,
    source: 'Cours d’eau 5.2 · 3137 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/cours-d-eau-5-2-s3137.html',
  },
  'riviere': {
    ...sonothequeCredit,
    source: 'Petit ruisseau #4 · 1354 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/petit-ruisseau-4-s1354.html',
  },
  'vent-leger': {
    ...sonothequeCredit,
    source: 'Vent, herbes hautes · 0908 — LaSonothèque',
    sourceUrl: 'https://lasonotheque.org/vent-dans-les-herbes-hautes-s0908.html',
  },
} satisfies Record<AmbienceId, AssetCredit>
