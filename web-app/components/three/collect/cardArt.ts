// Paints the collectible card's front and back onto a hidden <canvas>,
// then turns that picture into a texture the 3D card can wear.
// Placeholder art: the artist's real card designs can replace these later (as image files).

import { CanvasTexture, SRGBColorSpace } from "three";

export const CARD_PX = { width: 512, height: 724 }; // same shape as the 3D card (2.4 x 3.4)
const RADIUS = 44;

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function newCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_PX.width;
  canvas.height = CARD_PX.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");
  // everything outside the rounded corners stays see-through
  roundedRect(ctx, 0, 0, CARD_PX.width, CARD_PX.height, RADIUS);
  ctx.clip();
  return { canvas, ctx };
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

type FrontInfo = { name: string; hint: string; color: string; bellyColor: string; number: number; total: number };

export function paintCardFront({ name, hint, color, bellyColor, number, total }: FrontInfo) {
  const { canvas, ctx } = newCanvas();
  const { width: W, height: H } = CARD_PX;

  // background: the critter's colours, top to bottom
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, color);
  bg.addColorStop(1, bellyColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // soft glow behind where the critter stands
  const glow = ctx.createRadialGradient(W / 2, H * 0.5, 10, W / 2, H * 0.5, W * 0.55);
  glow.addColorStop(0, "rgba(255,255,255,0.75)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // faint confetti dots pattern
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  for (let i = 0; i < 70; i++) {
    const x = (i * 97) % W;
    const y = (i * 173) % H;
    ctx.beginPath();
    ctx.arc(x, y, 3 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  // white inner frame
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 10;
  roundedRect(ctx, 22, 22, W - 44, H - 44, RADIUS - 16);
  ctx.stroke();

  // name and card number
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 58px 'Arial Rounded MT Bold', Arial, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(name, 52, 50);
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`No. ${String(number).padStart(2, "0")}`, W - 52, 64);
  ctx.textAlign = "left";
  ctx.shadowBlur = 0;

  // bottom info panel
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  roundedRect(ctx, 46, H - 190, W - 92, 140, 24);
  ctx.fill();
  ctx.fillStyle = "#1F3B2C";
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText("Found:", 72, H - 168);
  ctx.font = "26px Arial, sans-serif";
  ctx.fillText(hint, 72, H - 130);
  ctx.fillStyle = "#4A6656";
  ctx.font = "22px Arial, sans-serif";
  ctx.fillText(`Shore Critter Trail · ${number} of ${total}`, 72, H - 88);

  return toTexture(canvas);
}

export function paintCardBack() {
  const { canvas, ctx } = newCanvas();
  const { width: W, height: H } = CARD_PX;

  ctx.fillStyle = "#1F3B2C";
  ctx.fillRect(0, 0, W, H);

  // diamond pattern
  ctx.strokeStyle = "rgba(242, 184, 75, 0.18)";
  ctx.lineWidth = 3;
  for (let i = -H; i < W + H; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, H);
    ctx.lineTo(i + H, 0);
    ctx.stroke();
  }

  // gold frame
  ctx.strokeStyle = "#F2B84B";
  ctx.lineWidth = 8;
  roundedRect(ctx, 22, 22, W - 44, H - 44, RADIUS - 16);
  ctx.stroke();

  // centre badge
  ctx.fillStyle = "#1F3B2C";
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.stroke();

  // a little paw print
  ctx.fillStyle = "#F2B84B";
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2 - 30, 34, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  [[-44, -78], [-15, -98], [15, -98], [44, -78]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.ellipse(W / 2 + dx, H / 2 + dy, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 34px 'Arial Rounded MT Bold', Arial, sans-serif";
  ctx.fillText("SHORE CRITTER", W / 2, H / 2 + 40);
  ctx.font = "bold 46px 'Arial Rounded MT Bold', Arial, sans-serif";
  ctx.fillText("TRAIL", W / 2, H / 2 + 86);

  return toTexture(canvas);
}
