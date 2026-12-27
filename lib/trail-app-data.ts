// Data for the main app (prototype). Ported from the original one-page app, with the 5 new critters.
//
// PILOT NOTE: the businesses are real North Shore businesses from the outreach list (names, addresses,
// categories), but NONE has joined yet: perks, events, bonus clues and critter pairings are EXAMPLES that need
// each business's written OK. Pantastic Grill and Bright Eye Brewing addresses are still to confirm.

import { placeOnRoute, type Pt } from "./north-shore-map";
import { SAMPLE_SPOTS } from "./trail-data";
import type { CharacterId } from "@/components/three/critters/characters";

export type Business = {
  id: string;
  name: string;
  cat: string;
  group: "food" | "shop" | "fun";
  color: string;
  critter: string | null; // the critter hosted here (finding it unlocks the perk)
  need?: number; // otherwise: find this many critters to unlock
  addr: string;
  phone?: string;
  about: string;
  perk: string;
  events: { d: string; t: string; title: string; note: string }[];
  bonus: { clue: string; code: string; reward: string };
  icon?: string; // shown on its 3D map sign
  map?: Pt; // where its sign stands on the 3D map
};

export type Critter = {
  id: string;
  name: string;
  species: string;
  character: CharacterId; // which 3D character + dance
  color: string; // 3D body colour
  bellyColor: string;
  bg: string; // sticker background
  art: string; // sticker art key (components/trail/stickerArt.ts)
  position: Pt; // spot on the 3D map
  code: string; // plaque code
  clue: string;
  hint2: string;
  story: string;
  fact: string;
  nearby: string;
  access: string;
  scans: number;
  host?: string;
  biz?: string | null;
  artist?: string;
  redeemed?: number;
};

