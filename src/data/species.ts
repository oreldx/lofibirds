import type { SpeciesDefinition } from '../types'
import blackbirdSound from '../assets/audio/merle-noir.mp3'
import greatTitSound from '../assets/audio/mesange-charbonniere.mp3'
import sparrowSound from '../assets/audio/moineau-domestique.mp3'
import chaffinchSound from '../assets/audio/pinson-des-arbres.mp3'
import blackbird3486Sound from '../assets/audio/merle-noir-3486.mp3'
import robin1670Sound from '../assets/audio/rouge-gorge-1670.mp3'
import robin1671Sound from '../assets/audio/rouge-gorge-1671.mp3'
import chaffinchSonothequeSound from '../assets/audio/pinson-des-arbres-sonotheque.mp3'
import blackbirdPhoto from '../assets/images/merle-noir.jpg'
import robinPhoto from '../assets/images/rouge-gorge.jpg'
import greatTitPhoto from '../assets/images/mesange-charbonniere.jpg'
import sparrowPhoto from '../assets/images/moineau-domestique.jpg'
import chaffinchPhoto from '../assets/images/pinson-des-arbres.jpg'
import { birdSprites } from './bird-sprites'
import { additionalBirdAudioCredits, audioCredits, generatedSpritesheetCredit, robinSpritesheetCredit, speciesPhotoCredit } from './credits'

export const speciesCatalog = [
  {
    id: 'merle-noir', name: 'Merle noir',
    position: { x: 0.34, y: 0.74 },
    photo: { url: blackbirdPhoto, credit: speciesPhotoCredit },
    audio: [
      { url: blackbirdSound, credit: audioCredits['merle-noir'] },
      { url: blackbird3486Sound, credit: additionalBirdAudioCredits['merle-noir-3486'] },
    ],
    sprite: { url: birdSprites['merle-noir'].url, credit: generatedSpritesheetCredit },
  },
  {
    id: 'rouge-gorge', name: 'Rouge-gorge',
    position: { x: 0.15, y: 0.8 },
    photo: { url: robinPhoto, credit: speciesPhotoCredit },
    audio: [
      { url: robin1670Sound, credit: additionalBirdAudioCredits['rouge-gorge-1670'] },
      { url: robin1671Sound, credit: additionalBirdAudioCredits['rouge-gorge-1671'] },
    ],
    sprite: { url: birdSprites['rouge-gorge'].url, credit: robinSpritesheetCredit },
  },
  {
    id: 'mesange-charbonniere', name: 'Mésange charbonnière',
    position: { x: 0.26, y: 0.24 },
    photo: { url: greatTitPhoto, credit: speciesPhotoCredit },
    audio: [{ url: greatTitSound, credit: audioCredits['mesange-charbonniere'] }],
    sprite: { url: birdSprites['mesange-charbonniere'].url, credit: generatedSpritesheetCredit },
  },
  {
    id: 'moineau-domestique', name: 'Moineau domestique',
    position: { x: 0.77, y: 0.8 },
    photo: { url: sparrowPhoto, credit: speciesPhotoCredit },
    audio: [{ url: sparrowSound, credit: audioCredits['moineau-domestique'] }],
    sprite: { url: birdSprites['moineau-domestique'].url, credit: generatedSpritesheetCredit },
  },
  {
    id: 'pinson-des-arbres', name: 'Pinson des arbres',
    position: { x: 0.61, y: 0.75 },
    photo: { url: chaffinchPhoto, credit: speciesPhotoCredit },
    audio: [
      { url: chaffinchSound, credit: audioCredits['pinson-des-arbres'] },
      { url: chaffinchSonothequeSound, credit: additionalBirdAudioCredits['pinson-sonotheque'] },
    ],
    sprite: { url: birdSprites['pinson-des-arbres'].url, credit: generatedSpritesheetCredit },
  },
] as const satisfies readonly SpeciesDefinition[]
