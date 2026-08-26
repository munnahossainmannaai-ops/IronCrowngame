// ---------- Ironcrown: renderer (procedural art, all canvas) ----------
import type { Game, Unit, Building, ResNode } from "./engine";
import { WORLD_W, WORLD_H, BUILDINGS, RAID_CAMPS, WATER, TOWER } from "./data";
import type { BuildingType, UnitType } from "./data";

const TAU = Math.PI * 2;
const pr = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ================= tiny drawing helpers =================
function el(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
}
function rc(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  c.fillStyle = fill; c.fillRect(x, y, w, h);
}
function ln(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, col: string) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round";
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
function tri(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, fill: string) {
  c.fillStyle = fill; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.closePath(); c.fill();
}
/** bake a 2x sprite; callback draws in logical pixels */
function bake(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = w * 2; cv.height = h * 2;
  const c = cv.getContext("2d")!;
  c.scale(2, 2);
  c.lineJoin = "round"; c.lineCap = "round";
  draw(c);
  return cv;
}
function stones(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, dark: string, light: string) {
  c.fillStyle = base; c.fillRect(x, y, w, h);
  const bh = 7; let row = 0;
  for (let yy = y; yy < y + h - 1; yy += bh, row++) {
    const off = row % 2 ? 6 : 0;
    for (let xx = x + off; xx < x + w - 2; xx += 12) {
      const s = pr(xx * 3.1 + yy * 7.7);
      c.fillStyle = s < 0.3 ? dark : s < 0.62 ? base : light;
      c.fillRect(xx + 0.6, yy + 0.6, Math.min(10.8, x + w - xx - 1.2), bh - 1.2);
    }
  }
}
function thatch(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, apexX: number, apexY: number, base: string, dark: string) {
  tri(c, x0, y0, x1, y1, apexX, apexY, base);
  c.strokeStyle = dark; c.lineWidth = 1;
  const n = 7;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    c.globalAlpha = 0.55;
    c.beginPath();
    c.moveTo(apexX + (x0 - apexX) * t, apexY + (y0 - apexY) * t);
    c.lineTo(apexX + (x1 - apexX) * t, apexY + (y1 - apexY) * t);
    c.stroke();
  }
  c.globalAlpha = 1;
  ln(c, x0, y0, x1, y1, 2, dark);
}

// ================= terrain (baked once) =================
let terrainCv: HTMLCanvasElement | null = null;
function getTerrain(): HTMLCanvasElement {
  if (terrainCv) return terrainCv;
  const cv = document.createElement("canvas");
  cv.width = WORLD_W; cv.height = WORLD_H;
  const c = cv.getContext("2d")!;
  // base meadow
  c.fillStyle = "#4d7a3b"; c.fillRect(0, 0, WORLD_W, WORLD_H);
  const tones = ["#5c8a46", "#436a33", "#557d3f", "#679350", "#3f6330"];
  for (let i = 0; i < 170; i++) {
    c.fillStyle = tones[i % tones.length];
    c.globalAlpha = 0.05 + pr(i) * 0.08;
    c.beginPath();
    c.ellipse(pr(i * 3) * WORLD_W, pr(i * 7) * WORLD_H, 60 + pr(i * 11) * 160, 40 + pr(i * 13) * 110, pr(i * 17) * 3, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  // fine noise
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = pr(i * 1.7) < 0.5 ? "#3f6330" : "#6b9a52";
    c.globalAlpha = 0.06;
    c.fillRect(pr(i * 3.3) * WORLD_W, pr(i * 5.1) * WORLD_H, 2, 2);
  }
  c.globalAlpha = 1;
  // grass tufts
  c.lineWidth = 1;
  for (let i = 0; i < 2600; i++) {
    const x = pr(i * 9.1) * WORLD_W, y = pr(i * 4.7) * WORLD_H;
    c.strokeStyle = pr(i) < 0.5 ? "#3c5f2e" : "#74a258";
    c.globalAlpha = 0.5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 1.5, y - 3 - pr(i * 2.2) * 3); c.stroke();
  }
  c.globalAlpha = 1;
  // wildflowers
  for (let i = 0; i < 240; i++) {
    const x = pr(i * 6.3) * WORLD_W, y = pr(i * 8.9) * WORLD_H;
    const col = i % 3 === 0 ? "#e8e4d0" : i % 3 === 1 ? "#e8d44d" : "#d8a0b0";
    c.fillStyle = col; c.globalAlpha = 0.85;
    c.fillRect(x, y, 2, 2);
  }
  c.globalAlpha = 1;
  // scattered pebbles
  for (let i = 0; i < 90; i++) {
    const x = pr(i * 12.7) * WORLD_W, y = pr(i * 14.3) * WORLD_H;
    el(c, x, y, 2.5 + pr(i) * 2.5, 1.8 + pr(i * 2) * 1.6, "#8f8a7c");
    el(c, x - 0.6, y - 0.6, 1.4, 1, "#b3ad9d");
  }
  // trampled plaza around the keep
  el(c, 760, 856, 205, 158, "rgba(111,84,51,0.5)");
  el(c, 760, 856, 160, 120, "rgba(133,104,66,0.35)");
  // dirt roads to the raider camps
  for (let i = 0; i < RAID_CAMPS.length; i++) road(c, 760, 850, RAID_CAMPS[i].x, RAID_CAMPS[i].y, i * 13 + 4);
  // ponds
  for (const w of WATER) pond(c, w.x, w.y, w.r);
  // raider camps
  for (let i = 0; i < RAID_CAMPS.length; i++) camp(c, RAID_CAMPS[i].x, RAID_CAMPS[i].y, i);
  // darken world rim
  c.strokeStyle = "rgba(24,30,16,0.5)"; c.lineWidth = 26;
  c.strokeRect(13, 13, WORLD_W - 26, WORLD_H - 26);
  terrainCv = cv;
  return cv;
}
function road(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number) {
  const pts: [number, number][] = [];
  const n = 10;
  const nx = -(y1 - y0), ny = x1 - x0;
  const L = Math.hypot(nx, ny) || 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = i === 0 || i === n ? 0 : Math.sin(i * 2.3 + seed) * 34;
    pts.push([x0 + (x1 - x0) * t + (nx / L) * off, y0 + (y1 - y0) * t + (ny / L) * off]);
  }
  const path = () => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); };
  c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = "#54401f"; c.lineWidth = 30; path(); c.stroke();
  c.strokeStyle = "#7a5a34"; c.lineWidth = 23; path(); c.stroke();
  c.strokeStyle = "rgba(90,66,36,0.8)"; c.lineWidth = 2.4; c.setLineDash([9, 13]); path(); c.stroke();
  c.setLineDash([]);
}
function pond(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  // sandy rim
  c.fillStyle = "#8a7a4a";
  c.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const rr = r + 12 + pr(i + x) * 14;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.72;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fill();
  // water body
  c.fillStyle = "#2e5c74";
  c.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const rr = r - 4 + pr(i * 3 + y) * 10;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.72;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath(); c.fill();
  el(c, x, y, r * 0.55, r * 0.4, "#24495e");
  // reeds
  c.strokeStyle = "#4a6b3a"; c.lineWidth = 1.6;
  for (let i = 0; i < 12; i++) {
    const a = pr(i * 5 + r) * TAU;
    const px = x + Math.cos(a) * (r + 4), py = y + Math.sin(a) * (r + 4) * 0.72;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + 2, py - 8 - pr(i) * 5); c.stroke();
  }
}
function tent(c: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  const w = 36, h = 27;
  el(c, x, y + h / 2 + 2, w * 0.6, 4.5, "rgba(20,14,10,0.35)");
  c.beginPath(); c.moveTo(x, y - h / 2); c.lineTo(x + w / 2, y + h / 2); c.lineTo(x - w / 2, y + h / 2); c.closePath();
  c.fillStyle = "#5c2420"; c.fill();
  c.save(); c.clip();
  for (let i = -3; i <= 3; i++) rc(c, x + i * 9 - 2, y - h / 2, 4, h, "#3a1713");
  c.restore();
  tri(c, x - 5, y + h / 2, x + 5, y + h / 2, x, y + h / 2 - 12, "#1c100c");
  ln(c, x, y - h / 2, x, y - h / 2 - 8, 2, "#503a22");
  tri(c, x, y - h / 2 - 8, x + 10 + pr(seed) * 3, y - h / 2 - 5, x, y - h / 2 - 2, "#8e2434");
}
function camp(c: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  el(c, x, y, 118, 92, "rgba(96,68,40,0.72)");
  el(c, x, y, 96, 72, "rgba(122,90,52,0.5)");
  tent(c, x - 44, y - 30, seed * 3 + 1);
  tent(c, x + 36, y - 20, seed * 3 + 2);
  tent(c, x - 8, y + 34, seed * 3 + 3);
  // crates & barrels
  rc(c, x + 44, y + 22, 14, 12, "#6b4a2c"); ln(c, x + 44, y + 28, x + 58, y + 28, 1.4, "#4a3420");
  el(c, x + 66, y + 30, 7, 8, "#5d4426"); el(c, x + 66, y + 24, 7, 2.6, "#7d5a2e");
  el(c, x - 62, y + 26, 8, 6, "#8f8371");
  // firepit (flames drawn live)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    el(c, x + 6 + Math.cos(a) * 11, y + 6 + Math.sin(a) * 7, 3.4, 2.6, "#7c766c");
  }
  ln(c, x + 1, y + 4, x + 12, y + 9, 3, "#4a3420");
  ln(c, x + 12, y + 4, x + 1, y + 9, 3, "#503a22");
  // skull pike
  ln(c, x - 26, y + 44, x - 26, y + 16, 2.4, "#503a22");
  el(c, x - 26, y + 12, 4.4, 5, "#d8d0b8");
  rc(c, x - 28.4, y + 11, 1.8, 1.8, "#2c2018"); rc(c, x - 24.6, y + 11, 1.8, 1.8, "#2c2018");
}

