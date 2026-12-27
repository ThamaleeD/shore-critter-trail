// SAMPLE DATA for building the app. Real spots and shops come from the database later.
// The four partner businesses below are DRAFTS: their names, critters and perks need each business's
// written OK before anything goes public, and their map spots are approximate (real addresses still to add).

import { placeOnRoute, type Pt } from "./north-shore-map";
import type { CharacterId } from "@/components/three/critters/characters";

export type MuralSpot = {
  id: string;
  critterName: string;
  character: CharacterId; // which 3D character + dance (components/three/critters/characters.ts)
  business?: string; // the partner business this mural belongs to
  hint: string;
  color: string; // critter body colour
  bellyColor: string;
  position: Pt; // [x, z] on the map
  collected: boolean;
};

export type Shop = {
  id: string;
  type: string; // what kind of shop, e.g. "Café"
  icon: string;
  perk: string;
  awning: string; // awning colour
  position: Pt;
};

export const SAMPLE_SPOTS: MuralSpot[] = [
  { id: "s1", critterName: "Panty Master", character: "chef", business: "Pantastic Grill", hint: "Follow the smell of pancakes", color: "#9C939A", bellyColor: "#EDE6E8", position: placeOnRoute("Tranquille Road", 0.28, -1.6), collected: false },
  { id: "s2", critterName: "Mr Log", character: "barista", business: "Logjam Coffee", hint: "Where the espresso never stops", color: "#8B5A3C", bellyColor: "#D9B48F", position: placeOnRoute("Tranquille Road", 0.14, -1.6), collected: false },
  { id: "s3", critterName: "Mrs Brewer", character: "brewer", business: "Bright Eye Brewing", hint: "Keep one eye open for the brewery", color: "#D98E3A", bellyColor: "#F7E1B5", position: placeOnRoute("Tranquille Road", 0.5, -1.6), collected: false },
  { id: "s4", critterName: "Joetato", character: "artist", business: "Kamloops Art Party", hint: "Follow the paw prints in paint", color: "#2B2422", bellyColor: "#C98340", position: placeOnRoute("Tranquille Road", 0.58, 1.6), collected: false },
  // 5th critter: still to be decided (placeholder)
  { id: "s5", critterName: "Pip", character: "classic", hint: "Near the river path", color: "#F28C38", bellyColor: "#FBD7A8", position: placeOnRoute("Royal Avenue", 0.5), collected: true },
];

export const SAMPLE_SHOPS: Shop[] = [
  { id: "b1", type: "Logjam Coffee", icon: "☕", perk: "10% off a drink with your passport", awning: "#6B4A33", position: placeOnRoute("Tranquille Road", 0.14, 2.2) },
  { id: "b3", type: "Pantastic Grill", icon: "🍳", perk: "bonus stamp with any meal", awning: "#D9534F", position: placeOnRoute("Tranquille Road", 0.28, 2.2) },
  { id: "b5", type: "Bright Eye Brewing", icon: "🍺", perk: "bonus stamp (19+)", awning: "#C98A2E", position: placeOnRoute("Tranquille Road", 0.5, 2.2) },
  { id: "b6", type: "Kamloops Art Party", icon: "🎨", perk: "colouring page for kids", awning: "#B05FA8", position: placeOnRoute("Tranquille Road", 0.58, -2.2) },
  { id: "b2", type: "Bakery", icon: "🥐", perk: "Free cookie with any purchase", awning: "#F0AD4E", position: placeOnRoute("Tranquille Road", 0.22, -2.2) },
  { id: "b7", type: "Ice cream", icon: "🍦", perk: "Extra sprinkles", awning: "#E87DA8", position: placeOnRoute("Fortune Drive", 0.3, 2.2) },
];

// Where "you" start (later this comes from the phone's GPS).
export const SAMPLE_PLAYER_POSITION: Pt = placeOnRoute("Tranquille Road", 0.3);
