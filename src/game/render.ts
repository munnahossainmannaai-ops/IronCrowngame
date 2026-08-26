// ---------- Ironcrown: canvas renderer ----------
import { WORLD_W, WORLD_H, BUILDINGS, UNITS, RAID_CAMPS, WATER } from "./data";
import type { Game, Unit, Building, ResNode } from "./engine";

// ---- static terrain (built once) ----
const T_SCALE = 0.5;
let terrain: HTMLCanvasElement | null = null;

function buildTerrain(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = WORLD_W * T_SCALE;
  c.height = WORLD_H * T_SCALE;
  const g = c.getContext("2d")!;
  g.scale(T_SCALE, T_SCALE);

  g.fillStyle = "#44603a";
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // mottled grass
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * WORLD_W, y = Math.random() * WORLD_H;
    const r = 6 + Math.random() * 26;
    const pick = Math.random();
    g.fillStyle = pick < 0.4 ? "#3e5835" : pick < 0.75 ? "#4c6a41" : "#55744a";
    g.globalAlpha = 0.25 + Math.random() * 0.3;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // dirt clearing around the keep
  const clearing = g.createRadialGradient(760, 820, 60, 760, 820, 300);
  clearing.addColorStop(0, "rgba(122,102,71,0.85)");
  clearing.addColorStop(0.7, "rgba(122,102,71,0.35)");
  clearing.addColorStop(1, "rgba(122,102,71,0)");
  g.fillStyle = clearing;
  g.fillRect(460, 520, 600, 600);

  // dirt roads to the three camps
  g.strokeStyle = "#77623f";
  g.lineCap = "round";
  for (const camp of RAID_CAMPS) {
    g.lineWidth = 26;
    g.globalAlpha = 0.5;
    g.beginPath();
    g.moveTo(760, 820);
    g.quadraticCurveTo((760 + camp.x) / 2 + 120, (820 + camp.y) / 2 - 80, camp.x, camp.y);
    g.stroke();
  }
  g.globalAlpha = 1;

  // water
  for (const w of WATER) {
    const grad = g.createRadialGradient(w.x, w.y, w.r * 0.2, w.x, w.y, w.r);
    grad.addColorStop(0, "#37686b");
    grad.addColorStop(0.75, "#2f5a5e");
    grad.addColorStop(1, "#2a4f52");
    g.fillStyle = "#233f33";
    g.beginPath();
    g.arc(w.x, w.y, w.r + 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = grad;
    g.beginPath();
    g.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(210,235,220,0.18)";
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(w.x - 20 + i * 22, w.y - 10 + i * 16, w.r * (0.28 + i * 0.16), 0.4, 2.2);
      g.stroke();
    }
  }

  // raid camps
  for (const camp of RAID_CAMPS) {
    g.fillStyle = "rgba(60,40,30,0.5)";
    g.beginPath();
    g.ellipse(camp.x, camp.y + 16, 86, 46, 0, 0, Math.PI * 2);
    g.fill();
    // tents
    for (let i = 0; i < 3; i++) {
      const tx = camp.x - 50 + i * 44, ty = camp.y - 6 + (i % 2) * 20;
      g.fillStyle = "#4a2e28";
      g.beginPath();
      g.moveTo(tx - 18, ty + 16);
      g.lineTo(tx, ty - 18);
      g.lineTo(tx + 18, ty + 16);
      g.closePath();
      g.fill();
      g.strokeStyle = "#2c1b16";
      g.lineWidth = 2;
      g.stroke();
    }
    // red banner pole
    g.strokeStyle = "#3a2a1a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(camp.x + 4, camp.y + 10);
    g.lineTo(camp.x + 4, camp.y - 44);
    g.stroke();
    g.fillStyle = "#8e2434";
    g.beginPath();
    g.moveTo(camp.x + 4, camp.y - 44);
    g.lineTo(camp.x + 34, camp.y - 36);
    g.lineTo(camp.x + 4, camp.y - 26);
    g.closePath();
    g.fill();
  }

  // map edge darkening
  const edge = g.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 700, WORLD_W / 2, WORLD_H / 2, 1500);
  edge.addColorStop(0, "rgba(10,14,8,0)");
  edge.addColorStop(1, "rgba(10,14,8,0.55)");
  g.fillStyle = edge;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  return c;
}

function getTerrain(): HTMLCanvasElement {
  if (!terrain) terrain = buildTerrain();
  return terrain;
}

// ---- helpers ----
function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function shadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  g.fillStyle = "rgba(12,16,10,0.35)";
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