// ================= unit sprites =================
const unitCache = new Map<UnitType, HTMLCanvasElement>();
const UCW = 48, UCH = 56; // logical size; feet at y=46, center x=24
function unitSprite(t: UnitType): HTMLCanvasElement {
  let s = unitCache.get(t);
  if (s) return s;
  s = bake(UCW, UCH, (c) => {
    c.save(); c.translate(24, 38);
    switch (t) {
      case "villager": pVillager(c); break;
      case "militia": pMilitia(c); break;
      case "archer": pArcher(c); break;
      case "knight": pKnight(c); break;
      case "hero": pHero(c); break;
      case "bandit": pBandit(c); break;
      case "poacher": pPoacher(c); break;
      case "marauder": pMarauder(c); break;
      case "brute": pBrute(c); break;
      case "warlord": pWarlord(c); break;
    }
    c.restore();
  });
  unitCache.set(t, s);
  return s;
}
// --- player folk ---
function pVillager(c: CanvasRenderingContext2D) {
  rc(c, -4, 2, 3, 7, "#503a22"); rc(c, 1, 2, 3, 7, "#503a22");
  rc(c, -6, -8, 12, 11, "#c9a86a"); rc(c, 3, -8, 3, 11, "#ab8a52");
  rc(c, -6, -1, 12, 2, "#3f2d18");
  rc(c, -9, -7, 3, 7, "#b8975c"); rc(c, 6, -7, 3, 7, "#b8975c");
  el(c, 0, -12, 4.4, 4.4, "#e8c39a");
  c.fillStyle = "#6b4f2f"; c.beginPath(); c.arc(0, -12.6, 5, Math.PI, 0); c.fill();
  ln(c, 8, -14, 12, 3, 2, "#6b4a2c");
  tri(c, 6, -17, 13, -15, 9, -10, "#b9c4cf");
}
function pMilitia(c: CanvasRenderingContext2D) {
  rc(c, -4, 2, 3, 7, "#4a4038"); rc(c, 1, 2, 3, 7, "#4a4038");
  rc(c, -6, -9, 12, 12, "#8d9aa6");
  rc(c, -4, -7, 8, 9, "#3c5370"); rc(c, -4, -7, 8, 1.6, "#e0aa3e");
  rc(c, -9, -9, 3, 4, "#9aa4ad"); rc(c, 6, -9, 3, 4, "#9aa4ad");
  el(c, 0, -13, 4.2, 4.2, "#e8c39a");
  c.fillStyle = "#9aa4ad"; c.beginPath(); c.arc(0, -13.6, 4.8, Math.PI, 0); c.fill();
  rc(c, -1, -15, 2, 6, "#9aa4ad");
  ln(c, 10, -24, 10, 5, 2, "#6b4a2c");
  tri(c, 8, -28, 12, -28, 10, -22, "#cfd6db");
  el(c, -9, -2, 5, 6.4, "#7d5a2e");
  c.strokeStyle = "#5d4426"; c.lineWidth = 1.4; c.beginPath(); c.ellipse(-9, -2, 5, 6.4, 0, 0, TAU); c.stroke();
  el(c, -9, -2, 1.4, 1.4, "#c9a24a");
}
function pArcher(c: CanvasRenderingContext2D) {
  rc(c, -4, 2, 3, 7, "#4a4038"); rc(c, 1, 2, 3, 7, "#4a4038");
  rc(c, -6, -8, 12, 11, "#7d9464"); rc(c, 3, -8, 3, 11, "#647a4e");
  rc(c, -6, -1, 12, 2, "#3f4a2c");
  rc(c, 4, -17, 4.6, 11, "#5d4426");
  c.fillStyle = "#cfd6db";
  for (let i = 0; i < 3; i++) c.fillRect(4.8 + i * 1.4, -19, 1, 2.4);
  el(c, 0, -12, 4.3, 4.3, "#e8c39a");
  c.fillStyle = "#465834"; c.beginPath(); c.arc(0, -12.6, 5, Math.PI * 0.95, Math.PI * 0.05); c.fill();
  c.strokeStyle = "#6b4a2c"; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(-11, -16); c.quadraticCurveTo(-19, -6, -11, 4); c.stroke();
  ln(c, -11, -16, -11, 4, 1, "#d8d0b8");
}
function pKnight(c: CanvasRenderingContext2D) {
  // horse
  ln(c, -10, 1, -12, 8, 2.6, "#503a22"); ln(c, -4, 2, -5, 8, 2.6, "#503a22");
  ln(c, 5, 2, 4, 8, 2.6, "#503a22"); ln(c, 11, 1, 13, 8, 2.6, "#503a22");
  el(c, 0, -2, 15, 8, "#6b4a2c");
  c.strokeStyle = "#3a2a1a"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-14, -4); c.quadraticCurveTo(-19, 0, -17, 6); c.stroke();
  ln(c, 11, -5, 16, -13, 4.4, "#6b4a2c");
  el(c, 17.5, -14.5, 4.4, 3.2, "#6b4a2c");
  tri(c, 15, -19, 17.4, -18.4, 16, -15.6, "#503a22");
  el(c, 19, -15, 0.7, 0.7, "#1c1410");
  c.strokeStyle = "#3a2a1a"; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(12, -8); c.quadraticCurveTo(15, -10, 17, -16); c.stroke();
  rc(c, -7, -9, 13, 6, "#a32c22"); ln(c, -7, -3.4, 6, -3.4, 1.2, "#e0aa3e");
  // rider
  rc(c, -5, -21, 10, 12, "#9aa4ad"); rc(c, -5, -13, 10, 2, "#6e7880");
  el(c, 0, -24.5, 4, 4, "#aeb9c4");
  rc(c, -4.6, -26.5, 9.2, 2.4, "#c3ccd3");
  el(c, 0, -30, 2, 3.4, "#a32c22");
  el(c, -8, -15, 4.4, 6.6, "#3c5370");
  ln(c, -8, -19, -8, -11, 1.2, "#e0aa3e"); ln(c, -11, -15, -5, -15, 1.2, "#e0aa3e");
  ln(c, 4, -27, 19, -6, 2.6, "#8a6a42");
  tri(c, 19, -9, 23, -6.5, 18.4, -3.6, "#cfd6db");
  tri(c, 12, -19.4, 18, -17.6, 12.4, -15.4, "#e0aa3e");
}
function pHero(c: CanvasRenderingContext2D) {
  // flowing cape
  c.fillStyle = "#caa23e";
  c.beginPath(); c.moveTo(-4, -17); c.quadraticCurveTo(-14, -6, -11, 6); c.lineTo(-3, 3); c.closePath(); c.fill();
  c.strokeStyle = "#a87c22"; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(-4, -17); c.quadraticCurveTo(-14, -6, -11, 6); c.stroke();
  rc(c, -4, 2, 3, 7, "#57606a"); rc(c, 1, 2, 3, 7, "#57606a");
  rc(c, -6, -10, 12, 13, "#aeb9c4");
  rc(c, -6, -4.4, 12, 1.6, "#e0aa3e");
  rc(c, -9, -10, 3.4, 4.6, "#c3ccd3"); rc(c, 5.6, -10, 3.4, 4.6, "#c3ccd3");
  el(c, 0, -14, 4.3, 4.3, "#e8c39a");
  rc(c, -5, -18.6, 10, 2.6, "#e0aa3e");
  tri(c, -4, -18.6, -2, -18.6, -3, -22, "#e0aa3e");
  tri(c, -1, -18.6, 1, -18.6, 0, -23, "#f6d488");
  tri(c, 2, -18.6, 4, -18.6, 3, -22, "#e0aa3e");
  // greatsword
  ln(c, 10, -27, 10, -6, 3, "#cfd6db");
  ln(c, 10, -27, 10, -24, 3, "#e8eef2");
  ln(c, 6, -6.6, 14, -6.6, 2.6, "#e0aa3e");
  ln(c, 10, -6, 10, -1, 2.2, "#6b4a2c");
  el(c, 10, -0.6, 1.4, 1.4, "#e0aa3e");
}
// --- raiders ---
function pBandit(c: CanvasRenderingContext2D) {
  rc(c, -4, 2, 3, 7, "#3a2a22"); rc(c, 1, 2, 3, 7, "#3a2a22");
  rc(c, -6, -8, 12, 11, "#a5533f");
  tri(c, -6, 3, -3, 3, -4.5, 6, "#a5533f"); tri(c, 1, 3, 4, 3, 2.5, 6, "#a5533f");
  rc(c, 3, -8, 3, 11, "#8a4232");
  ln(c, -5, -7, 5, -1, 1.6, "#3a2a22");
  el(c, 0, -12, 4.3, 4.3, "#d8c0a0");
  ln(c, -2.4, -13.4, 0.4, -12.4, 1, "#8e2434");
  c.fillStyle = "#4a3a2a";
  c.beginPath(); c.arc(0, -12.8, 5, Math.PI, 0); c.fill();
  for (let i = -2; i <= 2; i++) tri(c, i * 2.4 - 1, -13.6, i * 2.4 + 1, -13.6, i * 2.4, -10.8, "#4a3a2a");
  ln(c, 9, -10, 13, 2, 2, "#aab3bb");
  ln(c, 8, -8, 12, -7, 1.6, "#503a22");
}
function pPoacher(c: CanvasRenderingContext2D) {
  rc(c, -4, 2, 3, 7, "#3d3a1e"); rc(c, 1, 2, 3, 7, "#3d3a1e");
  rc(c, -6, -8, 12, 11, "#77713f"); rc(c, 3, -8, 3, 11, "#5f5a30");
  rc(c, -4, -17, 4.4, 10, "#4a3a26");
  el(c, 0, -12, 4.2, 4.2, "#d8c0a0");
  c.fillStyle = "#3d3a1e"; c.beginPath(); c.arc(0, -12.6, 5, Math.PI, 0); c.fill();
  ln(c, 3.4, -16.4, 7, -21, 1.4, "#7fae4f");
  c.strokeStyle = "#5d4426"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-10, -14); c.quadraticCurveTo(-16, -5, -9, 3); c.stroke();
  ln(c, -10, -14, -9, 3, 1, "#c9c2a8");
}
function pMarauder(c: CanvasRenderingContext2D) {
  rc(c, -4, 2, 3, 7, "#2c2430"); rc(c, 1, 2, 3, 7, "#2c2430");
  c.fillStyle = "#8a3d55";
  c.beginPath(); c.moveTo(-7, -9); c.quadraticCurveTo(-9, 2, -6, 6); c.lineTo(6, 6); c.quadraticCurveTo(9, 2, 7, -9); c.closePath(); c.fill();
  rc(c, 3, -8, 3.4, 12, "#6e2f43");
  el(c, 0, -12.6, 4.2, 4.2, "#c9ab8a");
  c.fillStyle = "#57606a"; c.beginPath(); c.arc(0, -13.4, 4.8, Math.PI * 1.05, Math.PI * -0.05); c.fill();
  rc(c, -4.8, -13.6, 9.6, 1.6, "#57606a");
  c.strokeStyle = "#aab3bb"; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(12, -12); c.quadraticCurveTo(16, -4, 10, 2); c.stroke();
  ln(c, 11, -11, 13.6, -13, 1.6, "#aab3bb");
}
function pBrute(c: CanvasRenderingContext2D) {
  rc(c, -6, 2, 4, 7, "#42362c"); rc(c, 2, 2, 4, 7, "#42362c");
  rc(c, -9, -10, 18, 14, "#7d6a5a"); rc(c, 4, -10, 5, 14, "#675748");
  el(c, -8, -10, 4, 3, "#4a3a2a"); el(c, 8, -10, 4, 3, "#4a3a2a");
  rc(c, -9, -2, 18, 2, "#3f2d18");
  el(c, 0, -14.4, 4, 3.8, "#c9ab8a");
  ln(c, -2, -15, 1, -13.6, 1, "#8e2434");
  c.fillStyle = "#4a3a2a"; c.beginPath(); c.arc(0, -15.6, 4.2, Math.PI, 0); c.fill();
  ln(c, 13, -20, 16, 2, 4.6, "#5d4426");
  el(c, 13.4, -20, 4, 4.6, "#5d4426");
  el(c, 12, -21, 1, 1, "#9aa4ad"); el(c, 15, -19.4, 1, 1, "#9aa4ad"); el(c, 13.6, -17.6, 1, 1, "#9aa4ad");
}
function pWarlord(c: CanvasRenderingContext2D) {
  // cape
  c.fillStyle = "#6e1f28";
  c.beginPath(); c.moveTo(-5, -19); c.quadraticCurveTo(-16, -4, -12, 8); c.lineTo(-2, 4); c.closePath(); c.fill();
  rc(c, -5, 2, 4, 7, "#23201f"); rc(c, 1, 2, 4, 7, "#23201f");
  rc(c, -7, -11, 14, 15, "#41383f"); rc(c, 3, -11, 4, 15, "#332c33");
  rc(c, -7, -5, 14, 1.8, "#8e2434");
  el(c, 0, -1.6, 2.2, 2.2, "#d8d0b8"); el(c, -1, -2.2, 0.6, 0.6, "#23201f"); el(c, 1, -2.2, 0.6, 0.6, "#23201f");
  rc(c, -10, -11, 4, 5, "#332c33"); rc(c, 6, -11, 4, 5, "#332c33");
  el(c, 0, -15.4, 4.6, 4.4, "#c9ab8a");
  c.fillStyle = "#23201f"; c.beginPath(); c.arc(0, -16.4, 5.2, Math.PI, 0); c.fill();
  rc(c, -5.2, -16.4, 10.4, 2, "#23201f");
  c.strokeStyle = "#d8d0b8"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-5, -17); c.quadraticCurveTo(-10, -21, -8, -26); c.stroke();
  c.beginPath(); c.moveTo(5, -17); c.quadraticCurveTo(10, -21, 8, -26); c.stroke();
  el(c, 0, -14, 1, 1, "#8e2434");
  // greataxe
  ln(c, 12, -26, 15, 4, 2.6, "#503a22");
  c.fillStyle = "#aab3bb";
  c.beginPath(); c.moveTo(12.4, -24); c.quadraticCurveTo(4, -22, 6, -14); c.lineTo(12.8, -17); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(12.4, -24); c.quadraticCurveTo(21, -23, 19, -14.6); c.lineTo(12.8, -17); c.closePath(); c.fill();
}

