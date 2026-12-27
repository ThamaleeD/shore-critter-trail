"use client";

// A sculpted critter, built entirely in three.js code.
// It's a stand-in: when the artist's Blender models (.glb files) are ready, these get swapped out.
//
// How it's built (like a real cartoon animal, not one blob):
//  - a round TORSO, with a separate HEAD on a neck that nods and tilts (the head tilt is half the cuteness!)
//  - a MUZZLE that sticks out (dog, rat, beaver or the original), a shiny nose, eyes with a coloured iris
//  - FRONT LEGS with paws and little toes, BACK LEGS folded into sitting haunches with long feet
//  - FUR: a fine fur texture on the surface catches the light like real fluff
//  - Life: breathing, blinking, glancing, head tilts, ear twitches, tail wag, a happy jump when tapped
//
// Characters (see critters/characters.ts) pick the body type, eye style, outfit/props (critters/Outfits.tsx)
// and their own dance (critters/dances.ts). Set dancing={true} to play it.

import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, LatheGeometry, SphereGeometry, RepeatWrapping, SplineCurve, TubeGeometry, Vector2, Vector3, type Group } from "three";
import { CHARACTERS, type CharacterId } from "./critters/characters";
import { ARM_REST, HELLO_SECONDS, helloPose, type Pose } from "./critters/dances";
import { Fur } from "./critters/fur";
import { BODY_OUTLINE, BodyDecor, HEAD, HandProp, HeadGear, spiralTexture, type Live } from "./critters/Outfits";

type CritterProps = {
  character?: CharacterId;
  color?: string;
  bellyColor?: string;
  position?: [number, number, number];
  onTap?: () => void; // lets the map know this critter was tapped
  celebrate?: number; // change this number to make the critter do a happy jump
  lookAround?: boolean; // turn its head side to side (default yes)
  dancing?: boolean; // loop this character's dance
  onMove?: (move: string) => void; // tells the screen which dance move is happening (for the move bubble)
};

// Dance moves are played BIGGER than written, so they're easy to see on a small phone screen.
const BOUNCE = 1.4; // hops
const SLIDE = 1.2; // side-to-side
const SQUISH = 1.6; // squash and stretch

// Smooth blending between dance moves (like three.js crossfades): the shown pose glides toward the
// dance's pose instead of jumping, so moves flow into each other.
const SMOOTHED = ["x", "y", "squash", "turn", "tilt", "lean", "leftArm", "rightArm", "leftFwd", "rightFwd", "ears"] as const;

// A spring: chases a target, overshoots a little and settles, like a floppy ear or a wagging tail.
type Spring = { v: number; vel: number };
function springTo(s: Spring, target: number, dt: number, stiffness = 90, damping = 7) {
  s.vel += (target - s.v) * stiffness * dt;
  s.vel *= Math.exp(-damping * dt);
  s.v += s.vel * dt;
}
const clamp = (x: number, a: number) => Math.max(-a, Math.min(a, x));
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const JUMP_SECONDS = 0.9;
const JUMP_HEIGHT = 1.3;
const PINK = "#F4A7A7";

// Spin a smooth outline into a 3D shape. points = [radius, height] pairs from bottom to top.
function latheFromOutline(points: [number, number][], detail = 48) {
  const smooth = new SplineCurve(points.map(([r, h]) => new Vector2(r, h))).getPoints(detail);
  return new LatheGeometry(smooth, 64);
}

// a fine fur pattern (thousands of short strokes) used as a "bump map": it makes the surface catch light like fluff
let fur: CanvasTexture | null = null;
function furTexture() {
  if (fur) return fur;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 256);
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const a = Math.PI / 2 + (rnd() - 0.5) * 0.9; // strands mostly point "down" the body
    const len = 3 + rnd() * 6;
    g.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.25 + rnd() * 0.3})` : `rgba(0,0,0,${0.25 + rnd() * 0.3})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  fur = new CanvasTexture(c);
  fur.wrapS = fur.wrapT = RepeatWrapping;
  fur.repeat.set(3, 3);
  return fur;
}

// Soft, fuzzy fabric. "sheen" makes the edges glow like fleece; the fur texture adds fine strands.
// Dark fur gets a softer, darker glow (a white glow would make black fur look grey).
function Plush({ color }: { color: string }) {
  const c = new Color(color);
  const dark = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 < 0.12;
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={dark ? 0.72 : 0.85}
      sheen={dark ? 0.55 : 1}
      sheenRoughness={0.5}
      sheenColor={dark ? "#5A4A44" : "#ffffff"}
      bumpMap={furTexture()}
      bumpScale={0.35}
    />
  );
}

