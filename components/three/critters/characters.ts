// The cast. Each character picks a body type (species), an eye style, its outfit/props and its own dance.
// To add a new critter: add an entry here, then give a mural spot that character in lib/trail-data.ts.

import { DANCES, type Dance } from "./dances";

export type CharacterId = "classic" | "chef" | "barista" | "brewer" | "artist";

export type Species = "classic" | "rat" | "beaver" | "dog";
export type EyeStyle = "normal" | "dizzy" | "patch";

export type Character = {
  species: Species;
  eyes: EyeStyle;
  dance: Dance;
  markings?: "rottweiler"; // black-and-tan pattern: eyebrow dots, cheeks, chest spots, paws
  collar?: string; // collar colour (with a little silver tag)
  bigEyes?: boolean; // extra-big puppy eyes
};

export const CHARACTERS: Record<CharacterId, Character> = {
  // the original plush critter
  classic: { species: "classic", eyes: "normal", dance: DANCES.happyDance },
  // Panty Master (Pantastic Grill): a little chef rat with a frying pan and a tall chef's hat
  chef: { species: "rat", eyes: "normal", dance: DANCES.panFlipShuffle },
  // Mr Log (Logjam Coffee): a beaver who hasn't slept, espresso in hand, swirly dizzy eyes and eye bags
  barista: { species: "beaver", eyes: "dizzy", dance: DANCES.caffeineJitters },
  // Mrs Brewer (Bright Eye Brewing): a brewer in a flat cap and apron, mash paddle, and an eye patch
  brewer: { species: "classic", eyes: "patch", dance: DANCES.brewersJig },
  // Joetato (Kamloops Art Party): a cute Rottweiler pup with a blue collar, a paintbrush,
  // a little pottery kiln on its head and paint splotches on its fur
  artist: { species: "dog", eyes: "normal", dance: DANCES.splatterParty, markings: "rottweiler", collar: "#3E7DCB", bigEyes: true },
};