// ================= building sprites =================
const PX = 28, PT = 56, PB = 34; // bake padding
const bldCache = new Map<BuildingType, HTMLCanvasElement>();
function bldSprite(t: BuildingType): HTMLCanvasElement {
  let s = bldCache.get(t);
  if (s) return s;
  const d = BUILDINGS[t];
  const W = d.w + PX * 2, H = d.h + PT + PB;
  s = bake(W, H, (c) => {
    c.save(); c.translate(W / 2, H - PB);
    switch (t) {
      case "keep": bKeep(c); break;
      case "house": bHouse(c); break;
      case "farm": bFarm(c); break;
      case "barracks": bBarracks(c); break;
      case "range": bRange(c); break;
      case "stable": bStable(c); break;
      case "tower": bTower(c); break;
      case "blacksmith": bBlacksmith(c); break;
    }
    c.restore();
  });
  bldCache.set(t, s);
  return s;
}
function bKeep(c: CanvasRenderingContext2D) {
  // footprint shadow
  el(c, 0, 2, 74, 22, "rgba(16,20,10,0.3)");
  // left & right towers
  stones(c, -64, -96, 36, 96, "#93897a", "#7c7365", "#a89e8e");
  stones(c, 28, -96, 36, 96, "#93897a", "#7c7365", "#a89e8e");
  for (let i = 0; i < 4; i++) { rc(c, -64 + i * 10, -104, 7, 9, "#93897a"); rc(c, 28 + i * 10, -104, 7, 9, "#93897a"); }
  ln(c, -64, -96, -28, -96, 2, "#6b6255"); ln(c, 28, -96, 64, -96, 2, "#6b6255");
  // main wall
  stones(c, -28, -74, 56, 74, "#9c9284", "#82796b", "#b0a695");
  for (let i = 0; i < 6; i++) rc(c, -27 + i * 10, -82, 7, 9, "#9c9284");
  ln(c, -28, -74, 28, -74, 2, "#6b6255");
  // gate
  c.fillStyle = "#3a2c1c";
  c.beginPath(); c.moveTo(-17, 0); c.lineTo(-17, -30); c.arc(0, -30, 17, Math.PI, 0); c.lineTo(17, 0); c.closePath(); c.fill();
  rc(c, -14, -28, 28, 28, "#5d4426");
  ln(c, -14, -19, 14, -19, 2, "#3f2d18"); ln(c, -14, -9, 14, -9, 2, "#3f2d18");
  el(c, 8, -14, 1.6, 1.6, "#c9a24a");
  ln(c, -17, 0, -17, -30, 2, "#82796b"); ln(c, 17, 0, 17, -30, 2, "#82796b");
  // windows (warm)
  for (const wx of [-46, 46]) {
    rc(c, wx - 4, -76, 8, 12, "#2c2018");
    rc(c, wx - 3, -75, 6, 10, "#f6b03e");
    ln(c, wx, -75, wx, -65, 1, "#2c2018");
  }
  rc(c, -5, -60, 10, 12, "#2c2018"); rc(c, -4, -59, 8, 10, "#f6b03e");
  // banner poles
  ln(c, -46, -130, -46, -100, 2, "#503a22");
  ln(c, 46, -130, 46, -100, 2, "#503a22");
  el(c, -46, -131, 1.6, 1.6, "#e0aa3e"); el(c, 46, -131, 1.6, 1.6, "#e0aa3e");
  // torch brackets
  rc(c, -27, -42, 4, 6, "#3f2d18"); rc(c, 23, -42, 4, 6, "#3f2d18");
}
function bHouse(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 40, 14, "rgba(16,20,10,0.3)");
  rc(c, -31, -16, 62, 16, "#6f6255");
  ln(c, -31, -8, 31, -8, 1, "#5c5348");
  rc(c, -29, -44, 58, 28, "#d8c69a");
  rc(c, -29, -44, 4, 28, "#7d5a2e"); rc(c, 25, -44, 4, 28, "#7d5a2e"); rc(c, -2, -44, 4, 28, "#7d5a2e");
  rc(c, -29, -30, 58, 3, "#7d5a2e");
  rc(c, -9, -22, 16, 22, "#5d4426");
  ln(c, -9, -11, 7, -11, 1.6, "#3f2d18"); el(c, 4, -12, 1.3, 1.3, "#c9a24a");
  rc(c, 12, -40, 12, 11, "#5d4426"); rc(c, 13.4, -38.6, 9.2, 8.2, "#f6b03e");
  ln(c, 18, -38.6, 18, -30.4, 1.2, "#5d4426"); ln(c, 13.4, -34.5, 22.6, -34.5, 1.2, "#5d4426");
  thatch(c, -36, -42, 36, -42, 0, -78, "#c9a24a", "#a5813c");
  rc(c, 16, -74, 10, 22, "#8f8371"); rc(c, 14, -76, 14, 4, "#7c7365");
}
function bFarm(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 52, 16, "rgba(16,20,10,0.26)");
  rc(c, -42, -46, 84, 46, "#6b4c2a");
  for (let i = 0; i < 4; i++) {
    const yy = -40 + i * 11;
    rc(c, -38, yy, 76, 4.6, "#57401f");
    for (let j = 0; j < 6; j++) {
      const xx = -34 + j * 13;
      c.strokeStyle = i % 2 ? "#9ac464" : "#7fae4f"; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(xx, yy + 1); c.lineTo(xx - 2, yy - 4); c.moveTo(xx, yy + 1); c.lineTo(xx + 2, yy - 4); c.moveTo(xx, yy + 1); c.lineTo(xx, yy - 5.4); c.stroke();
    }
  }
  // fence
  c.strokeStyle = "#7d5a2e"; c.lineWidth = 2.4;
  for (let i = -4; i <= 4; i++) ln(c, i * 10.4, -46, i * 10.4, -54, 2.4, "#7d5a2e");
  ln(c, -42, -51, 42, -51, 1.8, "#8a6a42");
  for (let i = -3; i <= 3; i++) ln(c, i * 12, 0, i * 12, -8, 2.4, "#7d5a2e");
  ln(c, -42, -4, 42, -4, 1.8, "#8a6a42");
  // scarecrow
  ln(c, 48, 0, 48, -34, 2.2, "#6b4a2c");
  ln(c, 40, -26, 56, -26, 2, "#6b4a2c");
  el(c, 48, -38, 4, 4, "#d8c69a");
  tri(c, 42, -40, 54, -40, 48, -47, "#a5813c");
}
function bBarracks(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 56, 17, "rgba(16,20,10,0.3)");
  stones(c, -46, -30, 92, 30, "#8f8371", "#786e5e", "#a39884");
  rc(c, -46, -72, 92, 42, "#8a6a42");
  for (let i = 1; i < 6; i++) ln(c, -46, -72 + i * 7, 46, -72 + i * 7, 1, "#75552f");
  rc(c, -14, -34, 28, 34, "#4a3420");
  ln(c, -14, -22, 14, -22, 2, "#33251a"); ln(c, -14, -10, 14, -10, 2, "#33251a");
  el(c, 8, -17, 1.5, 1.5, "#c9a24a");
  c.fillStyle = "#5c5348";
  c.beginPath(); c.moveTo(-54, -70); c.lineTo(54, -70); c.lineTo(42, -100); c.lineTo(-42, -100); c.closePath(); c.fill();
  ln(c, -54, -70, 54, -70, 2.4, "#463f35"); ln(c, -42, -100, 42, -100, 2.4, "#6b6255");
  // banner with sword
  ln(c, -32, -112, -32, -96, 2, "#503a22");
  rc(c, -32, -112, 17, 12, "#a32c22");
  ln(c, -24, -110, -24, -102, 1.6, "#efe3c2"); ln(c, -27, -107.4, -21, -107.4, 1.6, "#efe3c2");
  // weapon rack
  ln(c, 30, -6, 38, -26, 2, "#6b4a2c"); ln(c, 38, -6, 30, -26, 2, "#6b4a2c");
  tri(c, 33.4, -27, 35, -27, 34.2, -31, "#cfd6db"); tri(c, 37.4, -27, 39, -27, 38.2, -31, "#cfd6db");
  el(c, 24, -12, 5, 6, "#7d5a2e"); el(c, 24, -12, 1.3, 1.3, "#c9a24a");
  rc(c, -40, -44, 4, 6, "#3f2d18");
}
function bRange(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 54, 16, "rgba(16,20,10,0.28)");
  // palisade back
  for (let i = 0; i < 10; i++) {
    const xx = -44 + i * 9.4;
    rc(c, xx, -72, 8, 40, i % 2 ? "#7d5a2e" : "#8a6a42");
    tri(c, xx, -72, xx + 8, -72, xx + 4, -79, i % 2 ? "#7d5a2e" : "#8a6a42");
  }
  thatch(c, -52, -70, 52, -70, 0, -96, "#c9a24a", "#a5813c");
  ln(c, -50, -70, -50, -26, 3, "#6b4a2c"); ln(c, 50, -70, 50, -26, 3, "#6b4a2c");
  rc(c, -46, -30, 92, 30, "#8a6a42");
  for (let i = 1; i < 4; i++) ln(c, -46, -30 + i * 8, 46, -30 + i * 8, 1, "#75552f");
  // target
  ln(c, 30, 0, 30, -34, 2.4, "#6b4a2c");
  el(c, 30, -40, 11, 11, "#efe3c2"); el(c, 30, -40, 7.6, 7.6, "#a32c22"); el(c, 30, -40, 4.2, 4.2, "#efe3c2"); el(c, 30, -40, 1.6, 1.6, "#a32c22");
  ln(c, 24, -46, 30, -41, 1.4, "#6b4a2c"); ln(c, 36, -45, 31, -40.6, 1.4, "#6b4a2c");
  // bow rack + arrows
  c.strokeStyle = "#5d4426"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-34, -12); c.quadraticCurveTo(-40, -22, -33, -32); c.stroke();
  c.beginPath(); c.moveTo(-26, -12); c.quadraticCurveTo(-32, -22, -25, -32); c.stroke();
  rc(c, -20, -16, 9, 16, "#5d4426");
  c.fillStyle = "#cfd6db";
  for (let i = 0; i < 4; i++) c.fillRect(-18.6 + i * 2, -21, 1.2, 5);
  el(c, 4, -8, 8, 6, "#d9b23e"); ln(c, -3, -9, 11, -9, 1, "#b08c3c");
}
function bStable(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 58, 17, "rgba(16,20,10,0.3)");
  rc(c, -48, -58, 96, 58, "#6b4a2c");
  for (let i = 1; i < 7; i++) ln(c, -48, -58 + i * 8.4, 48, -58 + i * 8.4, 1, "#59401f");
  rc(c, -48, -58, 5, 58, "#59401f"); rc(c, 43, -58, 5, 58, "#59401f");
  rc(c, -20, -44, 40, 44, "#2c2018");
  el(c, 0, -4, 14, 5, "#d9b23e");
  // horse head
  ln(c, 2, -22, 8, -34, 5, "#6b4a2c");
  el(c, 9.5, -35, 5, 3.8, "#6b4a2c");
  tri(c, 6, -41, 8.6, -40, 7, -36.6, "#503a22"); tri(c, 11, -41, 13.4, -39.6, 11.6, -36.2, "#503a22");
  el(c, 11, -35.6, 0.9, 0.9, "#1c1410");
  c.strokeStyle = "#3a2a1a"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0.4, -22); c.quadraticCurveTo(3, -30, 7, -38); c.stroke();
  // roof
  c.fillStyle = "#8a6a42";
  c.beginPath(); c.moveTo(-56, -56); c.lineTo(56, -56); c.lineTo(44, -82); c.lineTo(-44, -82); c.closePath(); c.fill();
  ln(c, -56, -56, 56, -56, 2.4, "#59401f"); ln(c, -44, -82, 44, -82, 2.4, "#a5813c");
  for (let i = 1; i < 5; i++) ln(c, -56 + i * 4, -56 - i * 0, 44 - i * 0, -82, 1, "#75552f");
  // horseshoe sign
  c.strokeStyle = "#9aa4ad"; c.lineWidth = 2.2;
  c.beginPath(); c.arc(-34, -46, 5, Math.PI * 0.15, Math.PI * 0.85, true); c.stroke();
  // trough
  rc(c, 28, -12, 24, 9, "#57606a"); rc(c, 30, -10, 20, 4.6, "#3a7288");
  ln(c, 30, -3, 30, 0, 2, "#463f35"); ln(c, 50, -3, 50, 0, 2, "#463f35");
}
function bTower(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 30, 11, "rgba(16,20,10,0.3)");
  stones(c, -15, -58, 30, 58, "#93897a", "#7c7365", "#a89e8e");
  rc(c, -7, -18, 14, 18, "#4a3420");
  ln(c, -7, -9, 7, -9, 1.6, "#33251a");
  rc(c, -21, -76, 42, 18, "#9c9284");
  for (let i = 0; i < 5; i++) rc(c, -21 + i * 9, -83, 6, 8, "#9c9284");
  ln(c, -21, -76, 21, -76, 2, "#6b6255");
  rc(c, -3, -68, 2.6, 9, "#2c2018"); rc(c, 2, -50, 2.6, 9, "#2c2018");
  ln(c, 0, -104, 0, -82, 2, "#503a22");
  el(c, 0, -105, 1.5, 1.5, "#e0aa3e");
}
function bBlacksmith(c: CanvasRenderingContext2D) {
  el(c, 0, 2, 50, 16, "rgba(16,20,10,0.3)");
  // stone base + timber walls
  stones(c, -42, -26, 84, 26, "#7c7365", "#685f52", "#8f8578");
  rc(c, -42, -62, 84, 36, "#5d4226");
  for (let i = 1; i < 5; i++) ln(c, -42, -62 + i * 7.4, 42, -62 + i * 7.4, 1, "#4c3418");
  ln(c, -42, -62, -42, 0, 3, "#3c2a16"); ln(c, 42, -62, 42, 0, 3, "#3c2a16");
  // big roof
  thatch(c, -52, -62, 52, -62, 0, -96, "#4a4038", "#38302a");
  // chimney
  stones(c, 20, -118, 15, 30, "#8f8578", "#7c7365", "#a89e8e");
  rc(c, 18, -122, 19, 5, "#6b6255");
  // forge mouth (front-left)
  rc(c, -36, -30, 24, 30, "#241a10");
  el(c, -24, -8, 9, 5, "#c23b2e");
  el(c, -24, -9, 6, 4, "#e08030");
  el(c, -24, -10, 3.4, 2.6, "#ffd27a");
  // door
  rc(c, 6, -30, 20, 30, "#4a3420");
  ln(c, 6, -15, 26, -15, 1.4, "#33251a");
  el(c, 22, -14, 1.4, 1.4, "#c9a86a");
  // anvil out front
  rc(c, -10, -4, 20, 4, "#3d3f45");
  rc(c, -6, -10, 12, 6, "#4c4f57");
  ln(c, -12, -10, 12, -10, 2.4, "#5c5f68");
  el(c, -13, -10, 3, 2, "#5c5f68");
  // barrel of coal
  el(c, 32, -6, 8, 8, "#4c3418");
  el(c, 32, -9, 6, 3.4, "#241a10");
}