// ---- nodes ----
function drawNode(g: CanvasRenderingContext2D, n: ResNode, time: number) {
  const fade = n.amount / n.max;
  if (n.kind === "tree") {
    shadow(g, n.x + 3, n.y + 5, 13, 7);
    g.fillStyle = "#5c4226";
    g.fillRect(n.x - 3, n.y - 8, 6, 14);
    const sw = Math.sin(time * 1.4 + n.seed) * 1.6;
    const s = 0.75 + fade * 0.25;
    g.fillStyle = "#2e4d28";
    g.beginPath();
    g.arc(n.x + sw - 5, n.y - 12, 11 * s, 0, Math.PI * 2);
    g.arc(n.x + sw + 6, n.y - 14, 10 * s, 0, Math.PI * 2);
    g.arc(n.x + sw, n.y - 22, 11 * s, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3f6636";
    g.beginPath();
    g.arc(n.x + sw - 2, n.y - 18, 8 * s, 0, Math.PI * 2);
    g.fill();
  } else if (n.kind === "rock") {
    shadow(g, n.x + 2, n.y + 6, 15, 7);
    const s = 0.7 + fade * 0.3;
    g.fillStyle = "#7c7a74";
    g.beginPath();
    g.moveTo(n.x - 14 * s, n.y + 8);
    g.lineTo(n.x - 10 * s, n.y - 8 * s);
    g.lineTo(n.x + 2, n.y - 13 * s);
    g.lineTo(n.x + 14 * s, n.y - 4 * s);
    g.lineTo(n.x + 12 * s, n.y + 8);
    g.closePath();
    g.fill();
    g.fillStyle = "#94928b";
    g.beginPath();
    g.moveTo(n.x - 10 * s, n.y - 8 * s);
    g.lineTo(n.x + 2, n.y - 13 * s);
    g.lineTo(n.x + 8 * s, n.y - 6 * s);
    g.lineTo(n.x - 4 * s, n.y - 2 * s);
    g.closePath();
    g.fill();
  } else {
    shadow(g, n.x + 2, n.y + 6, 16, 7);
    const s = 0.7 + fade * 0.3;
    g.fillStyle = "#6b675f";
    g.beginPath();
    g.moveTo(n.x - 15 * s, n.y + 8);
    g.lineTo(n.x - 11 * s, n.y - 9 * s);
    g.lineTo(n.x + 3, n.y - 14 * s);
    g.lineTo(n.x + 15 * s, n.y - 3 * s);
    g.lineTo(n.x + 12 * s, n.y + 8);
    g.closePath();
    g.fill();
    g.fillStyle = "#e0aa3e";
    const glint = 0.6 + 0.4 * Math.sin(time * 3 + n.seed);
    g.globalAlpha = glint;
    circle(g, n.x - 5, n.y - 4, 3.4 * s, "#f6d488");
    circle(g, n.x + 5, n.y - 8 * s, 2.8 * s, "#e0aa3e");
    circle(g, n.x + 3, n.y + 1, 3 * s, "#f6d488");
    g.globalAlpha = 1;
  }
}

// ---- buildings ----
function drawBuilding(g: CanvasRenderingContext2D, b: Building, time: number, selected: boolean) {
  const { x, y, w, h } = b;
  if (!b.built) {
    // construction site
    g.fillStyle = "rgba(122,102,71,0.4)";
    g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = "rgba(246,212,136,0.55)";
    g.setLineDash([6, 5]);
    g.lineWidth = 1.5;
    g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.setLineDash([]);
    // scaffold
    g.strokeStyle = "#8a6a3a";
    g.lineWidth = 3;
    const p = b.progress;
    g.beginPath();
    g.moveTo(x - w / 3, y + h / 4);
    g.lineTo(x - w / 3, y + h / 4 - 26 * p - 4);
    g.moveTo(x + w / 3, y + h / 4);
    g.lineTo(x + w / 3, y + h / 4 - 26 * p - 4);
    g.moveTo(x - w / 3, y + h / 4 - 20 * p);
    g.lineTo(x + w / 3, y + h / 4 - 20 * p);
    g.stroke();
    // progress bar
    g.fillStyle = "rgba(10,10,8,0.7)";
    g.fillRect(x - 24, y - h / 2 - 12, 48, 7);
    g.fillStyle = "#e0aa3e";
    g.fillRect(x - 23, y - h / 2 - 11, 46 * p, 5);
    return;
  }

  shadow(g, x + 4, y + h / 2 - 4, w * 0.55, 12);

  if (b.type === "keep") {
    g.fillStyle = "#8b8578";
    g.fillRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = "#746e62";
    g.fillRect(x - w / 2, y - h / 2, w, 12);
    g.fillStyle = "#9a948a";
    // corner towers + crenellations
    for (const [cx, cy] of [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x - w / 2, y + h / 2], [x + w / 2, y + h / 2]] as const) {
      circle(g, cx, cy, 14, "#a09a8e");
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.fillStyle = "#6d675c";
        g.fillRect(cx + Math.cos(a) * 12 - 3, cy + Math.sin(a) * 12 - 3, 6, 6);
      }
      g.fillStyle = "#a09a8e";
    }
    // central keep tower
    g.fillStyle = "#837d71";
    g.fillRect(x - 26, y - 40, 52, 62);
    g.fillStyle = "#6d675c";
    for (let i = 0; i < 5; i++) g.fillRect(x - 26 + i * 11, y - 48, 7, 9);
    // gate
    g.fillStyle = "#4a3420";
    g.beginPath();
    g.moveTo(x - 12, y + 22);
    g.lineTo(x - 12, y + 2);
    g.arc(x, y + 2, 12, Math.PI, 0);
    g.lineTo(x + 12, y + 22);
    g.closePath();
    g.fill();
    // gold banner
    const flut = Math.sin(time * 5) * 3;
    g.strokeStyle = "#3a2a1a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, y - 48);
    g.lineTo(x, y - 78);
    g.stroke();
    g.fillStyle = "#e0aa3e";
    g.beginPath();
    g.moveTo(x, y - 78);
    g.lineTo(x + 26, y - 71 + flut);
    g.lineTo(x, y - 62);
    g.closePath();
    g.fill();
    // torch glow
    const tw = 0.6 + 0.4 * Math.sin(time * 9);
    circle(g, x - 20, y + 4, 3, `rgba(255,190,90,${0.7 + tw * 0.3})`);
    circle(g, x + 20, y + 4, 3, `rgba(255,190,90,${0.7 + tw * 0.3})`);
  } else if (b.type === "house") {
    g.fillStyle = "#8a7350";
    g.fillRect(x - w / 2, y - h / 2 + 12, w, h - 12);
    g.strokeStyle = "#5c4a2e";
    g.lineWidth = 2;
    g.strokeRect(x - w / 2, y - h / 2 + 12, w, h - 12);
    g.beginPath();
    g.moveTo(x - w / 2, y - h / 2 + 12);
    g.lineTo(x + w / 2, y + h / 2);
    g.moveTo(x + w / 2, y - h / 2 + 12);
    g.lineTo(x - w / 2, y + h / 2);
    g.stroke();
    // thatch roof
    g.fillStyle = "#b08d3e";
    g.beginPath();
    g.moveTo(x - w / 2 - 6, y - h / 2 + 14);
    g.lineTo(x, y - h / 2 - 16);
    g.lineTo(x + w / 2 + 6, y - h / 2 + 14);
    g.closePath();
    g.fill();
    g.strokeStyle = "#8a6a2c";
    g.stroke();
  } else if (b.type === "farm") {
    g.fillStyle = "#5f4a2c";
    g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = "#4a3820";
    g.lineWidth = 2;
    g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = "#71592f";
    g.lineWidth = 4;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo(x - w / 2 + 6, y - h / 2 + (h / 5) * i);
      g.lineTo(x + w / 2 - 6, y - h / 2 + (h / 5) * i);
      g.stroke();
    }
    // wheat tufts
    g.fillStyle = "#d9b23e";
    for (let i = 0; i < 10; i++) {
      const wx = x - w / 2 + 10 + ((i * 37) % (w - 20));
      const wy = y - h / 2 + 8 + ((i * 23) % (h - 16));
      g.fillRect(wx, wy, 2.5, 5);
    }
  } else if (b.type === "barracks" || b.type === "range" || b.type === "stable") {
    const roof = b.type === "barracks" ? "#6e3a30" : b.type === "range" ? "#4a5c38" : "#5c4a34";
    g.fillStyle = "#7d6a4e";
    g.fillRect(x - w / 2, y - h / 2 + 14, w, h - 14);
    g.fillStyle = roof;
    g.fillRect(x - w / 2 - 4, y - h / 2, w + 8, 20);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fillRect(x - w / 2 - 4, y - h / 2 + 16, w + 8, 4);
    // door
    g.fillStyle = "#3c2c18";
    g.fillRect(x - 8, y + h / 2 - 16, 16, 16);
    if (b.type === "barracks") {
      // crossed swords sign
      g.strokeStyle = "#d8d2c4";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x - 12, y - 6);
      g.lineTo(x + 12, y + 12);
      g.moveTo(x + 12, y - 6);
      g.lineTo(x - 12, y + 12);
      g.stroke();
      // banner
      g.fillStyle = "#8e2434";
      g.fillRect(x + w / 2 - 10, y - h / 2 - 16, 8, 18);
    } else if (b.type === "range") {
      // target
      circle(g, x - 18, y + 8, 9, "#c8b98a");
      circle(g, x - 18, y + 8, 6, "#8e2434");
      circle(g, x - 18, y + 8, 3, "#efe3c2");
    } else {
      // horseshoe sign
      g.strokeStyle = "#d8d2c4";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y + 4, 8, Math.PI * 0.15, Math.PI * 0.85, true);
      g.stroke();
    }
  } else if (b.type === "tower") {
    g.fillStyle = "#8b8578";
    g.beginPath();
    g.arc(x, y, w / 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#a09a8e";
    g.beginPath();
    g.arc(x, y, w / 2 - 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3c362c";
    g.fillRect(x - 3, y - 8, 6, 12);
    g.fillStyle = "#e0aa3e";
    const flut = Math.sin(time * 6 + x) * 2;
    g.beginPath();
    g.moveTo(x, y - w / 2 - 14);
    g.lineTo(x + 14, y - w / 2 - 9 + flut);
    g.lineTo(x, y - w / 2 - 4);
    g.closePath();
    g.fill();
    g.strokeStyle = "#3a2a1a";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x, y - w / 2 + 4);
    g.lineTo(x, y - w / 2 - 14);
    g.stroke();
  }

  // hp bar when damaged
  if (b.hp < b.maxHp) {
    const pct = Math.max(0, b.hp / b.maxHp);
    g.fillStyle = "rgba(10,10,8,0.7)";
    g.fillRect(x - w / 2, y - h / 2 - 10, w, 5);
    g.fillStyle = pct > 0.5 ? "#7fae4f" : pct > 0.25 ? "#d9a03e" : "#c23b2e";
    g.fillRect(x - w / 2 + 1, y - h / 2 - 9, (w - 2) * pct, 3);
  }
  if (selected) {
    g.strokeStyle = "#8fdc5a";
    g.lineWidth = 1.6;
    g.setLineDash([7, 5]);
    g.strokeRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12);
    g.setLineDash([]);
  }
}

