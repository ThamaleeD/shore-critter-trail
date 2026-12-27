// Little pictures painted in code (on a hidden canvas) and used as textures on the 3D pop-up map:
// paper grain for the ground, the "?" cutout for critters you haven't found, number badges and shop signs.

import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export const INK = "#6B5137";
export const PAPER = "#F3E7CC";
export const TRAIL_RED = "#B8432F";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
}
function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// paper grain: tiny specks and fibres, repeated across the ground
export function grainTexture() {
  const { c, ctx } = canvas(256, 256);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(150,120,70,${0.04 + rnd() * 0.08})`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
  }
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(140,110,60,${0.05 + rnd() * 0.05})`;
    ctx.beginPath();
    const x = rnd() * 256;
    const y = rnd() * 256;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + rnd() * 10, y + rnd() * 6, x + 6 + rnd() * 10, y + rnd() * 4);
    ctx.stroke();
  }
  const t = texture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

// a cardboard cutout of a grey critter silhouette with a "?" — for critters you haven't found yet
export function mysteryTexture(number: number) {
  const { c, ctx } = canvas(256, 320);
  ctx.lineJoin = "round";
  // cut-out paper edge (white border all round the shape, like scissors left it)
  const shape = (pad: number) => {
    ctx.beginPath();
    ctx.moveTo(70 - pad, 110);
    ctx.lineTo(80 - pad * 0.5, 40 - pad);
    ctx.lineTo(112, 92 - pad * 0.3);
    ctx.lineTo(144, 92 - pad * 0.3);
    ctx.lineTo(176 + pad * 0.5, 40 - pad);
    ctx.lineTo(186 + pad, 110);
    ctx.bezierCurveTo(230 + pad, 170, 222 + pad, 290 + pad, 128, 296 + pad);
    ctx.bezierCurveTo(34 - pad, 290 + pad, 26 - pad, 170, 70 - pad, 110);
    ctx.closePath();
  };
  shape(10);
  ctx.fillStyle = "#FFF8E6";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
  shape(0);
  ctx.fillStyle = "#A99B85";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#F7F0E0";
  ctx.font = "bold 120px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 128, 200);
  numberBadge(ctx, 208, 54, number, TRAIL_RED);
  return texture(c);
}

function numberBadge(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#FFF8E6";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 34px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(n), x, y + 2);
}

// a round gold number badge that floats over found critters
export function numberTexture(number: number) {
  const { c, ctx } = canvas(128, 128);
  ctx.translate(-144, 10);
  numberBadge(ctx, 208, 54, number, "#D9A441");
  return texture(c);
}

// a round paper sign with the shop's icon
export function shopTexture(icon: string, ring: string) {
  const { c, ctx } = canvas(128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.fillStyle = "#FFF8E6";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = ring;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(64, 64, 61, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = "60px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(icon, 64, 68);
  return texture(c);
}