// ================= dynamic flourishes =================
function pennant(c: CanvasRenderingContext2D, x: number, y: number, color: string, T: number, seed: number, len = 14) {
  const wv = Math.sin(T * 5.5 + seed) * 2.6;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + len * 0.5, y + 1.5 + wv * 0.4, x + len, y + 2.5 + wv);
  c.lineTo(x + len * 0.82, y + 4.6 + wv * 0.8);
  c.quadraticCurveTo(x + len * 0.4, y + 4.2 + wv * 0.3, x, y + 6.4);
  c.closePath(); c.fill();
}
function torch(c: CanvasRenderingContext2D, x: number, y: number, T: number, seed: number) {
  const f = 3.4 + Math.sin(T * 16 + seed) * 1.1;
  const gr = c.createRadialGradient(x, y - 5, 1, x, y - 5, 17);
  gr.addColorStop(0, "rgba(255,190,90,0.42)");
  gr.addColorStop(1, "rgba(255,150,50,0)");
  c.fillStyle = gr; c.beginPath(); c.arc(x, y - 5, 17, 0, TAU); c.fill();
  el(c, x, y - 6, f * 0.55, f, "#e08030");
  el(c, x, y - 5.2, f * 0.28, f * 0.55, "#ffe08a");
}
function campfire(c: CanvasRenderingContext2D, x: number, y: number, T: number, seed: number) {
  const gr = c.createRadialGradient(x, y - 4, 2, x, y - 4, 36);
  gr.addColorStop(0, "rgba(255,170,60,0.34)");
  gr.addColorStop(1, "rgba(255,120,30,0)");
  c.fillStyle = gr; c.beginPath(); c.arc(x, y - 4, 36, 0, TAU); c.fill();
  for (let i = 0; i < 3; i++) {
    const hgt = 11 + Math.sin(T * 12 + seed + i * 2.1) * 3 + i * 1.5;
    const wdt = 4.6 - i;
    c.fillStyle = i === 0 ? "#e06a1e" : i === 1 ? "#f6a032" : "#ffe08a";
    c.beginPath();
    c.moveTo(x - wdt + i, y);
    c.quadraticCurveTo(x - wdt, y - hgt * 0.6, x + Math.sin(T * 15 + i + seed) * 2, y - hgt);
    c.quadraticCurveTo(x + wdt, y - hgt * 0.6, x + wdt - i, y);
    c.closePath(); c.fill();
  }
  for (let i = 0; i < 3; i++) {
    const ph = (T * 0.9 + pr(seed + i * 3)) % 1;
    const ex = x + Math.sin(T * 3 + i * 2 + seed) * 6;
    c.fillStyle = `rgba(255,180,80,${0.7 * (1 - ph)})`;
    c.fillRect(ex, y - 8 - ph * 26, 1.6, 1.6);
  }
}

