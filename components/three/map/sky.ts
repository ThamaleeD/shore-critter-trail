// Shared "world clock" for the map. One place holds the time of day and how dark it is,
// and every animated part of the map (buildings, water, trees, lights, cars) reads from here.

import { Color, Vector3 } from "three";

export const sky = {
  live: true, // follow the real clock
  hour: 12, // 0–24
  night: 0, // 0 = full day, 1 = full night
  dusk: 0, // 0–1, how "sunset-y" the light is
  sunDirection: new Vector3(0.5, 0.8, 0.3),
};

// Values the graphics-chip programs (shaders) read every frame.
export const mapUniforms = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uGrow: { value: 0 }, // buildings grow up out of the ground as this goes 0 → 2
};

export const SKY_COLORS = {
  day: new Color("#CFE8F2"),
  dusk: new Color("#F2B48A"),
  night: new Color("#0C1828"),
};

export function currentLocalHour() {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Work out sun position, darkness and sunset amount for an hour of the day.
export function updateSky(hour: number) {
  sky.hour = hour;
  const angle = ((hour - 6) / 12) * Math.PI; // 6am = sunrise in the east, noon = high, 6pm = sunset in the west
  const height = Math.sin(angle);
  sky.sunDirection.set(Math.cos(angle), Math.max(height, 0.08), 0.45).normalize();
  sky.night = smoothstep(0.08, -0.18, height);
  sky.dusk = height > -0.25 ? 1 - smoothstep(0, 0.4, Math.abs(height)) : 0;
  mapUniforms.uNight.value = sky.night;
}
