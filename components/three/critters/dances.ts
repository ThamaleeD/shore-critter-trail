// Every critter's dance, move by move.
//
// A dance is just a function: give it a time (seconds into the dance) and it says where every body part
// should be at that moment (a "Pose"). The critter asks ~60 times a second, so the poses blend into motion.
// Each dance loops when it reaches its length.

export type Pose = {
  x: number; // slide left/right
  y: number; // hop height
  squash: number; // 1 = normal, <1 squashed down, >1 stretched up
  turn: number; // spin around (radians; Math.PI * 2 = one full turn)
  tilt: number; // lean sideways
  lean: number; // lean forward (+) or back (-)
  leftArm: number; // how far each arm swings OUT from hanging down
  rightArm: number;
  leftFwd: number; // how far each arm swings FORWARD (e.g. a hand up to the mouth)
  rightFwd: number;
  ears: number; // ears perk up
  tailSpeed: number;
  prop: number; // extra "prop" timing: the pancake's height, a paint splash, etc. (0 = nothing happening)
  propSpin: number;
  mud: number; // 0→1 while mud flies off during the dog shake
  stir: number; // paddle stirring angle
  eyeSpin: number; // how fast dizzy eyes spin
  wink: number; // 1 = winking
};

export const ARM_REST = -0.55; // tucked against the belly
export const ARM_UP = 2.7; // hands over the head
const ARMS_OUT = Math.PI / 2;

function base(): Pose {
  return {
    x: 0, y: 0, squash: 1, turn: 0, tilt: 0, lean: 0,
    leftArm: ARM_REST, rightArm: ARM_REST, leftFwd: 0, rightFwd: 0,
    ears: 0, tailSpeed: 4, prop: 0, propSpin: 0, mud: 0, stir: 0, eyeSpin: 1, wink: 0,
  };
}

const ease = (p: number) => p * p * (3 - 2 * p); // smooth start and stop
// how far through a move we are: 0 → 1 between start and end, or -1 if we're not in it
const at = (d: number, start: number, end: number) => (d >= start && d < end ? (d - start) / (end - start) : -1);
// the "ta-da" bounce at the end of a dance
const settle = (p: number) => Math.exp(-6 * p) * Math.cos(14 * p);

// moves = [start, end, what to call it]: shown in a bubble so you can tell what the critter is doing
// bpm = beats per minute: the feet tap, the body grooves and the head bobs to this beat
export type Dance = { name: string; length: number; bpm: number; moves: [number, number, string][]; pose: (d: number) => Pose };

// Before every dance: a cute "hello!" wave at you (left paw, since the right one holds the prop)
export const HELLO_SECONDS = 1.4;
export function helloPose(s: number): Pose {
  const P = base();
  const up = Math.min(1, s * 5);
  P.leftArm = ARM_REST + up * (ARM_UP - 0.4 - ARM_REST) + Math.sin(s * 16) * 0.35 * up;
  P.leftFwd = 0.35;
  P.rightArm = 0.1;
  P.rightFwd = 0.7;
  P.tilt = Math.sin(s * 5) * 0.08;
  P.y = Math.abs(Math.sin(s * Math.PI * 2.2)) * 0.12;
  P.ears = 0.3;
  P.tailSpeed = 14;
  return P;
}