export const BUSINESSES: Business[] = [
  {
    id: "pantastic", name: "Pantastic Grill", cat: "Breakfast & grill", group: "food", color: "#C8452F", critter: "s1",
    addr: "Tranquille Rd (address to confirm)", about: "Breakfast and grill favourites on the North Shore. Home of Panty Master, the trail's flipping chef.",
    perk: "Bonus stamp with any meal", icon: "🍳", map: placeOnRoute("Tranquille Road", 0.28, 2.2),
    events: [{ d: "2026-11-29", t: "09:00", title: "Pancake-flip morning", note: "Watch Panty Master's moves IRL" }],
    bonus: { clue: "Ask your server how many pancakes Panty Master can flip.", code: "FLIP", reward: "Bonus stamp" },
  },
  {
    id: "logjam", name: "Logjam Coffee", cat: "Coffee roastery", group: "food", color: "#7A4E2E", critter: "s2",
    addr: "437 Tranquille Rd", about: "Specialty coffee roastery on Tranquille Rd. Mr Log hasn't slept since it opened.",
    perk: "Free pastry with a latte", icon: "☕", map: placeOnRoute("Tranquille Road", 0.14, 2.2),
    events: [{ d: "2026-11-28", t: "10:00", title: "Coffee tasting morning", note: "Try a few local roasts" }],
    bonus: { clue: "Ask which roast is named after the river.", code: "ROAST", reward: "Bonus stamp" },
  },
  {
    id: "brighteye", name: "Bright Eye Brewing", cat: "Brewery (19+)", group: "food", color: "#C98A2E", critter: "s3",
    addr: "North Shore (address to confirm)", about: "Local craft brewery. Mrs Brewer keeps one eye on the brew kettle at all times.",
    perk: "Bonus stamp (19+)", icon: "🍺", map: placeOnRoute("Tranquille Road", 0.5, 2.2),
    events: [],
    bonus: { clue: "Ask the brewer what Mrs Brewer stirs her brew with.", code: "HOPS", reward: "Bonus stamp" },
  },
  {
    id: "kap", name: "Kamloops Art Party", cat: "Art studio", group: "fun", color: "#8E5BC2", critter: "s4",
    addr: "8-177 Tranquille Rd", phone: "(250) 299-4342",
    about: "North Shore art studio with drop-ins, workshops and private events: acrylics, watercolour, ceramics, paint and resin pours and more. Home of the colourful mural funded by the North Shore BIA.",
    perk: "$5 off a drop-in art session", icon: "🎨", map: placeOnRoute("Tranquille Road", 0.58, -2.2),
    events: [
      { d: "2026-11-21", t: "13:00", title: "Family drop-in art afternoon", note: "Paint your own critter" },
      { d: "2026-12-06", t: "13:00", title: "Critter mural workshop", note: "Learn how the trail murals are made" },
    ],
    bonus: { clue: "Ask the studio team which critter they painted first.", code: "PAINT", reward: "Bonus stamp" },
  },
  {
    id: "fivebean", name: "5Bean Brewbar & Cafe", cat: "Coffee shop", group: "food", color: "#3E3A36", critter: null, need: 2,
    addr: "289 Tranquille Rd", about: "Coffee and baked goods on Tranquille Rd.", perk: "10% off your next drink", icon: "🥤", map: placeOnRoute("Tranquille Road", 0.36, -2.2),
    events: [], bonus: { clue: "Ask the barista for today's trail code.", code: "BEAN", reward: "Bonus stamp" },
  },
  {
    id: "harvestmoon", name: "Harvest Moon Bakery", cat: "Bakery", group: "food", color: "#B5874E", critter: null, need: 2,
    addr: "107 Yew St", about: "Bakery just off Tranquille on Yew St.", perk: "Free cookie with any purchase", icon: "🥐", map: placeOnRoute("Tranquille Road", 0.22, -2.2),
    events: [], bonus: { clue: "Find the trail sticker near the bread display.", code: "BUNS", reward: "Bonus stamp" },
  },
  {
    id: "cuttingboard", name: "Cutting Board Bistro & Bakery", cat: "Breakfast & bakery", group: "food", color: "#6B5B4B", critter: null, need: 3,
    addr: "750 Fortune Dr, Unit 21", about: "Breakfast, baking and coffee on Fortune Dr.", perk: "Free coffee with any breakfast", icon: "🥞", map: placeOnRoute("Fortune Drive", 0.3, 2.2),
    events: [], bonus: { clue: "Ask your server for the trail code.", code: "TOAST", reward: "Bonus stamp" },
  },
  {
    id: "hausofmisfit", name: "Haus of Misfit", cat: "Gift shop", group: "shop", color: "#2F3B4C", critter: null, need: 2,
    addr: "275 Tranquille Rd", phone: "(250) 554-0078", about: "Gift shop with local art and handmade goods.", perk: "10% off local art",
    events: [{ d: "2026-12-12", t: "12:00", title: "Holiday makers' afternoon", note: "Meet local makers" }],
    bonus: { clue: "Count the critters in the window display.", code: "SHINY", reward: "Bonus stamp" },
  },
  {
    id: "loboy", name: "Lo-Boy Market", cat: "Discount store", group: "shop", color: "#B4483F", critter: null, need: 3,
    addr: "459 Tranquille Rd", about: "Discount store on Tranquille Rd.", perk: "$5 off $25 or more",
    events: [], bonus: { clue: "Ask at the till for the trail code.", code: "DEALS", reward: "Bonus stamp" },
  },
  {
    id: "northills", name: "Northills Shopping Centre", cat: "Shopping centre", group: "shop", color: "#2C7DA0", critter: null, need: 3,
    addr: "700 Tranquille Rd", phone: "(250) 376-1259", about: "North Shore shopping centre on Tranquille Rd.", perk: "Bonus giveaway entry",
    events: [{ d: "2026-12-13", t: "11:00", title: "Holiday family day", note: "Trail booth and colouring station" }],
    bonus: { clue: "Find the trail poster near the main entrance.", code: "MALL", reward: "Bonus stamp" },
  },
  {
    id: "redbeard", name: "Red Beard Cafe", cat: "Cafe", group: "food", color: "#A33B2A", critter: null, need: 2,
    addr: "449 Tranquille Rd", about: "Cafe on Tranquille Rd.", perk: "10% off brunch",
    events: [], bonus: { clue: "Ask your server for the trail code.", code: "BEARD", reward: "Bonus stamp" },
  },
];

export const BIZ_NOTE = "Real North Shore businesses shown for the pilot. They haven't joined yet: perks, events, bonus clues and critter pairings are examples.";

const spot = (id: string) => SAMPLE_SPOTS.find((s) => s.id === id)!;