// ---- units ----
function drawUnit(g: CanvasRenderingContext2D, u: Unit, time: number, selected: boolean) {
  const def = UNITS[u.type];
  const { x, y, r } = u;
  const bob = u.hasMove ? Math.sin(time * 14 + u.id) * 1.3 : 0;

  shadow(g, x + 2, y + r * 0.7, r * 1.1, r * 0.5);

  // knight horse
  if (u.type === "knight") {
    g.save();
    g.translate(x, y);
    g.rotate(u.dir);
    g.fillStyle = "#6b4a2e";
    g.beginPath();
    g.ellipse(0, 0, r * 1.5, r * 0.85, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#543a24";
    g.beginPath();
    g.ellipse(r * 1.2, 0, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // buff aura
  if (u.buffT > 0) {
    g.strokeStyle = `rgba(246,212,136,${0.4 + 0.3 * Math.sin(time * 8)})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y + bob, r + 5, 0, Math.PI * 2);
    g.stroke();
  }

  // body
  const bodyCol = u.hurtT > 0 ? "#ffffff" : def.body;
  circle(g, x, y + bob, r, bodyCol);
  circle(g, x, y + bob, r, "rgba(0,0,0,0.12)");
  // helm / facing
  g.save();
  g.translate(x, y + bob);
  g.rotate(u.dir);
  g.fillStyle = def.trim;
  g.beginPath();
  g.arc(r * 0.45, 0, r * 0.5, -Math.PI / 2, Math.PI / 2);
  g.fill();
  g.restore();

  // weapon
  g.save();
  g.translate(x, y + bob);
  g.rotate(u.dir);
  if (u.type === "militia" || u.type === "bandit" || u.type === "marauder") {
    g.strokeStyle = "#d8d2c4";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(r * 0.5, -r * 0.7);
    g.lineTo(r * 1.6, -r * 0.95);
    g.stroke();
    g.fillStyle = "#7d5a2e";
    g.fillRect(r * 0.3, -r * 0.85, 4, 4);
  } else if (u.type === "archer" || u.type === "poacher") {
    g.strokeStyle = u.type === "archer" ? "#c8b98a" : "#8a8258";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(r * 0.7, 0, r * 0.85, -1.1, 1.1);
    g.stroke();
  } else if (u.type === "knight") {
    g.strokeStyle = "#e4e0d4";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(r * 0.4, 0);
    g.lineTo(r * 2.1, 0);
    g.stroke();
  } else if (u.type === "hero") {
    g.strokeStyle = "#f6d488";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(r * 0.5, -r * 0.6);
    g.lineTo(r * 1.8, -r * 1.05);
    g.stroke();
  } else if (u.type === "villager") {
    g.strokeStyle = "#8a8258";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(r * 0.4, -r * 0.4);
    g.lineTo(r * 1.4, -r * 1.1);
    g.stroke();
  } else if (u.type === "brute") {
    g.fillStyle = "#5c5348";
    g.beginPath();
    g.arc(r * 1.1, -r * 0.4, r * 0.45, 0, Math.PI * 2);
    g.fill();
  } else if (u.type === "warlord") {
    g.strokeStyle = "#c23b2e";
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(r * 0.5, -r * 0.5);
    g.lineTo(r * 1.9, -r * 0.9);
    g.stroke();
  }
  g.restore();

  // hero cape + crown ring
  if (u.type === "hero") {
    g.save();
    g.translate(x, y + bob);
    g.rotate(u.dir);
    g.fillStyle = "#8e2434";
    g.beginPath();
    g.moveTo(-r * 0.4, -r * 0.7);
    g.lineTo(-r * 1.7, -r * 0.4 + Math.sin(time * 7) * 2);
    g.lineTo(-r * 1.7, r * 0.4 + Math.sin(time * 7 + 1) * 2);
    g.lineTo(-r * 0.4, r * 0.7);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = "#f6d488";
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(x, y + bob, r + 2.5, 0, Math.PI * 2);
    g.stroke();
  }
  if (u.type === "warlord") {
    g.strokeStyle = "#c23b2e";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y + bob, r + 3, 0, Math.PI * 2);
    g.stroke();
  }

  // carrying indicator
  if (u.carrying > 0 && u.carryKind) {
    const col = u.carryKind === "gold" ? "#f6d488" : u.carryKind === "wood" ? "#a3804c" : "#b8b2a6";
    g.fillStyle = col;
    g.fillRect(x - 4, y - r - 9 + bob, 8, 6);
  }

  // hp bar
  if (u.hp < u.maxHp) {
    const w = r * 2.4;
    const pct = Math.max(0, u.hp / u.maxHp);
    g.fillStyle = "rgba(10,10,8,0.7)";
    g.fillRect(x - w / 2, y - r - 7, w, 4);
    g.fillStyle = u.side === 0 ? (pct > 0.5 ? "#7fae4f" : pct > 0.25 ? "#d9a03e" : "#c23b2e") : "#c23b2e";
    g.fillRect(x - w / 2 + 0.5, y - r - 6.5, (w - 1) * pct, 3);
  }

  if (selected) {
    const pulse = 1 + Math.sin(time * 6) * 0.08;
    g.strokeStyle = "#8fdc5a";
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(x, y + r * 0.45, r * 1.35 * pulse, r * 0.62 * pulse, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

// ---- main draw ----
export function drawWorld(g: Game) {
  const ctx = g.ctx;
  const { cssW, cssH } = g;
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = "#12160e";
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake * 2, (Math.random() - 0.5) * g.shake * 2);
  ctx.translate(cssW / 2, cssH / 2);
  ctx.scale(g.cam.zoom, g.cam.zoom);
  ctx.translate(-g.cam.x, -g.cam.y);

  ctx.drawImage(getTerrain(), 0, 0, WORLD_W, WORLD_H);

  // y-sorted drawables
  type Drawable = { y: number; draw: () => void };
  const list: Drawable[] = [];
  for (const n of g.nodes) list.push({ y: n.y, draw: () => drawNode(ctx, n, g.time) });
  for (const b of g.buildings) list.push({ y: b.y + b.h / 2, draw: () => drawBuilding(ctx, b, g.time, b.id === g.selBld) });
  for (const u of g.units) {
    if (u.dead) continue;
    const isSel = g.selUnits.includes(u.id);
    list.push({ y: u.y, draw: () => drawUnit(ctx, u, g.time, isSel) });
  }
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();

  // projectiles
  for (const p of g.projs) {
    const len = 9;
    const dx = p.vx || 1, dy = p.vy || 0;
    const m = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = p.side === 0 ? "#efe3c2" : "#d98a6a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - (dx / m) * len, p.y - (dy / m) * len);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  // particles
  for (const p of g.parts) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === "ring") {
      const r = (1 - a) * p.size;
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = a * 0.9;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.globalAlpha = p.kind === "smoke" ? a * 0.4 : a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === "smoke" ? 1.6 - a * 0.6 : a * 0.7 + 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // floating texts
  for (const t of g.texts) {
    const a = Math.max(0, t.life / t.max);
    ctx.globalAlpha = a;
    ctx.font = `700 ${t.size}px Alegreya, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(10,10,8,0.8)";
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.globalAlpha = 1;
  }

  // placement ghost
  const ghost = g.placementGhost;
  if (ghost && g.placement) {
    const def = BUILDINGS[g.placement];
    ctx.fillStyle = ghost.valid ? "rgba(143,220,90,0.25)" : "rgba(194,59,46,0.3)";
    ctx.fillRect(ghost.x - def.w / 2, ghost.y - def.h / 2, def.w, def.h);
    ctx.strokeStyle = ghost.valid ? "#8fdc5a" : "#c23b2e";
    ctx.lineWidth = 2;
    ctx.strokeRect(ghost.x - def.w / 2, ghost.y - def.h / 2, def.w, def.h);
  }

  ctx.restore();

  // ---- screen-space overlays ----
  // night tint
  const night = g.phase === "raid" ? 0.3 : Math.max(0, 1 - g.phaseT / 12) * 0.14;
  if (night > 0 && g.state !== "menu") {
    ctx.fillStyle = `rgba(16,14,38,${night})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }
  if (g.redFlash > 0) {
    const grad = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.3, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.7);
    grad.addColorStop(0, "rgba(194,59,46,0)");
    grad.addColorStop(1, `rgba(194,59,46,${0.4 * g.redFlash})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssW, cssH);
  }
  // vignette
  const vig = ctx.createRadialGradient(cssW / 2, cssH / 2, Math.min(cssW, cssH) * 0.42, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.75);
  vig.addColorStop(0, "rgba(8,8,6,0)");
  vig.addColorStop(1, "rgba(8,8,6,0.5)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, cssW, cssH);

  // drag box
  const drag = g.dragRect;
  if (drag) {
    ctx.strokeStyle = "#e0aa3e";
    ctx.lineWidth = 1.2;
    ctx.fillStyle = "rgba(224,170,62,0.08)";
    const x = Math.min(drag.x0, drag.x1), y = Math.min(drag.y0, drag.y1);
    const w = Math.abs(drag.x1 - drag.x0), h = Math.abs(drag.y1 - drag.y0);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
}

// ---- minimap ----
export function drawMinimap(g: Game) {
  const m = g.mmCtx;
  const mm = g.mm;
  if (!m || !mm) return;
  const w = mm.clientWidth || 176, h = mm.clientHeight || 117;
  if (w <= 0) return;
  m.clearRect(0, 0, w, h);
  m.drawImage(getTerrain(), 0, 0, w, h);
  m.fillStyle = "rgba(10,10,8,0.25)";
  m.fillRect(0, 0, w, h);
  const sx = w / WORLD_W, sy = h / WORLD_H;
  for (const b of g.buildings) {
    m.fillStyle = b.side === 0 ? (b.built ? "#e0aa3e" : "#8a6a2c") : "#c23b2e";
    m.fillRect(b.x * sx - 2, b.y * sy - 2, 4, 4);
  }
  for (const u of g.units) {
    if (u.dead) continue;
    m.fillStyle = u.side === 0 ? (u.type === "hero" ? "#ffffff" : u.type === "villager" ? "#c9a86a" : "#8fdc5a") : "#e05540";
    const s = u.type === "hero" ? 3 : 2;
    m.fillRect(u.x * sx - s / 2, u.y * sy - s / 2, s, s);
  }
  // camera rect
  const vw = g.cssW / g.cam.zoom, vh = g.cssH / g.cam.zoom;
  m.strokeStyle = "rgba(246,212,136,0.9)";
  m.lineWidth = 1;
  m.strokeRect((g.cam.x - vw / 2) * sx, (g.cam.y - vh / 2) * sy, vw * sx, vh * sy);
}