// ---------------------------------------------------------------------------------------------
// The original critter: hops, shuffle, twirl, wave, wiggle, backflip, ta-da.
const happyDance: Dance = {
  name: "Happy Dance",
  length: 8.6,
  bpm: 112,
  moves: [[0, 1.2, "Hop hop!"], [1.2, 2.8, "Shuffle!"], [2.8, 3.8, "Twirl!"], [3.8, 5.4, "Wave!"], [5.4, 6.6, "Tail wiggle!"], [6.6, 7.6, "Backflip!"], [7.6, 8.6, "Ta-da!"]],
  pose(d) {
    const P = base();
    let p: number;
    if ((p = at(d, 0, 1.2)) >= 0) {
      const q = (p * 2) % 1; // two hops
      P.y = Math.sin(q * Math.PI) * 0.8;
      P.squash = q < 0.1 || q > 0.9 ? 0.8 : 1.12;
      P.leftArm = P.rightArm = ARM_REST + Math.sin(q * Math.PI) * (ARM_UP - ARM_REST);
      P.ears = Math.sin(q * Math.PI) * 0.4;
    } else if ((p = at(d, 1.2, 2.8)) >= 0) {
      const beat = Math.sin(p * Math.PI * 4);
      P.x = beat * 0.7;
      P.tilt = -beat * 0.18;
      P.y = Math.abs(Math.cos(p * Math.PI * 4)) * 0.15;
      P.leftArm = ARM_REST + Math.max(0, beat) * 2.6;
      P.rightArm = ARM_REST + Math.max(0, -beat) * 2.6;
    } else if ((p = at(d, 2.8, 3.8)) >= 0) {
      P.turn = ease(p) * Math.PI * 2;
      P.y = Math.sin(p * Math.PI) * 0.4;
      P.leftArm = P.rightArm = ARMS_OUT;
    } else if ((p = at(d, 3.8, 5.4)) >= 0) {
      const sway = Math.sin(p * Math.PI * 6);
      P.leftArm = ARM_UP + sway * 0.35;
      P.rightArm = ARM_UP - sway * 0.35;
      P.tilt = sway * 0.1;
      P.y = Math.abs(sway) * 0.12;
      P.ears = sway * 0.3;
    } else if ((p = at(d, 5.4, 6.6)) >= 0) {
      tailWiggle(P, p);
    } else if ((p = at(d, 6.6, 7.6)) >= 0) {
      if (p < 0.15) P.squash = 1 - (p / 0.15) * 0.25;
      else {
        const a = (p - 0.15) / 0.85;
        P.y = Math.sin(a * Math.PI) * 2.2;
        P.lean = -a * Math.PI * 2; // backflip
        P.squash = a > 0.92 ? 0.8 : 1.1;
        P.leftArm = P.rightArm = ARM_UP * 0.8;
      }
    } else {
      p = at(d, 7.6, 8.6);
      P.squash = 1 - settle(p) * 0.15;
      P.leftArm = P.rightArm = ARM_UP * Math.min(1, p * 4);
      P.ears = 0.3;
    }
    return P;
  },
};

// turn around and wiggle the tail at you (used by a few dances)
function tailWiggle(P: Pose, p: number) {
  P.tilt = Math.sin(p * Math.PI * 10) * 0.22;
  P.turn = Math.PI + Math.sin(p * Math.PI * 10) * 0.25;
  if (p < 0.12) P.turn = (p / 0.12) * Math.PI;
  if (p > 0.88) P.turn = Math.PI + ((p - 0.88) / 0.12) * Math.PI;
  P.squash = 0.94 + Math.abs(Math.sin(p * Math.PI * 10)) * 0.06;
  P.tailSpeed = 24;
  P.leftArm = P.rightArm = 0.9;
}