// anchors in sprite-local logical coords (origin = footprint center at base)
const FLAGS: Partial<Record<BuildingType, [number, number, string][]>> = {
  keep: [[-46, -128, "#e0aa3e"], [46, -128, "#a32c22"]],
  tower: [[0, -102, "#e0aa3e"]],
};
const TORCHES: Partial<Record<BuildingType, [number, number][]>> = {
  keep: [[-25, -40], [25, -40]],
  barracks: [[-38, -42]],
};

// ================= main draw =================
export function drawWorld(g: Game) {
  const c = g.ctx;
  const T = g.time;
  const z = g.cam.zoom;
  c.save();
  c.fillStyle = "#171310";
  c.fillRect(0, 0, g.cssW, g.cssH);
  const shx = (Math.random() - 0.5) * g.shake;
  const shy = (Math.random() - 0.5) * g.shake;
  c.translate(g.cssW / 2, g.cssH / 2);
  c.scale(z, z);
  c.translate(-g.cam.x + shx, -g.cam.y + shy);
  const vw = g.cssW / z, vh = g.cssH / z;
  const x0 = g.cam.x - vw / 2 - 80, x1 = g.cam.x + vw / 2 + 80;
  const y0 = g.cam.y - vh / 2 - 80, y1 = g.cam.y + vh / 2 + 80;
  const inView = (x: number, y: number, p: number) => x > x0 - p && x < x1 + p && y > y0 - p && y < y1 + p;

  c.drawImage(getTerrain(), 0, 0);

  // water life
  for (const w of WATER) {
    if (!inView(w.x, w.y, w.r + 60)) continue;
    for (let i = 0; i < 3; i++) {
      const ph = (T * 0.35 + i / 3) % 1;
      const rx = w.x + (pr(i * 7 + w.x) - 0.5) * w.r;
      const ry = w.y + (pr(i * 13 + w.y) - 0.5) * w.r * 0.55;
      c.strokeStyle = `rgba(210,235,240,${0.22 * (1 - ph)})`;
      c.lineWidth = 1.2;
      c.beginPath(); c.ellipse(rx, ry, 4 + ph * 17, (4 + ph * 17) * 0.45, 0, 0, TAU); c.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const sx = w.x + (pr(i * 31 + w.x) - 0.5) * w.r * 1.2;
      const sy = w.y + (pr(i * 57 + w.y) - 0.5) * w.r * 0.6;
      const a = 0.1 + 0.1 * Math.sin(T * 2 + i * 1.7);
      if (a <= 0) continue;
      c.strokeStyle = `rgba(230,245,250,${a})`;
      c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(sx - 5, sy); c.lineTo(sx + 5, sy); c.stroke();
    }
  }
  // campfires
  for (let i = 0; i < RAID_CAMPS.length; i++) {
    const cp = RAID_CAMPS[i];
    if (inView(cp.x, cp.y, 140)) campfire(c, cp.x + 6, cp.y + 5, T, i * 5 + 2);
  }

  drawNodes(g, x0, x1, y0, y1);

  // depth-sorted buildings + units
  type D = { y: number; f: () => void };
  const ds: D[] = [];
  for (const b of g.buildings) {
    if (!inView(b.x, b.y, Math.max(b.w, b.h) + 120)) continue;
    const yy = b.y + b.h / 2;
    ds.push({ y: yy, f: () => drawBuilding(g, b) });
  }
  for (const u of g.units) {
    if (u.dead || !inView(u.x, u.y, 80)) continue;
    ds.push({ y: u.y + 9, f: () => drawUnit(g, u) });
  }
  ds.sort((a, b) => a.y - b.y);
  for (const d of ds) d.f();

  // command routes for the selected soldiers
  if (g.selUnits.length) {
    const selSet = new Set(g.selUnits);
    for (const u of g.units) {
      if (u.dead || !selSet.has(u.id)) continue;
      if (u.order === "patrol" && u.patrol.length > 0) {
        c.strokeStyle = "rgba(159,212,232,0.55)";
        c.lineWidth = 1.4; c.setLineDash([7, 6]);
        c.beginPath(); c.moveTo(u.x, u.y);
        for (const p of u.patrol) c.lineTo(p.x, p.y);
        c.closePath(); c.stroke(); c.setLineDash([]);
        for (const p of u.patrol) {
          c.fillStyle = "rgba(159,212,232,0.9)";
          c.save(); c.translate(p.x, p.y - 6); c.rotate(Math.PI / 4); c.fillRect(-3, -3, 6, 6); c.restore();
        }
      } else if (u.waypoints.length) {
        c.strokeStyle = "rgba(246,212,136,0.45)";
        c.lineWidth = 1.4; c.setLineDash([6, 6]);
        c.beginPath(); c.moveTo(u.x, u.y);
        for (const p of u.waypoints) c.lineTo(p.x, p.y);
        c.stroke(); c.setLineDash([]);
        const last = u.waypoints[u.waypoints.length - 1];
        ln(c, last.x, last.y - 15, last.x, last.y, 1.6, "#8a6a3a");
        pennant(c, last.x, last.y - 15, "#f6d488", T, u.id, 10);
      }
    }
  }

  drawProjectiles(g);
  drawParticles(g);
  drawTexts(g);
  drawOverlays(g, T);
  drawAir(g, T);

  // tutorial focus marker
  const tf = g.tutFocus;
  if (tf) {
    const p = 0.5 + 0.5 * Math.sin(T * 4.2);
    c.strokeStyle = `rgba(246,212,136,${0.5 + 0.4 * p})`;
    c.lineWidth = 3;
    c.setLineDash([10, 7]);
    c.lineDashOffset = -T * 30;
    c.beginPath(); c.arc(tf.x, tf.y, tf.r + p * 6, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "rgba(246,212,136,0.4)";
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(tf.x, tf.y, tf.r * 0.62, 0, TAU); c.stroke();
    const cy = tf.y - tf.r - 16 - p * 6;
    tri(c, tf.x - 8, cy - 10, tf.x + 8, cy - 10, tf.x, cy, "#f6d488");
    tri(c, tf.x - 8, cy - 13.5, tf.x + 8, cy - 13.5, tf.x, cy - 3.5, "rgba(246,212,136,0.45)");
  }

  c.restore();

  // ----- screen-space -----
  if (g.redFlash > 0) {
    c.fillStyle = `rgba(194,59,46,${Math.min(0.3, g.redFlash * 0.22)})`;
    c.fillRect(0, 0, g.cssW, g.cssH);
  }
  if (g.phase === "raid" && g.state !== "menu") {
    c.fillStyle = "rgba(16,10,34,0.12)";
    c.fillRect(0, 0, g.cssW, g.cssH);
    const pulse = 0.055 + 0.035 * Math.sin(T * 3);
    let gr = c.createLinearGradient(0, 0, 0, 110);
    gr.addColorStop(0, `rgba(160,30,20,${pulse})`); gr.addColorStop(1, "rgba(160,30,20,0)");
    c.fillStyle = gr; c.fillRect(0, 0, g.cssW, 110);
    gr = c.createLinearGradient(0, g.cssH, 0, g.cssH - 110);
    gr.addColorStop(0, `rgba(160,30,20,${pulse})`); gr.addColorStop(1, "rgba(160,30,20,0)");
    c.fillStyle = gr; c.fillRect(0, g.cssH - 110, g.cssW, 110);
  }
  // vignette
  const vg = c.createRadialGradient(g.cssW / 2, g.cssH / 2, Math.min(g.cssW, g.cssH) * 0.36, g.cssW / 2, g.cssH / 2, Math.max(g.cssW, g.cssH) * 0.72);
  vg.addColorStop(0, "rgba(8,6,4,0)");
  vg.addColorStop(1, "rgba(8,6,4,0.42)");
  c.fillStyle = vg; c.fillRect(0, 0, g.cssW, g.cssH);
  // drag rect
  const dr = g.dragRect;
  if (dr) {
    const rx = Math.min(dr.x0, dr.x1), ry = Math.min(dr.y0, dr.y1);
    c.fillStyle = "rgba(246,212,136,0.1)";
    c.fillRect(rx, ry, Math.abs(dr.x1 - dr.x0), Math.abs(dr.y1 - dr.y0));
    c.strokeStyle = "#f6d488"; c.lineWidth = 1.2; c.setLineDash([5, 4]);
    c.strokeRect(rx, ry, Math.abs(dr.x1 - dr.x0), Math.abs(dr.y1 - dr.y0));
    c.setLineDash([]);
  }
}

function drawNodes(g: Game, x0: number, x1: number, y0: number, y1: number) {
  const c = g.ctx;
  const T = g.time;
  for (const n of g.nodes) {
    if (n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1) continue;
    if (n.kind === "tree") drawTree(c, n, T);
    else if (n.kind === "rock") {
      el(c, n.x, n.y + 7, n.r * 0.9, n.r * 0.4, "rgba(14,18,10,0.28)");
      const s = rockSprite();
      c.drawImage(s, n.x - 22, n.y + 7 - 30, 44, 34);
    } else {
      el(c, n.x, n.y + 7, n.r * 0.95, n.r * 0.42, "rgba(14,18,10,0.3)");
      const s = mineSprite();
      c.drawImage(s, n.x - 24, n.y + 7 - 34, 48, 38);
      for (let i = 0; i < 3; i++) {
        const a = T * 1.4 + i * 2.1 + n.seed;
        const gx = n.x + Math.cos(a) * 9, gy = n.y - 8 + Math.sin(a * 1.3) * 6;
        const al = 0.4 + 0.4 * Math.sin(T * 3 + i * 2 + n.seed);
        if (al <= 0) continue;
        c.fillStyle = `rgba(246,212,136,${al})`;
        c.fillRect(gx, gy, 2, 2);
      }
    }
  }
}
function drawTree(c: CanvasRenderingContext2D, n: ResNode, T: number) {
  const frac = n.amount / n.max;
  el(c, n.x, n.y + 8, 13 * (0.5 + 0.5 * frac), 5 * (0.5 + 0.5 * frac), "rgba(14,18,10,0.3)");
  if (frac < 0.16) {
    const s = stumpSprite();
    c.drawImage(s, n.x - 11, n.y + 8 - 13, 22, 15);
    return;
  }
  const s = 0.55 + 0.45 * frac;
  const sway = Math.sin(T * 1.3 + n.seed) * 0.035;
  const spr = pr(n.seed) < 0.55 ? oakSprite() : pineSprite();
  c.save();
  c.translate(n.x, n.y + 8);
  c.rotate(sway);
  c.scale(s, s);
  c.drawImage(spr, -30, -66, 60, 70);
  c.restore();
}
let oakCv: HTMLCanvasElement | null = null, pineCv: HTMLCanvasElement | null = null, rockCv: HTMLCanvasElement | null = null, mineCv: HTMLCanvasElement | null = null, stumpCv: HTMLCanvasElement | null = null;
function oakSprite(): HTMLCanvasElement {
  if (oakCv) return oakCv;
  oakCv = bake(60, 70, (c) => {
    c.save(); c.translate(30, 62);
    ln(c, 0, 0, 0, -22, 5, "#5d4426");
    ln(c, 0, -14, -8, -26, 3, "#5d4426");
    ln(c, 0, -16, 8, -27, 3, "#5d4426");
    el(c, 0, -36, 19, 15, "#3c5f2e");
    el(c, -11, -30, 10, 9, "#47703a");
    el(c, 11, -31, 10, 9, "#47703a");
    el(c, 0, -44, 13, 10, "#527f41");
    el(c, -4, -40, 7, 5, "#679350");
    el(c, 7, -35, 4, 3, "#679350");
    c.restore();
  });
  return oakCv;
}
function pineSprite(): HTMLCanvasElement {
  if (pineCv) return pineCv;
  pineCv = bake(60, 70, (c) => {
    c.save(); c.translate(30, 62);
    ln(c, 0, 0, 0, -16, 4.4, "#5d4426");
    tri(c, -15, -14, 15, -14, 0, -36, "#2f5230");
    tri(c, -12, -26, 12, -26, 0, -46, "#3c6a3a");
    tri(c, -9, -37, 9, -37, 0, -55, "#4a7d44");
    ln(c, -15, -14, 15, -14, 1.4, "#274527");
    ln(c, -12, -26, 12, -26, 1.2, "#315a31");
    c.restore();
  });
  return pineCv;
}
function rockSprite(): HTMLCanvasElement {
  if (rockCv) return rockCv;
  rockCv = bake(44, 34, (c) => {
    c.save(); c.translate(22, 27);
    c.fillStyle = "#8f8a7c";
    c.beginPath(); c.moveTo(-16, 0); c.lineTo(-13, -12); c.lineTo(-2, -17); c.lineTo(11, -13); c.lineTo(16, -2); c.lineTo(12, 0); c.closePath(); c.fill();
    c.fillStyle = "#a8a396";
    c.beginPath(); c.moveTo(-13, -12); c.lineTo(-2, -17); c.lineTo(4, -10); c.lineTo(-8, -6); c.closePath(); c.fill();
    c.fillStyle = "#767166";
    c.beginPath(); c.moveTo(11, -13); c.lineTo(16, -2); c.lineTo(12, 0); c.lineTo(4, -3); c.closePath(); c.fill();
    ln(c, -16, 0, 12, 0, 1.6, "#5c574e");
    el(c, -4, -14, 1.4, 1, "#c4bfb2");
    c.restore();
  });
  return rockCv;
}
function mineSprite(): HTMLCanvasElement {
  if (mineCv) return mineCv;
  mineCv = bake(48, 38, (c) => {
    c.save(); c.translate(24, 31);
    c.fillStyle = "#6e675c";
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(-14, -14); c.lineTo(0, -20); c.lineTo(14, -13); c.lineTo(18, 0); c.closePath(); c.fill();
    c.fillStyle = "#837c6e";
    c.beginPath(); c.moveTo(-14, -14); c.lineTo(0, -20); c.lineTo(6, -11); c.lineTo(-8, -7); c.closePath(); c.fill();
    el(c, -7, -8, 3, 2.4, "#e0aa3e"); el(c, 3, -13, 2.6, 2, "#f6d488"); el(c, 8, -4, 2.6, 2.2, "#e0aa3e"); el(c, -2, -2, 2.2, 1.8, "#c9962e");
    el(c, -7, -8.6, 1, 0.7, "#ffe9b0");
    c.restore();
  });
  return mineCv;
}
function stumpSprite(): HTMLCanvasElement {
  if (stumpCv) return stumpCv;
  stumpCv = bake(22, 15, (c) => {
    c.save(); c.translate(11, 12);
    rc(c, -6, -8, 12, 8, "#5d4426");
    el(c, 0, -8, 6, 2.6, "#a5813c");
    c.strokeStyle = "#7d5a2e"; c.lineWidth = 0.8;
    c.beginPath(); c.ellipse(0, -8, 3.6, 1.5, 0, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(0, -8, 1.6, 0.7, 0, 0, TAU); c.stroke();
    c.restore();
  });
  return stumpCv;
}

function drawBuilding(g: Game, b: Building) {
  const c = g.ctx;
  const T = g.time;
  const d = BUILDINGS[b.type];
  const W = d.w + PX * 2, H = d.h + PT + PB;
  const dx = b.x - W / 2;
  const dy = b.y + b.h / 2 + PB - H;
  const spr = bldSprite(b.type);

  if (!b.built) {
    // construction site
    c.strokeStyle = "rgba(246,212,136,0.5)"; c.lineWidth = 1.4; c.setLineDash([6, 5]);
    c.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    c.setLineDash([]);
    for (const [px, py] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      ln(c, b.x + px * b.w * 0.48, b.y + py * b.h * 0.48, b.x + px * b.w * 0.48, b.y + py * b.h * 0.48 - 10, 2.4, "#7d5a2e");
    }
    c.globalAlpha = 0.22 + b.progress * 0.5;
    c.drawImage(spr, dx, dy, W, H);
    c.globalAlpha = 1;
    // lumber pile
    for (let i = 0; i < 3; i++) rc(c, b.x - b.w * 0.42 + i * 2, b.y + b.h * 0.28 - i * 3.4, 22, 3.4, i % 2 ? "#8a6a42" : "#75552f");
    const bw = b.w * 0.8;
    rc(c, b.x - bw / 2 - 1, b.y - b.h / 2 - 14, bw + 2, 6, "rgba(10,8,5,0.7)");
    rc(c, b.x - bw / 2, b.y - b.h / 2 - 13, bw * b.progress, 4, "#e0aa3e");
    return;
  }

  c.drawImage(spr, dx, dy, W, H);

  // living details (sprite local origin sits at footprint-center base: world = b.x+lx, b.y + b.h/2 + ly)
  const flags = FLAGS[b.type];
  if (flags) for (let i = 0; i < flags.length; i++) pennant(c, b.x + flags[i][0], b.y + b.h / 2 + flags[i][1], flags[i][2], T, b.id + i);
  const torches = TORCHES[b.type];
  if (torches) for (let i = 0; i < torches.length; i++) torch(c, b.x + torches[i][0], b.y + b.h / 2 + torches[i][1], T, b.id * 3 + i);

  // forge glow
  if (b.type === "blacksmith") {
    const fx = b.x - 24, fy = b.y + b.h / 2 - 10;
    const fl = 0.4 + 0.2 * Math.sin(T * 13 + b.id) + 0.1 * Math.sin(T * 29 + b.id * 2);
    const gr = c.createRadialGradient(fx, fy, 2, fx, fy, 34);
    gr.addColorStop(0, `rgba(255,170,60,${fl})`);
    gr.addColorStop(1, "rgba(255,120,30,0)");
    c.fillStyle = gr;
    c.beginPath(); c.arc(fx, fy, 34, 0, TAU); c.fill();
  }

  // burning glow
  const frac = b.hp / b.maxHp;
  if (frac < 0.45) {
    const fl = 0.16 + 0.1 * Math.sin(T * 11 + b.id);
    const gr = c.createRadialGradient(b.x, b.y - 10, 4, b.x, b.y - 10, Math.max(b.w, b.h) * 0.7);
    gr.addColorStop(0, `rgba(255,140,40,${fl})`);
    gr.addColorStop(1, "rgba(255,100,20,0)");
    c.fillStyle = gr;
    c.beginPath(); c.arc(b.x, b.y - 10, Math.max(b.w, b.h) * 0.7, 0, TAU); c.fill();
  }
  // hit flash
  if (b.flash > 0) {
    c.globalAlpha = Math.min(0.6, b.flash * 5);
    c.fillStyle = "#ffffff";
    c.fillRect(b.x - b.w / 2, b.y - b.h / 2 - b.h * 0.5, b.w, b.h * 1.4);
    c.globalAlpha = 1;
  }
  // hp bar
  if (b.hp < b.maxHp) {
    const bw = b.w * 0.8;
    rc(c, b.x - bw / 2 - 1, b.y - b.h / 2 - 14, bw + 2, 6, "rgba(10,8,5,0.7)");
    rc(c, b.x - bw / 2, b.y - b.h / 2 - 13, bw * Math.max(0, frac), 4, frac > 0.35 ? "#7fae4f" : "#c23b2e");
  }
}

function drawUnit(g: Game, u: Unit) {
  const c = g.ctx;
  const T = g.time;
  const moving = u.hasMove;
  const bob = moving ? Math.sin(T * 11 + u.id) * 1.6 : Math.sin(T * 2.6 + u.id) * 0.6;
  c.fillStyle = "rgba(12,14,8,0.28)";
  c.beginPath(); c.ellipse(u.x, u.y + 9, u.r * 1.15, u.r * 0.48, 0, 0, TAU); c.fill();
  if (u.buffT > 0) {
    const a = 0.2 + 0.12 * Math.sin(T * 8 + u.id);
    const gr = c.createRadialGradient(u.x, u.y + 4, 2, u.x, u.y + 4, u.r + 14);
    gr.addColorStop(0, `rgba(246,212,136,${a})`);
    gr.addColorStop(1, "rgba(246,212,136,0)");
    c.fillStyle = gr;
    c.beginPath(); c.arc(u.x, u.y + 4, u.r + 14, 0, TAU); c.fill();
  }
  if (u === g.hero) {
    c.strokeStyle = "rgba(246,212,136,0.85)"; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(u.x, u.y + 9, u.r + 5, (u.r + 5) * 0.42, 0, 0, TAU); c.stroke();
  }
  const spr = unitSprite(u.type);
  const flip = Math.cos(u.dir) < 0;
  c.save();
  c.translate(u.x, u.y + bob);
  if (flip) c.scale(-1, 1);
  c.drawImage(spr, -UCW / 2, 9 - 46, UCW, UCH);
  c.restore();
  // carrying bundle
  if (u.carrying > 0 && u.carryKind) {
    const bx = u.x - 8, by = u.y - 24 + bob;
    if (u.carryKind === "wood") { ln(c, bx - 3, by + 3, bx + 5, by - 3, 3, "#8a6a42"); ln(c, bx - 3, by + 6, bx + 5, by, 3, "#75552f"); }
    else if (u.carryKind === "stone") el(c, bx + 1, by + 2, 4.4, 3.6, "#9a938a");
    else { el(c, bx + 1, by + 2, 4.2, 3.8, "#c9a24a"); el(c, bx + 1, by + 0.6, 2, 1.4, "#e0aa3e"); }
  }
  // hurt flash
  if (u.hurtT > 0) {
    c.globalAlpha = Math.min(0.7, u.hurtT * 4.6);
    c.fillStyle = "#ff6050";
    c.beginPath(); c.arc(u.x, u.y - 4, u.r + 3, 0, TAU); c.fill();
    c.globalAlpha = 1;
  }
  // hp bar (player folk + the Warlord boss)
  if (u.hp < u.maxHp && (u.side === 0 || u.type === "warlord")) {
    const boss = u.type === "warlord";
    const bw = boss ? 64 : u.r * 2.4;
    const by = u.y - u.r - (boss ? 30 : 18);
    rc(c, u.x - bw / 2 - 0.5, by, bw + 1, boss ? 6 : 4, "rgba(10,8,5,0.7)");
    const f = Math.max(0, u.hp / u.maxHp);
    rc(c, u.x - bw / 2, by + 0.6, bw * f, boss ? 4.8 : 2.8, boss ? "#c23b2e" : f > 0.35 ? "#7fae4f" : "#c23b2e");
    if (boss) {
      c.font = "700 10px Alegreya, Georgia, serif";
      c.textAlign = "center";
      c.fillStyle = "#ff8a70";
      c.fillText("BANDIT WARLORD", u.x, by - 3);
    }
  }
}

function drawProjectiles(g: Game) {
  const c = g.ctx;
  for (const p of g.projs) {
    const ang = Math.atan2(p.vy, p.vx);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(ang);
    c.strokeStyle = "rgba(216,198,154,0.4)"; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-17, 0); c.lineTo(-6, 0); c.stroke();
    c.strokeStyle = "#d8c69a"; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(-7, 0); c.lineTo(5, 0); c.stroke();
    c.fillStyle = "#e8e8e8";
    c.beginPath(); c.moveTo(9, 0); c.lineTo(3.6, -2.4); c.lineTo(3.6, 2.4); c.closePath(); c.fill();
    c.strokeStyle = "#a32c22"; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-7, -2); c.lineTo(-5, 0); c.lineTo(-7, 2); c.stroke();
    c.restore();
  }
}

