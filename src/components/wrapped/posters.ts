"use client";

// Share posters drawn straight onto a canvas, so the saved image is exactly
// 1080×1920 (story) or 1080×1350 (personality) on every device.
//
// The story poster shows only numbers, the top project name, the favourite
// model and the personality — never prompt text.

import type { WrappedData } from "@/lib/wrapped/types";
import { compact, hours, money, times, whole } from "@/lib/wrapped/format";
import { hourLabel } from "@/lib/wrapped/time";

export const DISPLAY_FONT = "'Bricolage Grotesque'";
const FALLBACK = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const font = (weight: number, px: number) => `${weight} ${px}px ${DISPLAY_FONT}, ${FALLBACK}`;

/** Wait (briefly) for the display font so canvas text doesn't use a fallback. */
export async function ensureFont(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts?.load) return;
  try {
    await Promise.race([
      Promise.all([document.fonts.load(font(800, 64)), document.fonts.load(font(500, 32))]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    // Fall back to the system font.
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Shrink a single line of text until it fits. */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, start: number, maxWidth: number): number {
  let px = start;
  ctx.font = font(weight, px);
  while (px > 18 && ctx.measureText(text).width > maxWidth) {
    px -= 2;
    ctx.font = font(weight, px);
  }
  return px;
}

function background(ctx: CanvasRenderingContext2D, w: number, h: number, stops: string[]) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Soft glow blobs, Wrapped-style.
  const blob = (x: number, y: number, r: number, color: string) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  };
  blob(w * 0.9, h * 0.12, w * 0.7, "rgba(255,180,120,0.45)");
  blob(w * 0.05, h * 0.85, w * 0.8, "rgba(120,90,255,0.45)");
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export interface PosterTile {
  label: string;
  value: string;
}

/** The numbers-only tiles a poster may show. */
export function posterTiles(d: WrappedData): PosterTile[] {
  if (d.source === "code") {
    const tiles: PosterTile[] = [
      { label: "Hours together", value: hours(d.hoursTogether ?? 0) },
      { label: "Days active", value: whole(d.activeDays) },
      { label: "Longest streak", value: `${whole(d.streak.days)} days` },
      { label: "Peak hour", value: hourLabel(d.peakHour) },
    ];
    const top = d.projects?.find((p) => p.name !== "Scratch") ?? d.projects?.[0];
    if (top) tiles.push({ label: "Top project", value: top.name });
    if (d.favoriteModel) tiles.push({ label: "Favourite model", value: d.favoriteModel });
    if (d.tokens) tiles.push({ label: "Tokens", value: compact(d.tokens.total) });
    if (d.apiCost) {
      tiles.push({
        label: d.plan && d.plan.multiplier >= 1 ? `API value · ${times(d.plan.multiplier)} plan` : "API value",
        value: money(d.apiCost),
      });
    }
    return tiles.slice(0, 8);
  }
  const tiles: PosterTile[] = [
    { label: "Chats", value: whole(d.chats ?? 0) },
    { label: "Messages sent", value: whole(d.messages ?? 0) },
    { label: "Days active", value: whole(d.activeDays) },
    { label: "Longest streak", value: `${whole(d.streak.days)} days` },
    { label: "Peak hour", value: hourLabel(d.peakHour) },
  ];
  if (d.topics?.[0]) tiles.push({ label: "Top theme", value: d.topics[0].name });
  return tiles;
}

/** 1080×1920 story poster. */
export async function drawStoryPoster(d: WrappedData, siteLabel: string): Promise<HTMLCanvasElement> {
  await ensureFont();
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  background(ctx, W, H, ["#1a0b2e", "#4a1d6b", "#c2410c"]);

  const pad = 84;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";

  ctx.font = font(600, 34);
  ctx.globalAlpha = 0.8;
  ctx.fillText(d.source === "code" ? "CLAUDE CODE · WRAPPED" : "CLAUDE · WRAPPED", pad, 170);
  ctx.globalAlpha = 1;

  ctx.font = font(800, 260);
  ctx.fillText(String(d.year), pad - 8, 420);

  // Personality
  ctx.font = font(500, 36);
  ctx.globalAlpha = 0.85;
  ctx.fillText("My Claude personality", pad, 530);
  ctx.globalAlpha = 1;
  const titlePx = fitText(ctx, d.archetype.title, 800, 104, W - pad * 2);
  ctx.font = font(800, titlePx);
  ctx.fillText(d.archetype.title, pad, 530 + titlePx + 10);

  // Tiles
  const tiles = posterTiles(d);
  const cols = 2;
  const gap = 28;
  const tileW = (W - pad * 2 - gap) / cols;
  const tileH = 230;
  const top = 760;
  tiles.forEach((t, i) => {
    const x = pad + (i % cols) * (tileW + gap);
    const y = top + Math.floor(i / cols) * (tileH + gap);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(ctx, x, y, tileW, tileH, 36);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.75;
    ctx.font = font(500, 30);
    ctx.fillText(t.label, x + 36, y + 66);
    ctx.globalAlpha = 1;
    const px = fitText(ctx, t.value, 800, 88, tileW - 72);
    ctx.font = font(800, px);
    ctx.fillText(t.value, x + 36, y + 66 + 30 + px);
  });

  ctx.font = font(500, 30);
  ctx.globalAlpha = 0.7;
  ctx.fillText(`Make yours free · ${siteLabel}`, pad, H - 110);
  ctx.font = font(400, 24);
  ctx.globalAlpha = 0.5;
  ctx.fillText("Unofficial fan project · not affiliated with Anthropic", pad, H - 66);
  ctx.globalAlpha = 1;
  return c;
}

/** 1080×1350 personality card. */
export async function drawPersonalityCard(d: WrappedData, siteLabel: string): Promise<HTMLCanvasElement> {
  await ensureFont();
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  background(ctx, W, H, ["#0f172a", "#7c2d12", "#f97316"]);

  const pad = 90;
  ctx.fillStyle = "#ffffff";
  ctx.font = font(600, 34);
  ctx.globalAlpha = 0.8;
  ctx.fillText(`MY ${d.year} CLAUDE PERSONALITY`, pad, 170);
  ctx.globalAlpha = 1;

  ctx.font = font(800, 150);
  const titleLines = wrap(ctx, d.archetype.title, W - pad * 2);
  let y = 360;
  for (const line of titleLines.slice(0, 3)) {
    const px = fitText(ctx, line, 800, 150, W - pad * 2);
    ctx.font = font(800, px);
    ctx.fillText(line, pad, y);
    y += px * 1.02;
  }

  ctx.font = font(500, 46);
  y += 30;
  for (const line of wrap(ctx, d.archetype.line, W - pad * 2).slice(0, 4)) {
    ctx.fillText(line, pad, y);
    y += 62;
  }

  const chips = [
    `Peak ${hourLabel(d.peakHour)}`,
    `${whole(d.streak.days)}-day streak`,
    `${whole(d.activeDays)} days`,
  ];
  let x = pad;
  const chipY = H - 260;
  ctx.font = font(600, 34);
  for (const chip of chips) {
    const w = ctx.measureText(chip).width + 64;
    if (x + w > W - pad) break;
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    roundRect(ctx, x, chipY, w, 80, 40);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(chip, x + 32, chipY + 52);
    x += w + 18;
  }

  ctx.font = font(500, 28);
  ctx.globalAlpha = 0.7;
  ctx.fillText(`Make yours free · ${siteLabel}`, pad, H - 80);
  ctx.globalAlpha = 1;
  return c;
}

/** Save a canvas as PNG, or hand it to the native share sheet when asked. */
export async function saveCanvas(canvas: HTMLCanvasElement, filename: string, share = false): Promise<"shared" | "saved"> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("Couldn't render the image.");

  if (share && typeof navigator !== "undefined" && "canShare" in navigator) {
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "My Claude Wrapped" });
        return "shared";
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return "shared";
        // Fall through to a download.
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "saved";
}