// ---------------------------------------------------------------------------------------------
// Panty Master (Pantastic Grill): the PAN-FLIP SHUFFLE.
// Steps side to side flipping a pancake three times, tap-steps while stirring, twirls with the pan out,
// tosses the pancake sky-high for a triple spin, catches it, then a chef's kiss and a bow.
const panFlipShuffle: Dance = {
  name: "Pan-Flip Shuffle",
  length: 9,
  bpm: 120,
  moves: [[0, 3, "Flip! Flip! Flip!"], [3, 4.6, "Stir it up!"], [4.6, 5.8, "Twirl!"], [5.8, 7.2, "SKY-HIGH FLIP!"], [7.2, 9, "Chef's kiss!"]],
  pose(d) {
    const P = base();
    P.rightFwd = 1.1; // pan held out in front
    P.rightArm = 0.25;
    P.leftArm = 0.75; // other hand on the hip
    P.leftFwd = -0.25;
    let p: number;
    if ((p = at(d, 0, 3)) >= 0) {
      const q = (p * 3) % 1; // three flips
      P.x = Math.sin(p * Math.PI * 3) * 0.35; // a step to the side for each flip
      if (q < 0.25) {
        P.squash = 1 - (q / 0.25) * 0.12; // dip...
        P.rightFwd = 1.1 - (q / 0.25) * 0.4;
      } else if (q < 0.35) {
        P.rightFwd = 0.7 + ((q - 0.25) / 0.1) * 1.0; // ...and FLICK
        P.squash = 1.1;
      }
      if (q >= 0.3) {
        const a = Math.min(1, (q - 0.3) / 0.65);
        P.prop = Math.sin(a * Math.PI) * 1.4; // pancake height
        P.propSpin = a * Math.PI * 2; // one flip in the air
      }
      if (q > 0.3 && q < 0.6) P.y = Math.sin(((q - 0.3) / 0.3) * Math.PI) * 0.25;
      P.ears = P.y;
    } else if ((p = at(d, 3, 4.6)) >= 0) {
      // tap-step and stir
      const b = Math.sin(p * Math.PI * 8);
      P.x = Math.sin(p * Math.PI * 4) * 0.4;
      P.tilt = -b * 0.12;
      P.y = Math.abs(b) * 0.12;
      P.rightFwd = 1.1 + b * 0.15;
      P.rightArm = 0.25 + Math.cos(p * Math.PI * 8) * 0.2;
      P.leftArm = 0.75 + Math.abs(b) * 0.6;
      P.tailSpeed = 10;
    } else if ((p = at(d, 4.6, 5.8)) >= 0) {
      // twirl with the pan held out
      P.turn = ease(p) * Math.PI * 2;
      P.rightArm = P.leftArm = ARMS_OUT;
      P.rightFwd = 0.2;
      P.leftFwd = 0;
      P.y = Math.sin(p * Math.PI) * 0.3;
    } else if ((p = at(d, 5.8, 7.2)) >= 0) {
      // the big one: crouch, toss it sky-high, triple spin, catch
      if (p < 0.15) {
        P.squash = 1 - (p / 0.15) * 0.2;
        P.rightFwd = 0.7;
      } else {
        const a = (p - 0.15) / 0.85;
        P.prop = Math.sin(a * Math.PI) * 3.6;
        P.propSpin = a * Math.PI * 6;
        P.rightFwd = a < 0.1 ? 1.8 : 1.1;
        P.lean = -Math.sin(a * Math.PI) * 0.25; // watching it fly
        P.leftArm = 0.75 + Math.sin(a * Math.PI) * 1.4;
        if (a > 0.85) P.y = Math.sin(((a - 0.85) / 0.15) * Math.PI) * 0.5; // happy hop on the catch
      }
    } else {
      // chef's kiss... then a bow
      p = at(d, 7.2, 9);
      if (p < 0.3) {
        P.leftFwd = 2.3 * ease(p / 0.3); // fingers to the lips
        P.leftArm = -0.4;
      } else if (p < 0.45) {
        const a = (p - 0.3) / 0.15; // "mwah!" fling it out
        P.leftFwd = 2.3 - a * 1.5;
        P.leftArm = -0.4 + a * 2.4;
        P.y = Math.sin(a * Math.PI) * 0.2;
      } else {
        P.leftFwd = 0.8;
        P.leftArm = 2.0;
        P.lean = Math.sin(Math.min(1, ((p - 0.45) / 0.55) * 1.4) * Math.PI) * 0.45; // bow
        P.ears = 0.2;
      }
    }
    return P;
  },
};