function drawParticles(g: Game) {
  const c = g.ctx;
  for (const p of g.parts) {
    const f = Math.max(0, p.life / p.max);
    if (p.kind === "dot") {
      c.globalAlpha = f;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill();
    } else if (p.kind === "spark") {
      c.globalAlpha = f;
      c.strokeStyle = p.color; c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(p.x - p.size, p.y); c.lineTo(p.x + p.size, p.y);
      c.moveTo(p.x, p.y - p.size); c.lineTo(p.x, p.y + p.size);
      c.stroke();
    } else if (p.kind === "chip") {
      c.globalAlpha = f;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.x * 0.13 + p.y * 0.07);
      c.fillStyle = p.color;
      c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      c.restore();
    } else if (p.kind === "smoke") {
      c.globalAlpha = f * 0.32;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * (1 + (1 - f) * 2.1), 0, TAU); c.fill();
    } else if (p.kind === "ring") {
      const prog = 1 - f;
      c.globalAlpha = f * 0.9;
      c.strokeStyle = p.color; c.lineWidth = 1.5 + 3 * f;
      c.beginPath(); c.arc(p.x, p.y, Math.max(1, p.size * prog), 0, TAU); c.stroke();
    } else if (p.kind === "slash") {
      c.globalAlpha = f;
      c.strokeStyle = p.color; c.lineWidth = 2.6;
      c.beginPath(); c.arc(p.x, p.y, p.size * 0.5, p.vx - 0.95, p.vx + 0.95); c.stroke();
    }
    c.globalAlpha = 1;
  }
}