export const BASE_CRITTERS: Critter[] = ([
  {
    id: "s1", name: "Panty Master", species: "Chef rat", character: "chef", color: spot("s1").color, bellyColor: spot("s1").bellyColor, bg: "#F4C9B8", art: "chef",
    position: spot("s1").position, code: "FLP1",
    clue: "Follow the smell of pancakes along Tranquille. Panty Master never leaves the grill.",
    hint2: "Look by the front window where you can see the kitchen.",
    story: "Panty Master learned to cook from a cookbook he found in a bin. He has never dropped a pancake. (He has dropped several chefs' hats.)",
    fact: "Rats are clean, clever animals and can learn tricks, just like dogs.",
    nearby: "Walk two doors down for coffee at Logjam.", access: "Step-free sidewalk · plaque at 1.1 m · business hours", scans: 412,
  },
  {
    id: "s2", name: "Mr Log", species: "Sleepy beaver barista", character: "barista", color: spot("s2").color, bellyColor: spot("s2").bellyColor, bg: "#E8C9A0", art: "beaver",
    position: spot("s2").position, code: "LOG2",
    clue: "Where the espresso never stops. Follow the coffee smell to the roastery.",
    hint2: "Mr Log is by the door, holding his cup. He's too tired to move.",
    story: "Mr Log was building a dam on the Thompson until he discovered espresso. He hasn't slept since and the dam is now a very nice coffee table.",
    fact: "Beavers' front teeth never stop growing. They're orange because of iron in the enamel.",
    nearby: "Panty Master is flipping pancakes just up the street.", access: "Step-free · bench nearby · business hours", scans: 388,
  },
  {
    id: "s3", name: "Mrs Brewer", species: "Brewmaster critter", character: "brewer", color: spot("s3").color, bellyColor: spot("s3").bellyColor, bg: "#F6D9A0", art: "brewer",
    position: spot("s3").position, code: "BRW3",
    clue: "Keep one eye open for the brewery. Mrs Brewer always does.",
    hint2: "Look up by the brewery sign, near the patio.",
    story: "Mrs Brewer lost an eye-patch bet in 1998 and has worn one ever since. Nobody remembers what the bet was. She says that's the point.",
    fact: "Kamloops has a growing craft brewing scene, with breweries on both sides of the river.",
    nearby: "Head toward the river for a view of the Overlanders Bridge.", access: "Step-free · patio access · business hours", scans: 351,
  },
  {
    id: "s4", name: "Joetato", species: "Rottweiler pup artist", character: "artist", color: spot("s4").color, bellyColor: spot("s4").bellyColor, bg: "#D8C3F0", art: "rottie",
    position: spot("s4").position, code: "JOE4",
    clue: "Follow the paw prints in paint. Joetato never cleans his brushes.",
    hint2: "He's on the wall beside the studio's big colourful mural.",
    story: "Joetato wandered into an art class as a puppy and has been covered in paint and pottery clay ever since. He wears his kiln like a hat for good luck.",
    fact: "Rottweilers were once used to herd cattle and pull carts. They're big softies with their families.",
    nearby: "The studio runs family drop-in art afternoons.", access: "Step-free · plaque at 1.0 m · daylight hours", scans: 297,
  },
  {
    id: "s5", name: "Pip", species: "Trail critter", character: "classic", color: spot("s5").color, bellyColor: spot("s5").bellyColor, bg: "#FBD7A8", art: "pip",
    position: spot("s5").position, code: "PIP5",
    clue: "Pip waits near the river path off Royal Avenue, waving at everyone who passes.",
    hint2: "Look along the railing on the river side.",
    story: "Pip was the first critter on the trail and still greets every explorer like an old friend.",
    fact: "The North Thompson and South Thompson rivers meet right here in Kamloops.",
    nearby: "Follow the river path west toward McArthur Island Park.", access: "Paved path · slight slope · daylight hours", scans: 334,
  },
] as Critter[]).map((c) => {
  const b = BUSINESSES.find((x) => x.critter === c.id);
  return { ...c, host: b ? b.name : "McArthur Island Park (City of Kamloops, proposed)", biz: b ? b.id : null, artist: "Local artist (to be selected)", redeemed: Math.round(c.scans * 0.31) };
});

// spots on the map for critters added from the Impact tab
export const EXTRA_SPOTS: Pt[] = [
  placeOnRoute("Fortune Drive", 0.55, -1.6),
  placeOnRoute("Tranquille Road", 0.7, 1.6),
  placeOnRoute("Royal Avenue", 0.25, 1.6),
  placeOnRoute("Tranquille Road", 0.4, 1.6),
  placeOnRoute("Fortune Drive", 0.15, -1.6),
];