// ---------------------------------------------------------------------------------------------
// Mr Log (Logjam Coffee): the CAFFEINE JITTERS.
// Nodding off on his feet → one big sip of espresso → BOING → jittery zig-zag dance → turbo spin →
// dizzy wobble → a giant yawn and back to sleepy. His swirly eyes spin faster the more caffeine kicks in.
const caffeineJitters: Dance = {
  name: "Caffeine Jitters",
  length: 9,
  bpm: 132,
  moves: [[0, 2, "Zzz… so sleepy"], [2, 3, "Sip…"], [3, 3.35, "BOING!"], [3.35, 5.5, "Caffeine jitters!"], [5.5, 6.6, "Turbo spin!"], [6.6, 7.6, "Whoa… dizzy"], [7.6, 9, "Yaaawn"]],
  pose(d) {
    const P = base();
    P.rightFwd = 0.9; // espresso cup held up in front
    P.rightArm = 0.1;
    let p: number;
    if ((p = at(d, 0, 2)) >= 0) {
      const nod = Math.max(0, Math.sin(p * Math.PI * 2 - 0.5)); // droooop... snap awake
      P.lean = nod * 0.35;
      P.tilt = Math.sin(p * Math.PI * 2) * 0.08;
      P.squash = 0.95;
      P.leftArm = ARM_REST - 0.15;
      P.rightFwd = 0.9 - nod * 0.5;
      P.ears = -0.3;
      P.eyeSpin = 0.4;
      P.tailSpeed = 1;
    } else if ((p = at(d, 2, 3)) >= 0) {
      const a = Math.sin(p * Math.PI); // big sip
      P.rightFwd = 0.9 + a * 1.5;
      P.rightArm = 0.1 - a * 0.5;
      P.lean = -a * 0.25;
      P.eyeSpin = 0.4;
    } else if ((p = at(d, 3, 3.35)) >= 0) {
      const a = Math.sin(p * Math.PI); // BOING! the caffeine hits
      P.squash = 1 + a * 0.3;
      P.y = a * 0.6;
      P.ears = 0.7;
      P.leftArm = ARM_REST + a * (ARM_UP - ARM_REST);
      P.eyeSpin = 8;
    } else if ((p = at(d, 3.35, 5.5)) >= 0) {
      // jitters: zig-zag with tiny fast hops and flailing arms
      P.x = Math.sin(p * Math.PI * 3) * 0.9 + Math.sin(d * 61) * 0.06;
      P.y = Math.abs(Math.sin(d * 28)) * 0.18;
      P.tilt = Math.sin(d * 47) * 0.1;
      P.turn = Math.sin(d * 39) * 0.2;
      P.leftArm = 1.2 + Math.sin(d * 33) * 1.1;
      P.rightArm = 0.6 + Math.sin(d * 29 + 1) * 0.6;
      P.ears = Math.sin(d * 50) * 0.4;
      P.squash = 1 + Math.sin(d * 28) * 0.06;
      P.tailSpeed = 30;
      P.eyeSpin = 9;
    } else if ((p = at(d, 5.5, 6.6)) >= 0) {
      P.turn = ease(p) * Math.PI * 6; // turbo spin
      P.y = Math.sin(p * Math.PI) * 0.5;
      P.leftArm = ARMS_OUT;
      P.rightArm = 1.3;
      P.squash = 1.05;
      P.eyeSpin = 14;
    } else if ((p = at(d, 6.6, 7.6)) >= 0) {
      const fade = 1 - p * 0.6; // dizzy wobble
      P.tilt = Math.sin(p * Math.PI * 6) * 0.3 * fade;
      P.lean = Math.cos(p * Math.PI * 6) * 0.2 * fade;
      P.x = Math.sin(p * Math.PI * 3) * 0.3;
      P.leftArm = 1.0 + Math.sin(p * 20) * 0.3;
      P.eyeSpin = 6 * fade + 1;
    } else {
      p = at(d, 7.6, 9); // crash: a giant yawn, then sleepy again
      const yawn = Math.sin(Math.min(1, p * 1.6) * Math.PI);
      P.squash = 1 + yawn * 0.12;
      P.leftArm = ARM_REST + yawn * 2.2;
      P.leftFwd = yawn * 0.6;
      P.lean = -yawn * 0.15 + (p > 0.6 ? ((p - 0.6) / 0.4) * 0.3 : 0);
      P.ears = -0.3 * p;
      P.eyeSpin = 0.6;
      P.tailSpeed = 1.5;
    }
    return P;
  },
};