function drawTexts(g: Game) {
  const c = g.ctx;
  c.textAlign = "center";
  for (const t of g.texts) {
    const a = Math.max(0, t.life / t.max);
    c.globalAlpha = a;
    c.font = `700 ${t.size}px Alegreya, Georgia, serif`;
    c.lineWidth = 3;
    c.strokeStyle = "rgba(20,14,8,0.85)";
    c.strokeText(t.text, t.x, t.y);
    c.fillStyle = t.color;
    c.fillText(t.text, t.x, t.y);
  }
  c.globalAlpha = 1;
}

function drawOverlays(g: Game, T: number) {
  const c = g.ctx;
  const running = g.state === "running";
  // selected units
  if (running && g.selUnits.length) {
    c.strokeStyle = "#f6d488"; c.lineWidth = 1.6;
    c.setLineDash([5, 4]);
    c.lineDashOffset = -T * 22;
    for (const id of g.selUnits) {
      const u = g.units.find((x) => x.id === id);
      if (!u || u.dead) continue;
      c.beginPath(); c.ellipse(u.x, u.y + 6, u.r + 5, (u.r + 5) * 0.45, 0, 0, TAU); c.stroke();
    }
    c.setLineDash([]);
  }
  // selected building
  if (running && g.selBld !== null) {
    const b = g.buildings.find((x) => x.id === g.selBld);
    if (b) {
      c.strokeStyle = "#f6d488"; c.lineWidth = 1.6;
      c.setLineDash([7, 5]);
      c.lineDashOffset = -T * 22;
      c.strokeRect(b.x - b.w / 2 - 4, b.y - b.h / 2 - 4, b.w + 8, b.h + 8);
      c.setLineDash([]);
      const L = 9;
      c.lineWidth = 2.6;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const cx = b.x + sx * (b.w / 2 + 4), cy = b.y + sy * (b.h / 2 + 4);
        c.beginPath();
        c.moveTo(cx, cy - sy * L); c.lineTo(cx, cy); c.lineTo(cx - sx * L, cy);
        c.stroke();
      }
    }
  }
  // placement ghost
  if (running && g.placement) {
    const d = BUILDINGS[g.placement];
    const gh = g.placementGhost;
    if (gh) {
      const spr = bldSprite(g.placement);
      const W = d.w + PX * 2, H = d.h + PT + PB;
      c.globalAlpha = 0.55;
      c.drawImage(spr, gh.x - W / 2, gh.y + d.h / 2 + PB - H, W, H);
      c.globalAlpha = 1;
      const col = gh.valid ? "rgba(143,206,106," : "rgba(224,96,72,";
      c.fillStyle = col + "0.16)";
      c.fillRect(gh.x - d.w / 2, gh.y - d.h / 2, d.w, d.h);
      c.strokeStyle = col + "0.95)"; c.lineWidth = 1.8;
      c.strokeRect(gh.x - d.w / 2, gh.y - d.h / 2, d.w, d.h);
      if (g.placement === "tower") {
        c.strokeStyle = "rgba(246,212,136,0.4)";
        c.setLineDash([8, 7]);
        c.beginPath(); c.arc(gh.x, gh.y, TOWER.range, 0, TAU); c.stroke();
        c.setLineDash([]);
      }
    }
  }
  // raid spawn warnings
  if (g.phase === "raid" && g.pending.length > 0) {
    for (let i = 0; i < RAID_CAMPS.length; i++) {
      const cp = RAID_CAMPS[i];
      const pulse = 0.4 + 0.25 * Math.sin(T * 5 + i);
      c.strokeStyle = `rgba(224,96,72,${pulse})`;
      c.lineWidth = 2.4;
      c.beginPath(); c.arc(cp.x, cp.y, 88 + Math.sin(T * 5 + i) * 7, 0, TAU); c.stroke();
    }
  }
}