// a paw: a soft pad with three little toes at the front
function Paw({ color, position, scale = [1, 1, 1] }: { color: string; position: [number, number, number]; scale?: [number, number, number] }) {
  return (
    <group position={position} scale={scale}>
      <mesh scale={[1, 0.8, 1.1]} castShadow>
        <sphereGeometry args={[0.16, 24, 20]} />
        <Plush color={color} />
      </mesh>
      {[-0.075, 0, 0.075].map((x) => (
        <mesh key={x} position={[x, -0.05, 0.13]} castShadow>
          <sphereGeometry args={[0.055, 14, 12]} />
          <Plush color={color} />
        </mesh>
      ))}
    </group>
  );
}

export default function Critter({
  character = "classic",
  color = "#F28C38",
  bellyColor = "#FBD7A8",
  position = [0, 0, 0],
  onTap,
  celebrate = 0,
  lookAround = true,
  dancing = false,
  onMove,
}: CritterProps) {
  const look = CHARACTERS[character] ?? CHARACTERS.classic;
  const { species, eyes: eyeStyle, dance, markings, collar, bigEyes } = look;
  const rott = markings === "rottweiler";
  const pawColor = species === "rat" ? "#E7B3B8" : rott ? bellyColor : color;

  const root = useRef<Group>(null); // moves up/down and turns
  const body = useRef<Group>(null); // squashes and stretches
  const head = useRef<Group>(null); // nods and tilts
  const eyes = useRef<Group>(null); // blinks
  const happyEyes = useRef<Group>(null); // "^ ^" closed happy eyes for the big finish
  const leftPupil = useRef<Group>(null); // glance left and right
  const rightPupil = useRef<Group>(null);
  const spirals = useRef<Group[]>([]);
  const leftEar = useRef<Group>(null);
  const rightEar = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const tail = useRef<Group>(null);
  const leftFoot = useRef<Group>(null);
  const rightFoot = useRef<Group>(null);
  const wasAirborne = useRef(false);
  const happyUntil = useRef(0);

  const jumpRequested = useRef(false);
  const jumpStart = useRef<number | null>(null);
  const nextBlink = useRef(2);
  const danceStart = useRef<number | null>(null);
  const spiralAngle = useRef(0);
  const lastMove = useRef(-1);
  const smooth = useRef<Pose | null>(null);
  const prevY = useRef(0);
  const prevTurn = useRef(0);
  const earSpring = useRef<Spring>({ v: 0, vel: 0 });
  const tailSpring = useRef<Spring>({ v: 0, vel: 0 });
  const headSpring = useRef<Spring>({ v: 0, vel: 0 });
  // shared with the outfit pieces so props can move with the dance
  const live = useRef<Live>({ pose: null, t: 0 });

  // someone outside asked for a celebration → jump on the next frame
  useEffect(() => {
    if (celebrate > 0) jumpRequested.current = true;
  }, [celebrate]);

  // Shapes are made once and reused (useMemo), not rebuilt 60 times a second.
  const shapes = useMemo(() => {
    const torso = latheFromOutline(BODY_OUTLINE);
    // the head: rounder on top, full cheeks at the bottom
    const headShape = latheFromOutline([
      [0.001, -0.62], [0.42, -0.57], [0.66, -0.36], [0.73, -0.04], [0.69, 0.3], [0.5, 0.55], [0.001, 0.65],
    ]);
    const earShape = latheFromOutline([[0.001, 0], [0.27, 0.05], [0.3, 0.24], [0.21, 0.48], [0.07, 0.66], [0.001, 0.69]], 24);
    // tails: the original curl, a long thin rat tail, a perky dog tail
    const curl = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0, 0.1, -0.45), new Vector3(0, 0.6, -0.7), new Vector3(0, 1.05, -0.5)]);
    const ratCurve = new CatmullRomCurve3([
      new Vector3(0, 0, 0), new Vector3(0, -0.25, -0.5), new Vector3(0.35, -0.33, -1.2), new Vector3(0.8, -0.1, -1.55), new Vector3(0.95, 0.4, -1.45),
    ]);
    const dogCurve = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0, 0.15, -0.35), new Vector3(0.05, 0.5, -0.55), new Vector3(0.1, 0.85, -0.5)]);
    return {
      torso,
      headShape,
      belly: new SphereGeometry(0.46, 40, 32),
      haunch: new SphereGeometry(0.38, 32, 24),
      arm: new CapsuleGeometry(0.13, 0.34, 8, 16),
      dogMuzzle: new SphereGeometry(0.3, 32, 24),
      muzzle: new SphereGeometry(0.25, 32, 24),
      earShape,
      curlTail: new TubeGeometry(curl, 48, 0.14, 16, false),
      curlTip: curl.getPoint(1),
      ratTail: new TubeGeometry(ratCurve, 64, 0.05, 10, false),
      dogTail: new TubeGeometry(dogCurve, 32, 0.1, 12, false),
      dogTip: dogCurve.getPoint(1),
    };
  }, []);
  const spiral = useMemo(() => (eyeStyle === "dizzy" ? spiralTexture() : null), [eyeStyle]);

  // useFrame runs about 60 times a second: this is where the critter "lives".
  useFrame(({ clock }, delta) => {
    if (!root.current || !body.current) return;
    const t = clock.elapsedTime;

    // --- jump (when tapped) ---
    if (jumpRequested.current && jumpStart.current === null) jumpStart.current = t;
    jumpRequested.current = false;

    let height = 0;
    let squash = 1 + Math.sin(t * 2) * 0.02; // breathing
    let spin = 0;
    if (jumpStart.current !== null) {
      const p = (t - jumpStart.current) / JUMP_SECONDS; // 0 → 1
      if (p >= 1) {
        jumpStart.current = null;
      } else {
        height = Math.sin(p * Math.PI) * JUMP_HEIGHT;
        squash = p < 0.12 ? 0.85 : p > 0.9 ? 0.9 : 1 + Math.sin(p * Math.PI) * 0.1;
        spin = p * Math.PI * 2; // a happy spin in the air
      }
    }
    // --- dancing (overrides the normal idle moves) ---
    if (dancing && danceStart.current === null) danceStart.current = t;
    if (!dancing) danceStart.current = null;
    const since = danceStart.current !== null ? t - danceStart.current : -1; // seconds since it started dancing
    const greeting = since >= 0 && since < HELLO_SECONDS; // the "hello!" wave first
    const d = since >= HELLO_SECONDS ? (since - HELLO_SECONDS) % dance.length : -1;
    const raw = greeting ? helloPose(since) : d >= 0 ? dance.pose(d) : null;
    const beat = since >= 0 ? since * (dance.bpm / 60) * Math.PI : 0; // one beat every half wave
    live.current.pose = raw; // props (pancake, paddle, splashes) follow the exact timing
    let pose: Pose | null = null;
    if (raw) {
      if (!smooth.current) smooth.current = { ...raw };
      else {
        const s = smooth.current;
        const a = 1 - Math.exp(-Math.min(delta, 0.05) * 22);
        for (const k of SMOOTHED) s[k] += (k === "turn" || k === "lean" ? angleDiff(raw[k], s[k]) : raw[k] - s[k]) * a;
        s.wink = raw.wink;
        s.eyeSpin = raw.eyeSpin;
        s.tailSpeed = raw.tailSpeed;
      }
      pose = smooth.current;
    } else smooth.current = null;
    live.current.t = t;
    // which move is this? (tell the screen when it changes)
    const moveIndex = d >= 0 ? dance.moves.findIndex(([a, b]) => d >= a && d < b) : -1;
    if (moveIndex !== lastMove.current) {
      lastMove.current = moveIndex;
      if (moveIndex >= 0) onMove?.(dance.moves[moveIndex][2]);
    }
    // happy squinty "^ ^" eyes: in the finale, while saying hello, and for a moment after every landing
    const airborne = !!pose && pose.y > 0.15;
    if (wasAirborne.current && !airborne) happyUntil.current = t + 0.35;
    wasAirborne.current = airborne;
    const happy = (moveIndex >= 0 && moveIndex === dance.moves.length - 1) || (greeting && since > 0.5) || t < happyUntil.current;

    if (pose) {
      root.current.position.set(position[0] + pose.x * SLIDE, position[1] + pose.y * BOUNCE, position[2]);
      root.current.rotation.set(pose.lean, pose.turn, pose.tilt * 1.25);
      squash = 1 + (pose.squash - 1) * SQUISH;
    } else {
      root.current.position.set(position[0], position[1] + height, position[2]);
      root.current.rotation.set(0, (lookAround ? Math.sin(t * 0.5) * 0.3 : 0) + spin, 0); // looks around
    }
    // grooving: a little bounce and squish on every beat while on the ground
    if (pose && !airborne) {
      root.current.position.y += Math.abs(Math.sin(beat)) * 0.07;
      squash *= 1 - Math.abs(Math.cos(beat)) * 0.035;
    }
    // feet: tap and step to the beat (left, right, left...), tucked up when in the air
    const step = Math.sin(beat);
    const lifts = pose ? (airborne ? [0.55, 0.55] : [Math.max(0, step), Math.max(0, -step)]) : [0, 0];
    [leftFoot.current, rightFoot.current].forEach((f, i) => {
      if (!f) return;
      f.position.y = 0.1 + lifts[i] * 0.16;
      f.rotation.x = -lifts[i] * 0.45;
    });
    const side = 1 / Math.sqrt(squash); // keep the same volume when squashing
    body.current.scale.set(side, squash, side);

    // --- momentum: ears flop and the tail bounces when it hops; the head lags a little behind spins ---
    const dt = Math.min(delta, 0.05);
    const y = root.current.position.y;
    const turn = root.current.rotation.y;
    const fallSpeed = dt > 0 ? (y - prevY.current) / dt : 0;
    const spinSpeed = dt > 0 ? angleDiff(turn, prevTurn.current) / dt : 0;
    prevY.current = y;
    prevTurn.current = turn;
    springTo(earSpring.current, clamp(-fallSpeed * 0.09, 0.7), dt);
    springTo(tailSpring.current, clamp(fallSpeed * 0.07, 0.6), dt, 70, 6);
    springTo(headSpring.current, clamp(-spinSpeed * 0.035, 0.35), dt, 60, 9);

    // --- the head: curious tilts when idle, bobbing to the beat when dancing ---
    if (head.current) {
      if (pose) head.current.rotation.set(-pose.y * 0.12 + Math.sin(beat * 2) * 0.07, headSpring.current.v, -pose.tilt * 0.5 + Math.sin(beat) * 0.1); // bobbing to the beat
      else head.current.rotation.set(Math.sin(t * 0.9) * 0.04, headSpring.current.v, Math.sin(t * 0.6) * 0.12);
    }

    // --- blink every 2–5 seconds (and wink, if the dance says so) ---
    if (eyes.current) {
      const sinceBlink = t - nextBlink.current;
      if (sinceBlink > 0.16) nextBlink.current = t + 2 + Math.random() * 3;
      const blinking = sinceBlink > 0 && sinceBlink < 0.16;
      eyes.current.scale.y = blinking || (pose && pose.wink > 0) ? 0.1 : 1;
      eyes.current.visible = !happy;
    }
    if (happyEyes.current) happyEyes.current.visible = happy;

    // --- eyes glance left and right (or spin, if they're dizzy swirls) ---
    const glance = Math.sin(t * 0.7) * 0.02;
    if (leftPupil.current) leftPupil.current.position.x = glance;
    if (rightPupil.current) rightPupil.current.position.x = glance;
    spiralAngle.current += delta * 2.5 * (pose ? pose.eyeSpin : 0.6);
    spirals.current.forEach((s, i) => s && (s.rotation.z = spiralAngle.current * (i === 0 ? 1 : -1)));

    // --- ear twitches now and then ---
    const earBounce = pose ? pose.ears : 0;
    const flop = earSpring.current.v;
    if (leftEar.current) leftEar.current.rotation.z = 0.25 + earBounce + flop + Math.max(0, Math.sin(t * 1.7) - 0.93) * 4;
    if (rightEar.current) rightEar.current.rotation.z = -0.25 - earBounce - flop - Math.max(0, Math.sin(t * 1.3 + 2) - 0.93) * 4;

    // --- front legs / arms: a little sway, or the dance moves ---
    // (the left arm swings out by turning one way, the right arm the other way; "forward" brings a paw to the front)
    const sway = Math.sin(t * 2) * 0.06;
    const holding = character !== "classic"; // characters hold their prop up in front
    if (leftArm.current) leftArm.current.rotation.set(-(pose ? pose.leftFwd : 0), 0, -(pose ? pose.leftArm : ARM_REST * 0.5 - sway));
    if (rightArm.current) rightArm.current.rotation.set(-(pose ? pose.rightFwd : holding ? 0.7 : 0), 0, pose ? pose.rightArm : holding ? 0.1 : ARM_REST * 0.5 - sway);

    // --- tail wag ---
    if (tail.current) {
      tail.current.rotation.y = Math.sin(t * (pose ? pose.tailSpeed : species === "dog" ? 9 : 4)) * 0.45;
      tail.current.rotation.x = tailSpring.current.v;
    }
  });

  function handleTap(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    jumpRequested.current = true;
    onTap?.();
  }

  const eyeScale = bigEyes ? 1.15 : 1;
  const earColor = species === "dog" && !rott ? "#B88A62" : color;

  return (
    <group ref={root} position={position} onClick={handleTap}>
      <group ref={body}>
        {/* ================= TORSO ================= */}
        <mesh geometry={shapes.torso} castShadow receiveShadow>
          <Plush color={color} />
        </mesh>
        <Fur geometry={shapes.torso} color={color} length={0.045} />
        {!rott && (
          // belly patch
          <group position={[0, 0.74, 0.5]} scale={[1, 1.25, 0.5]}>
            <mesh geometry={shapes.belly}>
              <Plush color={bellyColor} />
            </mesh>
            <Fur geometry={shapes.belly} color={bellyColor} length={0.06} />
          </group>
        )}
        {rott &&
          [-1, 1].map((s) => (
            // two tan chest spots
            <mesh key={s} position={[s * 0.26, 1.02, 0.72]} rotation={[0.15, s * 0.35, 0]} scale={[1.2, 0.8, 0.35]}>
              <sphereGeometry args={[0.15, 20, 16]} />
              <Plush color={bellyColor} />
            </mesh>
          ))}

        {/* back legs: round sitting haunches and long feet */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <group position={[s * 0.5, 0.42, 0.08]} scale={[0.72, 0.95, 1.1]}>
              <mesh geometry={shapes.haunch} castShadow>
                <Plush color={color} />
              </mesh>
              <Fur geometry={shapes.haunch} color={color} length={0.05} />
            </group>
            {rott && (
              // tan inner leg
              <mesh position={[s * 0.5, 0.3, 0.42]} scale={[0.62, 0.62, 0.55]}>
                <sphereGeometry args={[0.3, 20, 16]} />
                <Plush color={bellyColor} />
              </mesh>
            )}
            <group ref={s < 0 ? leftFoot : rightFoot} position={[s * 0.42, 0.1, 0.5]}>
              <Paw color={pawColor} position={[0, 0, 0]} scale={[1.15, 0.85, 1.5]} />
            </group>
          </group>
        ))}

        {/* front legs (they're also the arms: the right paw holds this character's prop) */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.6, 1.16, 0.2]}>
            <group ref={s < 0 ? leftArm : rightArm} rotation={[0, 0, -s * 0.3]}>
              <group position={[0, -0.24, 0]}>
                <mesh geometry={shapes.arm} castShadow>
                  <Plush color={color} />
                </mesh>
                <Fur geometry={shapes.arm} color={color} length={0.03} density={160} />
              </group>
              {rott && (
                <mesh position={[0, -0.4, 0.02]}>
                  <capsuleGeometry args={[0.165, 0.1, 8, 16]} />
                  <Plush color={bellyColor} />
                </mesh>
              )}
              <Paw color={pawColor} position={[0, -0.52, 0.03]} />
              {s > 0 && (
                <group position={[0, -0.56, 0]}>
                  <HandProp character={character} live={live} />
                </group>
              )}
            </group>
          </group>
        ))}

        {/* collar at the neck, with a little tag */}
        {collar && (
          <group position={[0, 1.24, 0.03]}>
            <mesh rotation-x={Math.PI / 2 - 0.12}>
              <torusGeometry args={[0.63, 0.07, 12, 48]} />
              <meshStandardMaterial color={collar} roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.16, 0.66]} rotation-x={0.25}>
              <cylinderGeometry args={[0.1, 0.1, 0.03, 24]} />
              <meshStandardMaterial color="#E2C25A" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        )}

        {/* ---- tail ---- */}
        <group ref={tail} position={[0, species === "beaver" ? 0.22 : 0.42, -0.68]}>
          {species === "rat" ? (
            <mesh geometry={shapes.ratTail} castShadow>
              <meshStandardMaterial color="#E7A9B0" roughness={0.6} />
            </mesh>
          ) : species === "beaver" ? (
            // flat paddle tail with a criss-cross pattern
            <group position={[0, -0.05, -0.5]} rotation-x={-0.25}>
              <mesh scale={[0.4, 0.07, 0.65]} castShadow>
                <sphereGeometry args={[1, 32, 16]} />
                <meshStandardMaterial color="#4E3628" roughness={0.75} />
              </mesh>
              {[-0.2, 0, 0.2].map((x) => (
                <mesh key={x} position={[x, 0.07, -0.05]} rotation={[-Math.PI / 2, 0, 0.7]}>
                  <planeGeometry args={[0.02, 0.8]} />
                  <meshBasicMaterial color="#3A281D" />
                </mesh>
              ))}
            </group>
          ) : species === "dog" ? (
            <mesh geometry={shapes.dogTail} castShadow>
              <Plush color={color} />
            </mesh>
          ) : (
            <>
              <mesh geometry={shapes.curlTail} castShadow>
                <Plush color={color} />
              </mesh>
              <mesh position={shapes.curlTip}>
                <sphereGeometry args={[0.2, 24, 24]} />
                <Plush color={bellyColor} />
              </mesh>
            </>
          )}
        </group>

        <BodyDecor character={character} live={live} />

        {/* ================= HEAD (on the neck, so it can nod and tilt) ================= */}
        <group position={[0, HEAD.neck, 0]}>
          <group ref={head}>
            <group position={HEAD.center}>
              <group scale={[1.06, 1, 1]}>
                <mesh geometry={shapes.headShape} castShadow receiveShadow>
                  <Plush color={color} />
                </mesh>
                <Fur geometry={shapes.headShape} color={color} length={0.035} />
              </group>
            </group>

            {/* ---- muzzle ---- */}
            {species === "rat" ? (
              <group position={[0, 0.32, 0.6]}>
                {/* pointy snout, pink nose and whiskers */}
                <mesh position={[0, 0, 0.1]} rotation-x={Math.PI / 2} scale={[1.1, 1, 0.85]}>
                  <coneGeometry args={[0.27, 0.55, 32]} />
                  <Plush color={color} />
                </mesh>
                <mesh position={[0, 0, 0.38]}>
                  <sphereGeometry args={[0.07, 20, 20]} />
                  <meshPhysicalMaterial color="#E98A9A" roughness={0.3} clearcoat={1} />
                </mesh>
                {[-1, 1].map((s) =>
                  [-0.12, 0, 0.12].map((tilt) => (
                    <mesh key={`${s}${tilt}`} position={[s * 0.3, -0.02 + tilt * 0.3, 0.18]} rotation={[0, 0, s * tilt + Math.PI / 2]}>
                      <cylinderGeometry args={[0.005, 0.005, 0.42, 4]} />
                      <meshBasicMaterial color="#5A4A44" />
                    </mesh>
                  )),
                )}
              </group>
            ) : (
              <group>
                {/* muzzle: a rounded snout with two puffy cheek pads */}
                <group position={[0, 0.3, 0.66]} scale={species === "dog" ? [1.1, 0.8, 1.0] : [1.1, 0.78, 0.85]}>
                  <mesh geometry={species === "dog" ? shapes.dogMuzzle : shapes.muzzle}>
                    <Plush color={bellyColor} />
                  </mesh>
                  <Fur geometry={species === "dog" ? shapes.dogMuzzle : shapes.muzzle} color={bellyColor} length={0.02} density={200} />
                </group>
                {[-1, 1].map((s) => (
                  <mesh key={s} position={[s * 0.1, 0.25, species === "dog" ? 0.86 : 0.8]} scale={[1, 0.85, 0.9]}>
                    <sphereGeometry args={[species === "dog" ? 0.14 : 0.11, 20, 16]} />
                    <Plush color={bellyColor} />
                  </mesh>
                ))}
                {/* nose */}
                <mesh position={[0, 0.4, species === "dog" ? 0.96 : 0.88]} scale={[1.45, 1, 1]}>
                  <sphereGeometry args={[species === "dog" ? 0.085 : 0.065, 24, 24]} />
                  <meshPhysicalMaterial color="#1E1614" roughness={0.2} clearcoat={1} />
                </mesh>
                {species === "dog" ? (
                  <>
                    {/* open smile and pink tongue */}
                    <mesh position={[0, 0.13, 0.8]} scale={[1.5, 0.7, 0.6]}>
                      <sphereGeometry args={[0.13, 24, 20]} />
                      <meshStandardMaterial color="#4A1F22" roughness={0.6} />
                    </mesh>
                    <mesh position={[0, 0.07, 0.88]} rotation-x={0.45} scale={[1, 0.5, 1]}>
                      <sphereGeometry args={[0.1, 20, 16]} />
                      <meshStandardMaterial color="#F27A90" roughness={0.45} />
                    </mesh>
                  </>
                ) : species === "beaver" ? (
                  [-1, 1].map((s) => (
                    // buck teeth
                    <mesh key={s} position={[s * 0.04, 0.12, 0.84]} rotation-x={0.15}>
                      <boxGeometry args={[0.07, 0.12, 0.04]} />
                      <meshStandardMaterial color="#FFFDF2" roughness={0.3} />
                    </mesh>
                  ))
                ) : (
                  <mesh position={[0, 0.22, 0.86]} rotation={[0.3, 0, Math.PI]}>
                    <torusGeometry args={[0.06, 0.014, 8, 24, Math.PI]} />
                    <meshStandardMaterial color="#3A2420" />
                  </mesh>
                )}
              </group>
            )}

            {/* ---- eyes: white, coloured iris, pupil, two shiny highlights ---- */}
            <group ref={eyes} position={[0, 0.6, 0]}>
              {[-0.27, 0.27].map((x, i) =>
                eyeStyle === "patch" && x < 0 ? null : (
                  <group key={x} position={[x, 0, 0.62]} rotation={[0, x * 0.6, 0]} scale={eyeScale}>
                    <mesh>
                      <sphereGeometry args={[0.16, 32, 32]} />
                      <meshPhysicalMaterial color="#ffffff" roughness={0.15} clearcoat={1} />
                    </mesh>
                    {eyeStyle === "dizzy" ? (
                      <>
                        {/* swirly eyes that spin */}
                        <group ref={(el) => { if (el) spirals.current[i] = el; }} position={[0, 0, 0.155]}>
                          <mesh>
                            <circleGeometry args={[0.13, 32]} />
                            <meshBasicMaterial map={spiral} transparent />
                          </mesh>
                        </group>
                        {/* heavy, sleepy eyelids */}
                        <mesh rotation-x={-0.35}>
                          <sphereGeometry args={[0.172, 32, 16, 0, Math.PI * 2, 0, 1.15]} />
                          <Plush color={color} />
                        </mesh>
                      </>
                    ) : (
                      <group ref={x < 0 ? leftPupil : rightPupil}>
                        <mesh position={[0, -0.005, 0.115]} scale={[1, 1, 0.45]}>
                          <sphereGeometry args={[0.11, 32, 24]} />
                          <meshPhysicalMaterial color="#5A3A24" roughness={0.2} clearcoat={1} />
                        </mesh>
                        <mesh position={[0, -0.005, 0.15]} scale={[1, 1, 0.4]}>
                          <sphereGeometry args={[0.068, 24, 20]} />
                          <meshPhysicalMaterial color="#120C0A" roughness={0.1} clearcoat={1} />
                        </mesh>
                        <mesh position={[0.04, 0.045, 0.165]}>
                          <sphereGeometry args={[0.03, 12, 12]} />
                          <meshBasicMaterial color="#ffffff" />
                        </mesh>
                        <mesh position={[-0.03, -0.035, 0.16]}>
                          <sphereGeometry args={[0.014, 10, 10]} />
                          <meshBasicMaterial color="#ffffff" />
                        </mesh>
                      </group>
                    )}
                  </group>
                ),
              )}
            </group>
            {/* happy closed eyes "^ ^" (shown during the finale) */}
            <group ref={happyEyes} position={[0, 0.6, 0]} visible={false}>
              {[-0.27, 0.27].map((x) =>
                eyeStyle === "patch" && x < 0 ? null : (
                  <mesh key={x} position={[x, 0, 0.76]} rotation={[0, x * 0.6, 0]}>
                    <torusGeometry args={[0.1, 0.03, 10, 24, Math.PI]} />
                    <meshStandardMaterial color="#1E1614" />
                  </mesh>
                ),
              )}
            </group>
            {eyeStyle === "dizzy" &&
              [-1, 1].map((s) => (
                // dark bags under the eyes (no sleep!)
                <mesh key={s} position={[s * 0.27, 0.44, 0.72]} rotation={[0, s * 0.35, 0]} scale={[1.3, 0.45, 0.4]}>
                  <sphereGeometry args={[0.1, 20, 16]} />
                  <meshStandardMaterial color="#5A3F55" transparent opacity={0.9} roughness={1} />
                </mesh>
              ))}
            {eyeStyle === "patch" && (
              // eye patch over the left eye
              <mesh position={[-0.29, 0.6, 0.73]} rotation={[0, -0.42, 0]} scale={[1, 1.05, 0.35]}>
                <sphereGeometry args={[0.17, 32, 24]} />
                <meshStandardMaterial color="#1E1A18" roughness={0.5} />
              </mesh>
            )}
            {rott &&
              [-1, 1].map((s) => (
                <group key={s}>
                  {/* tan eyebrow dots and cheeks */}
                  <mesh position={[s * 0.26, 0.85, 0.69]} rotation={[-0.4, s * 0.4, 0]} scale={[1, 0.75, 0.4]}>
                    <sphereGeometry args={[0.075, 16, 12]} />
                    <Plush color={bellyColor} />
                  </mesh>
                  <mesh position={[s * 0.42, 0.26, 0.6]} rotation={[0, s * 0.55, 0]} scale={[1, 0.8, 0.5]}>
                    <sphereGeometry args={[0.19, 20, 16]} />
                    <Plush color={bellyColor} />
                  </mesh>
                </group>
              ))}
            {/* rosy cheeks */}
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.48, 0.36, 0.55]} rotation={[0, s * 0.75, 0]} scale={[1, 0.6, 0.25]}>
                <sphereGeometry args={[0.1, 20, 20]} />
                <meshStandardMaterial color="#F28C8C" transparent opacity={0.65} />
              </mesh>
            ))}

            {/* ---- ears ---- */}
            {[-1, 1].map((s) => (
              <group
                key={s}
                position={
                  species === "dog" ? [s * 0.56, 0.92, 0.04] : species === "rat" ? [s * 0.46, 1.0, -0.05] : species === "beaver" ? [s * 0.5, 0.95, 0] : [s * 0.33, 1.0, -0.05]
                }
              >
                <group ref={s < 0 ? leftEar : rightEar} rotation={[0, 0, -s * 0.25]}>
                  {species === "rat" ? (
                    // big round rat ears
                    <group position={[s * 0.1, 0.26, 0]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
                      <mesh scale={[1, 0.35, 1]} castShadow>
                        <sphereGeometry args={[0.32, 32, 16]} />
                        <Plush color={color} />
                      </mesh>
                      <mesh position={[0, -0.08, 0]} scale={[0.72, 0.2, 0.72]}>
                        <sphereGeometry args={[0.32, 32, 16]} />
                        <meshStandardMaterial color={PINK} roughness={0.9} />
                      </mesh>
                    </group>
                  ) : species === "beaver" ? (
                    <mesh position={[0, 0.06, 0]} scale={[1, 1, 0.6]} castShadow>
                      <sphereGeometry args={[0.14, 20, 16]} />
                      <Plush color={color} />
                    </mesh>
                  ) : species === "dog" ? (
                    // floppy dog ears that fold down the sides of the head
                    <mesh position={[s * 0.16, -0.26, 0.05]} rotation={[0.1, 0, s * 0.3]} scale={[0.45, 1, 0.26]} castShadow>
                      <sphereGeometry args={[0.38, 28, 20]} />
                      <Plush color={earColor} />
                    </mesh>
                  ) : (
                    <>
                      <mesh geometry={shapes.earShape} scale={[0.9, 0.9, 0.5]} castShadow>
                        <Plush color={color} />
                      </mesh>
                      <mesh geometry={shapes.earShape} position={[0, 0.05, 0.06]} scale={[0.56, 0.7, 0.27]}>
                        <meshStandardMaterial color={PINK} roughness={0.9} />
                      </mesh>
                    </>
                  )}
                </group>
              </group>
            ))}

            <HeadGear character={character} live={live} />
          </group>
        </group>
      </group>
    </group>
  );
}