// ---------------------------------------------------------------------------------------------
// Mrs Brewer (Bright Eye Brewing): the BREWER'S JIG.
// Stirs the brew with her paddle, breaks into a hopping sea-shanty jig with the paddle in the air,
// rows like a boat ("heave... ho!"), spins on one foot, then plants the paddle, waves... and winks.
const brewersJig: Dance = {
  name: "Brewer's Jig",
  length: 9,
  bpm: 116,
  moves: [[0, 2.4, "Stir the brew"], [2.4, 5.2, "Shanty jig!"], [5.2, 6.6, "Heave… ho!"], [6.6, 7.6, "Spin!"], [7.6, 9, "Cheers!"]],
  pose(d) {
    const P = base();
    P.leftArm = 0.9; // hand on the hip
    P.leftFwd = -0.4;
    P.rightFwd = 0.9;
    P.rightArm = 0.15;
    let p: number;
    if ((p = at(d, 0, 2.4)) >= 0) {
      const a = p * Math.PI * 2 * 3; // three big stirs
      P.stir = a;
      P.x = Math.sin(a) * 0.12;
      P.tilt = Math.cos(a) * 0.07;
      P.lean = 0.12;
      P.rightFwd = 0.9 + Math.sin(a) * 0.25;
      P.rightArm = 0.15 + Math.cos(a) * 0.25;
      P.tailSpeed = 3;
    } else if ((p = at(d, 2.4, 5.2)) >= 0) {
      // the jig: hop from foot to foot, paddle pumping overhead
      const hop = p * 8;
      const q = hop % 1;
      const side = Math.floor(hop) % 2 ? 1 : -1;
      P.y = Math.sin(q * Math.PI) * 0.35;
      P.tilt = side * 0.2;
      P.turn = side * 0.35;
      P.squash = q < 0.1 || q > 0.9 ? 0.88 : 1.06;
      P.rightArm = ARM_UP - 0.2 + Math.sin(hop * Math.PI) * 0.25;
      P.rightFwd = 0.2;
      P.ears = Math.sin(q * Math.PI) * 0.3;
      P.tailSpeed = 12;
    } else if ((p = at(d, 5.2, 6.6)) >= 0) {
      const r = Math.sin(p * Math.PI * 4); // row the boat: heave... ho!
      P.lean = r * 0.3;
      P.rightFwd = P.leftFwd = 1.2 - r * 0.7;
      P.leftArm = P.rightArm = 0.2;
      P.turn = 0.5;
      P.squash = 1 - Math.abs(r) * 0.05;
    } else if ((p = at(d, 6.6, 7.6)) >= 0) {
      P.turn = 0.5 + ease(p) * (Math.PI * 2 - 0.5); // spin on one foot, paddle out
      P.rightArm = ARMS_OUT;
      P.rightFwd = 0;
      P.leftArm = 1.2;
      P.leftFwd = 0;
      P.y = Math.sin(p * Math.PI) * 0.3;
      P.tilt = Math.sin(p * Math.PI) * 0.12;
    } else {
      p = at(d, 7.6, 9); // plant the paddle, wave... and wink
      P.squash = 1 - settle(p) * 0.15;
      P.rightFwd = 0.4;
      P.rightArm = 0.35;
      P.leftArm = ARM_UP * Math.min(1, p * 4) + Math.sin(p * 30) * 0.2 * Math.min(1, p * 4);
      P.leftFwd = 0;
      P.wink = p > 0.35 && p < 0.65 ? 1 : 0;
      P.tilt = -0.08;
      P.ears = 0.2;
    }
    return P;
  },
};