function drawAir(g: Game, T: number) {
  const c = g.ctx;
  // dust motes
  for (let i = 0; i < 16; i++) {
    const mx = (pr(i * 3.7) * WORLD_W + T * (6 + pr(i) * 8)) % WORLD_W;
    const my = pr(i * 9.1) * WORLD_H + Math.sin(T * 0.5 + i) * 26;
    const a = 0.08 + 0.07 * Math.sin(T * 1.3 + i * 2);
    if (a <= 0) continue;
    c.fillStyle = `rgba(246,230,184,${a})`;
    c.fillRect(mx, my, 1.6, 1.6);
  }
  // crows
  for (let i = 0; i < 4; i++) {
    const sp = 26 + i * 7;
    const x = ((T * sp + i * 700) % (WORLD_W + 500)) - 250;
    const y = 170 + i * 330 + Math.sin(T * 0.5 + i * 2) * 90;
    const flap = Math.sin(T * 9 + i * 2.2) * 0.9;
    c.fillStyle = "rgba(10,12,8,0.12)";
    c.beginPath(); c.ellipse(x + 16, y + 64, 8, 3, 0, 0, TAU); c.fill();
    c.strokeStyle = "#1c1a18"; c.lineWidth = 2; c.lineCap = "round";
    c.beginPath();
    c.moveTo(x - 8, y - flap * 5);
    c.quadraticCurveTo(x - 3, y + 2 - flap * 2, x, y);
    c.quadraticCurveTo(x + 3, y + 2 - flap * 2, x + 8, y - flap * 5);
    c.stroke();
  }
}

// ================= minimap =================
export function drawMinimap(g: Game) {
  const m = g.mmCtx;
  if (!m || !g.mm) return;
  const w = g.mm.clientWidth || 160, h = g.mm.clientHeight || 104;
  const sx = w / WORLD_W, sy = h / WORLD_H;
  m.fillStyle = "#26301d";
  m.fillRect(0, 0, w, h);
  m.drawImage(getTerrain(), 0, 0, w, h);
  m.fillStyle = "rgba(12,14,8,0.28)";
  m.fillRect(0, 0, w, h);
  const T = g.time;
  for (const b of g.buildings) {
    m.fillStyle = b.side === 0 ? "#f6d488" : "#e06048";
    m.fillRect(b.x * sx - 1.6, b.y * sy - 1.6, 3.2, 3.2);
  }
  for (const u of g.units) {
    if (u.dead) continue;
    m.fillStyle = u.side === 1 ? "#e06048" : u.type === "villager" ? "#cbbc92" : "#e0aa3e";
    const s = u === g.hero ? 2.6 : 1.5;
    m.fillRect(u.x * sx - s / 2, u.y * sy - s / 2, s, s);
  }
  if (g.phase === "raid" && g.pending.length) {
    for (const cp of RAID_CAMPS) {
      m.strokeStyle = `rgba(224,96,72,${0.5 + 0.4 * Math.sin(T * 5)})`;
      m.lineWidth = 1;
      m.beginPath(); m.arc(cp.x * sx, cp.y * sy, 5, 0, TAU); m.stroke();
    }
  }
  const vw = (g.cssW / g.cam.zoom) * sx, vh = (g.cssH / g.cam.zoom) * sy;
  m.strokeStyle = "rgba(246,212,136,0.9)";
  m.lineWidth = 1;
  m.strokeRect(g.cam.x * sx - vw / 2, g.cam.y * sy - vh / 2, vw, vh);
}