// ---------------------------------------------------------------------------------------------
// Joetato, the Kamloops Art Party pup: the SPLATTER PARTY.
// Big paint strokes that fling splats, a full-body dog shake that sends mud flying, a careful
// side-step balancing the kiln on its head, a rainbow spin, a tail wag, and a "masterpiece!" pose.
const splatterParty: Dance = {
  name: "Splatter Party",
  length: 9,
  bpm: 120,
  moves: [[0, 2.4, "Splat! Splat!"], [2.4, 3.6, "Puppy shake!"], [3.6, 5, "Balance the kiln…"], [5, 6.2, "Rainbow spin!"], [6.2, 7.4, "Waggy tail!"], [7.4, 9, "Masterpiece!"]],
  pose(d) {
    const P = base();
    P.rightFwd = 0.8; // brush ready
    P.rightArm = 0.6;
    P.leftArm = 0.3;
    let p: number;
    if ((p = at(d, 0, 2.4)) >= 0) {
      const s = Math.sin(p * Math.PI * 4); // four big brush strokes
      P.rightArm = 0.9 + s * 1.5;
      P.rightFwd = 0.9 + Math.cos(p * Math.PI * 4) * 0.4;
      P.tilt = s * 0.15;
      P.turn = -s * 0.25;
      P.x = s * 0.2;
      P.y = Math.abs(Math.cos(p * Math.PI * 4)) * 0.1;
      P.prop = (p * 4) % 1 || 0.001; // each stroke flings a splash of paint
      P.tailSpeed = 10;
    } else if ((p = at(d, 2.4, 3.6)) >= 0) {
      const amp = Math.sin(p * Math.PI); // the big wet-dog shake
      P.turn = Math.sin(p * Math.PI * 18) * 0.55 * amp;
      P.ears = Math.sin(p * Math.PI * 18 + 1) * 0.9 * amp;
      P.squash = 1 + amp * 0.05;
      P.leftArm = P.rightArm = 0.4 + amp * 0.6;
      P.y = amp * 0.1;
      P.mud = p || 0.001;
      P.tailSpeed = 26;
    } else if ((p = at(d, 3.6, 5)) >= 0) {
      const b = Math.sin(p * Math.PI * 3); // tip-toe, balancing the kiln
      P.x = b * 0.5;
      P.tilt = -b * 0.2;
      P.leftArm = P.rightArm = ARMS_OUT + Math.sin(p * 20) * 0.15;
      P.rightFwd = 0;
      P.y = Math.abs(Math.sin(p * Math.PI * 6)) * 0.12;
    } else if ((p = at(d, 5, 6.2)) >= 0) {
      P.turn = ease(p) * Math.PI * 2; // rainbow spin, brush in the air
      P.rightArm = ARM_UP;
      P.rightFwd = 0;
      P.leftArm = 1.2;
      P.y = Math.sin(p * Math.PI) * 0.7;
      P.prop = p || 0.001;
    } else if ((p = at(d, 6.2, 7.4)) >= 0) {
      tailWiggle(P, p);
      P.tailSpeed = 30;
    } else {
      p = at(d, 7.4, 9); // "masterpiece!"
      const up = Math.min(1, p * 4);
      P.squash = 1 - settle(p) * 0.15;
      P.rightArm = 2.2 * up;
      P.rightFwd = 0.5;
      P.leftArm = 1.6 * up;
      P.ears = 0.3;
    }
    return P;
  },
};

export const DANCES = { happyDance, panFlipShuffle, caffeineJitters, brewersJig, splatterParty };
