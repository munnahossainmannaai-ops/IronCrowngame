// ---------- Ironcrown: game engine ----------
import {
  WORLD_W, WORLD_H, TOTAL_WAVES, RES_KEYS,
  UNITS, BUILDINGS, BUILD_ORDER, TOWER,
  DIFFS, RAID_CAMPS, WATER, waveComp, titleFor, WAVE_NAMES,
} from "./data";
import type { Res, UnitType, BuildingType, DiffKey } from "./data";
import { sfx } from "./audio";
import { drawWorld, drawMinimap } from "./render";

export type Side = 0 | 1;
export type GameState = "menu" | "running" | "paused" | "over";
export type OrderKind = "move" | "attack" | "gather" | "farm" | "build" | "follow" | "hold" | "charge";

export interface Unit {
  id: number; type: UnitType; side: Side;
  x: number; y: number; dir: number; r: number;
  hp: number; maxHp: number; dmg: number; speed: number; range: number; atkCd: number; atkT: number;
  order: OrderKind | null;
  mx: number; my: number; hasMove: boolean;
  tgtUnit: number | null; tgtBld: number | null;
  node: number | null; farm: number | null; site: number | null;
  gatherT: number; carrying: number; carryKind: Res | null; returning: boolean;
  farmT: number; farmTick: number;
  xp: number; level: number; xpNeed: number;
  buffT: number; hurtT: number; aiT: number; slot: number;
  dead: boolean;
}

export interface Building {
  id: number; type: BuildingType; side: Side;
  x: number; y: number; w: number; h: number;
  hp: number; maxHp: number;
  progress: number; built: boolean;
  queue: { type: UnitType; t: number; total: number }[];
  atkT: number;
  flash: number;
}

export type NodeKind = "tree" | "rock" | "mine";
export interface ResNode { id: number; kind: NodeKind; x: number; y: number; amount: number; max: number; r: number; seed: number; }
export interface Projectile { id: number; x: number; y: number; vx: number; vy: number; dmg: number; side: Side; tgtUnit: number | null; tgtBld: number | null; }
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; kind: "dot" | "spark" | "smoke" | "chip" | "ring" | "slash"; }
export interface FloatText { x: number; y: number; text: string; color: string; life: number; max: number; size: number; }
export interface BannerMsg { id: number; text: string; sub: string; kind: "raid" | "good" | "bad" | "info"; t: number; ttl: number; }

export interface SelInfo {
  kind: "none" | "units" | "building" | "site";
  label: string;
  counts: Partial<Record<UnitType, number>>;
  total: number;
  hp: number; maxHp: number;
  bType: BuildingType | null;
  built: boolean; progress: number;
  queue: { type: UnitType; t: number; total: number }[];
  trains: UnitType[];
  hasVillager: boolean;
  status: string;
}

export interface HudSnapshot {
  state: GameState; result: "victory" | "defeat" | null;
  res: Record<Res, number>;
  popUsed: number; popCap: number;
  day: number; wave: number; totalWaves: number;
  phase: "prep" | "raid"; phaseT: number; phaseTotal: number;
  enemiesLeft: number;
  kills: number; renown: number; armyCount: number;
  hero: { hp: number; maxHp: number; level: number; xp: number; xpNeed: number; title: string; cryCd: number; cryCdMax: number; buffT: number };
  sel: SelInfo;
  placement: BuildingType | null;
  msgs: BannerMsg[];
  muted: boolean;
  diffLabel: string;
}

const CRY_CD = 25, CRY_DUR = 8, CRY_RADIUS = 230;
const PREP_FIRST = 75, PREP = 55;

let UID = 1;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const dist2 = (ax: number, ay: number, bx: number, by: number) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  mm: HTMLCanvasElement | null = null;
  mmCtx: CanvasRenderingContext2D | null = null;
  onHud: (h: HudSnapshot) => void;
  onEnd: (result: "victory" | "defeat", stats: { day: number; kills: number; renown: number; buildings: number; reason: "hero" | "keep" | "none" }) => void;

  state: GameState = "menu";
  result: "victory" | "defeat" | null = null;
  diff: DiffKey = "king";

  cam = { x: 760, y: 820, zoom: 1 };
  cssW = 800; cssH = 600;

  res: Record<Res, number> = { food: 220, wood: 160, gold: 120, stone: 60 };
  units: Unit[] = [];
  buildings: Building[] = [];
  nodes: ResNode[] = [];
  projs: Projectile[] = [];
  parts: Particle[] = [];
  texts: FloatText[] = [];
  msgs: BannerMsg[] = [];
  pending: { type: UnitType; x: number; y: number; t: number }[] = [];

  hero!: Unit;
  keep!: Building;

  wave = 0; day = 1;
  phase: "prep" | "raid" = "prep";
  phaseT = PREP_FIRST; phaseTotal = PREP_FIRST;
  kills = 0; renown = 0;
  cryCd = 0;
  shake = 0; redFlash = 0; time = 0;
  hudT = 0;

  selUnits: number[] = [];
  selBld: number | null = null;
  placement: BuildingType | null = null;
  placeX = 0; placeY = 0; placeValid = false;

  private keys = new Set<string>();
  private mouse = { x: 0, y: 0, inside: false };
  private drag: { x0: number; y0: number; x1: number; y1: number; active: boolean } | null = null;
  private mmDrag = false;
  private raf = 0; private last = 0;
  private disposed = false;
  private detach: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, onHud: Game["onHud"], onEnd: Game["onEnd"]) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas ctx");
    this.ctx = ctx;
    this.onHud = onHud;
    this.onEnd = onEnd;
    this.bindInput();
    this.resize();
    this.genWorld();
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.disposed) return;
      const dt = clamp((t - this.last) / 1000, 0, 0.05);
      this.last = t;
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.detach.forEach((f) => f());
  }

  /** Minimap canvas mounts with the HUD; attach it when available. */
  attachMinimap(el: HTMLCanvasElement | null) {
    this.mm = el;
    this.mmCtx = el ? el.getContext("2d") : null;
    if (el && this.mmCtx) {
      const mdpr = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.round((el.clientWidth || 160) * mdpr);
      el.height = Math.round((el.clientHeight || 104) * mdpr);
      this.mmCtx.setTransform(mdpr, 0, 0, mdpr, 0, 0);
      const fn = (e: MouseEvent) => {
        this.mmDrag = true;
        this.mmJump(e);
      };
      el.addEventListener("mousedown", fn);
      this.detach.push(() => el.removeEventListener("mousedown", fn));
    }
  }

  // ================= setup =================
  private bindInput() {
    const cv = this.canvas;
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, ev: string, fn: (e: never) => void) => {
      el.addEventListener(ev, fn as EventListener);
      this.detach.push(() => el.removeEventListener(ev, fn as EventListener));
    };
    on(cv, "mousedown", (e: MouseEvent) => {
      const rect = cv.getBoundingClientRect();
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      if (e.button === 0) {
        if (this.placement) { this.tryPlace(); return; }
        this.drag = { x0: sx, y0: sy, x1: sx, y1: sy, active: false };
      }
    });
    on(window, "mousemove", (e: MouseEvent) => {
      const rect = cv.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.inside = this.mouse.x >= 0 && this.mouse.y >= 0 && this.mouse.x <= rect.width && this.mouse.y <= rect.height;
      if (this.drag) {
        this.drag.x1 = this.mouse.x; this.drag.y1 = this.mouse.y;
        if (Math.abs(this.drag.x1 - this.drag.x0) + Math.abs(this.drag.y1 - this.drag.y0) > 8) this.drag.active = true;
      }
      if (this.placement) {
        const w = this.screenToWorld(this.mouse.x, this.mouse.y);
        this.placeX = Math.round(w.x / 8) * 8;
        this.placeY = Math.round(w.y / 8) * 8;
        this.placeValid = this.canPlace(this.placement, this.placeX, this.placeY);
      }
      if (this.mmDrag) this.mmJump(e);
    });
    on(window, "mouseup", (e: MouseEvent) => {
      this.mmDrag = false;
      if (e.button === 0 && this.drag) {
        const d = this.drag;
        this.drag = null;
        if (this.state !== "running") return;
        if (d.active) this.selectRect(d.x0, d.y0, d.x1, d.y1);
        else this.selectAt(this.mouse.x, this.mouse.y);
      }
    });
    on(cv, "contextmenu", (e: Event) => {
      e.preventDefault();
      if (this.state !== "running") return;
      if (this.placement) { this.placement = null; sfx.click(); return; }
      const w = this.screenToWorld(this.mouse.x, this.mouse.y);
      this.contextOrder(w.x, w.y);
    });
    on(cv, "wheel", (e: WheelEvent) => {
      e.preventDefault();
      this.cam.zoom = clamp(this.cam.zoom * (e.deltaY < 0 ? 1.12 : 0.9), 0.6, 1.7);
    });
    on(window, "keydown", (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (k === "m") { this.toggleMute(); return; }
      if (k === "p" || k === "escape") {
        if (this.placement) { this.placement = null; sfx.click(); return; }
        this.togglePause();
        return;
      }
      if (this.state !== "running") return;
      this.keys.add(k);
      if (k === "f1") { e.preventDefault(); this.orderFollow(); }
      if (k === "f2") { e.preventDefault(); this.orderHold(); }
      if (k === "f3") { e.preventDefault(); this.orderCharge(); }
      if (k === " ") { e.preventDefault(); this.warCry(); }
      if (k === "h") this.centerHero();
      if (k === "c") this.selectAllArmy();
    });
    on(window, "keyup", (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase()));
    on(window, "resize", () => this.resize());
  }

  private mmJump(e: MouseEvent) {
    if (!this.mm) return;
    const r = this.mm.getBoundingClientRect();
    const fx = clamp((e.clientX - r.left) / r.width, 0, 1);
    const fy = clamp((e.clientY - r.top) / r.height, 0, 1);
    this.cam.x = fx * WORLD_W;
    this.cam.y = fy * WORLD_H;
    this.clampCam();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = this.canvas.clientWidth || window.innerWidth;
    this.cssH = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.cssW * dpr);
    this.canvas.height = Math.round(this.cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.mm && this.mmCtx) {
      this.mm.width = Math.round(this.mm.clientWidth * dpr) || 176;
      this.mm.height = Math.round(this.mm.clientHeight * dpr) || 117;
      this.mmCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.clampCam();
  }

  screenToWorld(sx: number, sy: number) {
    return {
      x: this.cam.x + (sx - this.cssW / 2) / this.cam.zoom,
      y: this.cam.y + (sy - this.cssH / 2) / this.cam.zoom,
    };
  }
  private clampCam() {
    const hw = this.cssW / 2 / this.cam.zoom, hh = this.cssH / 2 / this.cam.zoom;
    this.cam.x = hw * 2 >= WORLD_W ? WORLD_W / 2 : clamp(this.cam.x, hw, WORLD_W - hw);
    this.cam.y = hh * 2 >= WORLD_H ? WORLD_H / 2 : clamp(this.cam.y, hh, WORLD_H - hh);
  }

  // ================= world gen =================
  private genWorld() {
    this.units = []; this.buildings = []; this.nodes = []; this.projs = []; this.parts = []; this.texts = [];
    this.pending = []; this.msgs = [];
    this.res = { food: 220, wood: 160, gold: 120, stone: 60 };
    this.wave = 0; this.day = 1; this.phase = "prep"; this.phaseT = PREP_FIRST; this.phaseTotal = PREP_FIRST;
    this.kills = 0; this.renown = 0; this.cryCd = 0; this.result = null;
    this.selUnits = []; this.selBld = null; this.placement = null;
    this.cam = { x: 760, y: 820, zoom: 1 };

    this.keep = this.addBuilding("keep", 760, 820, 0, true);
    this.hero = this.spawnUnit("hero", 760, 706, 0);
    this.spawnUnit("villager", 716, 906, 0);
    this.spawnUnit("villager", 760, 916, 0);
    this.spawnUnit("villager", 804, 906, 0);

    const ok = (x: number, y: number, pad: number) => {
      if (x < 80 || y < 80 || x > WORLD_W - 80 || y > WORLD_H - 80) return false;
      if (dist2(x, y, 760, 820) < 300 * 300) return false;
      for (const c of RAID_CAMPS) if (dist2(x, y, c.x, c.y) < 240 * 240) return false;
      for (const w of WATER) if (dist2(x, y, w.x, w.y) < (w.r + pad) * (w.r + pad)) return false;
      return true;
    };
    // guaranteed starters
    this.addCluster("tree", 1010, 690, 7, 60);
    this.addCluster("tree", 560, 1010, 6, 56);
    this.addNode("mine", 590, 660, 260);
    this.addNode("mine", 1210, 1030, 260);
    this.addCluster("rock", 950, 1050, 5, 50);
    this.addCluster("rock", 540, 560, 3, 44);
    // wild clusters
    const kinds: NodeKind[] = ["tree", "tree", "tree", "rock", "mine"];
    for (let i = 0; i < 22; i++) {
      for (let tries = 0; tries < 20; tries++) {
        const x = rnd(120, WORLD_W - 120), y = rnd(120, WORLD_H - 120);
        if (!ok(x, y, 60)) continue;
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        this.addCluster(kind, x, y, kind === "tree" ? 4 + Math.floor(rnd(0, 5)) : 2 + Math.floor(rnd(0, 3)), 52);
        break;
      }
    }
  }

  private addCluster(kind: NodeKind, cx: number, cy: number, n: number, spread: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), d = rnd(10, spread);
      this.addNode(kind, cx + Math.cos(a) * d, cy + Math.sin(a) * d, kind === "tree" ? 120 : kind === "rock" ? 160 : 260);
    }
  }
  private addNode(kind: NodeKind, x: number, y: number, amount: number) {
    const r = kind === "tree" ? 14 : kind === "rock" ? 16 : 17;
    this.nodes.push({ id: UID++, kind, x: clamp(x, 40, WORLD_W - 40), y: clamp(y, 40, WORLD_H - 40), amount, max: amount, r, seed: Math.random() * 1000 });
  }

  private addBuilding(type: BuildingType, x: number, y: number, side: Side, built: boolean): Building {
    const def = BUILDINGS[type];
    const b: Building = {
      id: UID++, type, side, x, y, w: def.w, h: def.h,
      hp: built ? def.hp : 12, maxHp: def.hp,
      progress: built ? 1 : 0, built, queue: [], atkT: 0, flash: 0,
    };
    this.buildings.push(b);
    return b;
  }

  spawnUnit(type: UnitType, x: number, y: number, side: Side): Unit {
    const d = UNITS[type];
    const m = side === 1 ? DIFFS[this.diff] : null;
    const u: Unit = {
      id: UID++, type, side,
      x: clamp(x, 20, WORLD_W - 20), y: clamp(y, 20, WORLD_H - 20), dir: side === 1 ? Math.PI : 0, r: d.radius,
      hp: Math.round(d.hp * (m ? m.hp : 1)), maxHp: Math.round(d.hp * (m ? m.hp : 1)),
      dmg: d.dmg * (m ? m.dmg : 1), speed: d.speed, range: d.range, atkCd: d.atkCd, atkT: rnd(0, 0.3),
      order: null, mx: 0, my: 0, hasMove: false,
      tgtUnit: null, tgtBld: null, node: null, farm: null, site: null,
      gatherT: 0, carrying: 0, carryKind: null, returning: false,
      farmT: 0, farmTick: 0,
      xp: 0, level: 1, xpNeed: 60,
      buffT: 0, hurtT: 0, aiT: rnd(0, 0.3), slot: 0, dead: false,
    };
    this.units.push(u);
    return u;
  }

  // ================= flow control =================
  begin(diff: DiffKey) {
    sfx.ensure();
    this.diff = diff;
    this.genWorld();
    this.state = "running";
    this.banner("Day 1 — Make Ready", "Gather, build, and raise an army before dusk.", "info");
    sfx.hornGood();
  }
  toMenu() { this.state = "menu"; this.genWorld(); }
  togglePause() {
    if (this.state === "running") { this.state = "paused"; sfx.click(); }
    else if (this.state === "paused") { this.state = "running"; this.last = performance.now(); sfx.click(); }
  }
  toggleMute() { sfx.setMuted(!sfx.muted); }

  private banner(text: string, sub: string, kind: BannerMsg["kind"]) {
    this.msgs.push({ id: UID++, text, sub, kind, t: 0, ttl: 3.4 });
    if (this.msgs.length > 3) this.msgs.shift();
  }

  // ================= selection & orders =================
  private unitAt(wx: number, wy: number): Unit | null {
    let best: Unit | null = null, bd = 1e9;
    for (const u of this.units) {
      if (u.dead) continue;
      const d = dist2(u.x, u.y, wx, wy);
      if (d < (u.r + 8) * (u.r + 8) && d < bd) { bd = d; best = u; }
    }
    return best;
  }
  private bldAt(wx: number, wy: number): Building | null {
    for (const b of this.buildings) {
      if (Math.abs(wx - b.x) < b.w / 2 + 4 && Math.abs(wy - b.y) < b.h / 2 + 4) return b;
    }
    return null;
  }
  private nodeAt(wx: number, wy: number): ResNode | null {
    for (const n of this.nodes) if (dist2(n.x, n.y, wx, wy) < (n.r + 8) * (n.r + 8)) return n;
    return null;
  }

  private selectAt(sx: number, sy: number) {
    const w = this.screenToWorld(sx, sy);
    const u = this.unitAt(w.x, w.y);
    if (u) {
      this.selBld = null;
      if (u.side === 0) { this.selUnits = [u.id]; sfx.select(); }
      else this.selUnits = [];
      return;
    }
    const b = this.bldAt(w.x, w.y);
    if (b && b.side === 0) { this.selUnits = []; this.selBld = b.id; sfx.select(); return; }
    this.selUnits = []; this.selBld = null;
  }
  private selectRect(x0: number, y0: number, x1: number, y1: number) {
    const a = this.screenToWorld(Math.min(x0, x1), Math.min(y0, y1));
    const b = this.screenToWorld(Math.max(x0, x1), Math.max(y0, y1));
    const picked: number[] = [];
    for (const u of this.units) {
      if (u.side === 0 && !u.dead && u.x >= a.x && u.x <= b.x && u.y >= a.y && u.y <= b.y) picked.push(u.id);
    }
    this.selUnits = picked;
    this.selBld = null;
    if (picked.length) sfx.select();
  }
  selectAllArmy() {
    this.selUnits = this.units.filter((u) => u.side === 0 && !u.dead && u.type !== "villager").map((u) => u.id);
    this.selBld = null;
    if (this.selUnits.length) sfx.select();
  }
  centerHero() { this.cam.x = this.hero.x; this.cam.y = this.hero.y; this.clampCam(); }

  private selSoldiers(): Unit[] {
    return this.selUnits
      .map((id) => this.units.find((u) => u.id === id))
      .filter((u): u is Unit => !!u && !u.dead && u.side === 0 && u.type !== "villager");
  }

  private contextOrder(wx: number, wy: number) {
    const villagers = this.selUnits
      .map((id) => this.units.find((u) => u.id === id))
      .filter((u): u is Unit => !!u && !u.dead && u.side === 0 && u.type === "villager");
    const soldiers = this.selSoldiers();
    if (!villagers.length && !soldiers.length) return;

    const enemy = this.unitAt(wx, wy);
    if (enemy && enemy.side === 1) {
      for (const s of soldiers) this.setOrder(s, "attack", { tgtUnit: enemy.id });
      if (soldiers.length) sfx.click();
      return;
    }
    const b = this.bldAt(wx, wy);
    if (b && b.side === 1) {
      for (const s of soldiers) this.setOrder(s, "attack", { tgtBld: b.id });
      if (soldiers.length) sfx.click();
      return;
    }
    const node = this.nodeAt(wx, wy);
    if (node && villagers.length) {
      for (const v of villagers) this.setOrder(v, "gather", { node: node.id });
      sfx.click();
      return;
    }
    if (b && b.side === 0) {
      if (b.type === "farm" && b.built && villagers.length) {
        for (const v of villagers) this.setOrder(v, "farm", { farm: b.id });
        sfx.click();
        return;
      }
      if (!b.built && villagers.length) {
        for (const v of villagers) this.setOrder(v, "build", { site: b.id });
        sfx.click();
        return;
      }
    }
    // plain move with formation
    const movers = [...soldiers, ...villagers];
    const cols = Math.ceil(Math.sqrt(movers.length));
    movers.forEach((u, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const ox = (col - (cols - 1) / 2) * 30, oy = (row - (Math.ceil(movers.length / cols) - 1) / 2) * 30;
      this.setOrder(u, "move", { x: clamp(wx + ox, 20, WORLD_W - 20), y: clamp(wy + oy, 20, WORLD_H - 20) });
    });
    this.burst(wx, wy, 6, "#e0aa3e", "spark");
    sfx.click();
  }

  private setOrder(u: Unit, kind: OrderKind, refs: Partial<Pick<Unit, "tgtUnit" | "tgtBld" | "node" | "farm" | "site">> & { x?: number; y?: number } = {}) {
    u.order = kind;
    u.tgtUnit = refs.tgtUnit ?? null;
    u.tgtBld = refs.tgtBld ?? null;
    u.node = refs.node ?? null;
    u.farm = refs.farm ?? null;
    u.site = refs.site ?? null;
    u.returning = false; u.carrying = 0; u.carryKind = null;
    if (refs.x !== undefined && refs.y !== undefined) { u.mx = refs.x; u.my = refs.y; u.hasMove = true; }
    else u.hasMove = false;
  }

  orderFollow() {
    const s = this.selSoldiers();
    s.forEach((u, i) => { u.slot = i; this.setOrder(u, "follow"); });
    if (s.length) { this.banner("FOLLOW ME", `${s.length} soldiers form up on your banner.`, "info"); sfx.hornGood(); }
  }
  orderHold() {
    const s = this.selSoldiers();
    for (const u of s) this.setOrder(u, "hold");
    if (s.length) { this.banner("HOLD POSITION", "Shield wall! Stand and fight.", "info"); sfx.hornGood(); }
  }
  orderCharge() {
    const s = this.selSoldiers();
    for (const u of s) this.setOrder(u, "charge");
    if (s.length) { this.banner("CHARGE!", "No quarter given.", "info"); sfx.horn(); }
  }

  warCry() {
    if (this.cryCd > 0 || this.hero.dead) { sfx.error(); return; }
    this.cryCd = CRY_CD;
    this.hero.buffT = CRY_DUR;
    let n = 0;
    for (const u of this.units) {
      if (u.side === 0 && !u.dead && u.type !== "villager" && u.id !== this.hero.id && dist2(u.x, u.y, this.hero.x, this.hero.y) < CRY_RADIUS * CRY_RADIUS) {
        u.buffT = CRY_DUR; n++;
      }
    }
    this.parts.push({ x: this.hero.x, y: this.hero.y, vx: 0, vy: 0, life: 0.7, max: 0.7, size: CRY_RADIUS, color: "#f6d488", kind: "ring" });
    this.burst(this.hero.x, this.hero.y, 26, "#f6d488", "spark");
    this.addText(this.hero.x, this.hero.y - 30, "WAR CRY!", "#f6d488", 16);
    this.shake = Math.max(this.shake, 5);
    sfx.cry();
    if (n) this.banner("WAR CRY", `${n} soldiers surge with fury.`, "good");
  }

  // ================= building / training =================
  setPlacement(type: BuildingType) {
    this.placement = type;
    this.selUnits = []; this.selBld = null;
    this.placeX = Math.round(this.cam.x / 8) * 8;
    this.placeY = Math.round(this.cam.y / 8) * 8;
    this.placeValid = this.canPlace(type, this.placeX, this.placeY);
    sfx.click();
  }
  private canPlace(type: BuildingType, x: number, y: number): boolean {
    const d = BUILDINGS[type];
    if (x - d.w / 2 < 30 || x + d.w / 2 > WORLD_W - 30 || y - d.h / 2 < 30 || y + d.h / 2 > WORLD_H - 30) return false;
    for (const b of this.buildings) {
      if (Math.abs(x - b.x) < (d.w + b.w) / 2 + 10 && Math.abs(y - b.y) < (d.h + b.h) / 2 + 10) return false;
    }
    for (const n of this.nodes) {
      if (dist2(x, y, n.x, n.y) < (n.r + Math.max(d.w, d.h) * 0.55) ** 2) return false;
    }
    for (const w of WATER) if (dist2(x, y, w.x, w.y) < (w.r + 40) ** 2) return false;
    for (const c of RAID_CAMPS) if (dist2(x, y, c.x, c.y) < 170 * 170) return false;
    return true;
  }
  private tryPlace() {
    const type = this.placement;
    if (!type) return;
    const d = BUILDINGS[type];
    if (!this.canPlace(type, this.placeX, this.placeY)) { sfx.error(); return; }
    if (!this.pay(d.cost)) { this.addText(this.placeX, this.placeY, "Need resources", "#e06048", 13); sfx.error(); return; }
    const b = this.addBuilding(type, this.placeX, this.placeY, 0, false);
    this.burst(this.placeX, this.placeY, 10, "#b3925c", "smoke");
    sfx.place();
    // send selected or nearest villagers to build
    let workers = this.selUnits.map((id) => this.units.find((u) => u.id === id)).filter((u): u is Unit => !!u && !u.dead && u.type === "villager");
    if (!workers.length) {
      workers = this.units
        .filter((u) => u.side === 0 && u.type === "villager" && !u.dead)
        .sort((a, bb) => dist2(a.x, a.y, b.x, b.y) - dist2(bb.x, bb.y, b.x, b.y))
        .slice(0, 2);
    }
    for (const v of workers) this.setOrder(v, "build", { site: b.id });
    this.placement = null;
    this.selBld = b.id;
  }

  private pay(cost: Partial<Record<Res, number>>): boolean {
    for (const k of RES_KEYS) if ((cost[k] || 0) > this.res[k]) return false;
    for (const k of RES_KEYS) this.res[k] -= cost[k] || 0;
    return true;
  }
  canAfford(cost: Partial<Record<Res, number>>): boolean {
    return RES_KEYS.every((k) => (cost[k] || 0) <= this.res[k]);
  }

  get popCap() {
    let p = 0;
    for (const b of this.buildings) if (b.side === 0 && b.built) p += BUILDINGS[b.type].pop;
    return p;
  }
  get popUsed() {
    let p = 0;
    for (const u of this.units) if (u.side === 0 && !u.dead) p += UNITS[u.type].pop;
    return p;
  }

  train(bldId: number, type: UnitType) {
    const b = this.buildings.find((x) => x.id === bldId);
    if (!b || !b.built || b.side !== 0) return;
    const d = UNITS[type];
    if (b.queue.length >= 5) { sfx.error(); return; }
    if (this.popUsed + d.pop > this.popCap) { this.banner("More Houses Needed", "You have reached your population limit.", "bad"); sfx.error(); return; }
    if (!this.pay(d.cost)) { sfx.error(); return; }
    b.queue.push({ type, t: 0, total: d.trainTime });
    sfx.train();
  }
  cancelTrain(bldId: number, idx: number) {
    const b = this.buildings.find((x) => x.id === bldId);
    if (!b || !b.queue[idx]) return;
    const q = b.queue.splice(idx, 1)[0];
    const cost = UNITS[q.type].cost;
    for (const k of RES_KEYS) this.res[k] += cost[k] || 0;
    sfx.click();
  }

  // ================= fx helpers =================
  burst(x: number, y: number, n: number, color: string, kind: Particle["kind"]) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(20, kind === "smoke" ? 40 : 130);
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === "smoke" ? 30 : 0), life: rnd(0.25, 0.6), max: 0.6, size: rnd(1.5, kind === "smoke" ? 7 : 3.5), color, kind });
    }
    if (this.parts.length > 450) this.parts.splice(0, this.parts.length - 450);
  }
  addText(x: number, y: number, text: string, color: string, size = 12) {
    this.texts.push({ x: x + rnd(-6, 6), y, text, color, life: 0.9, max: 0.9, size });
    if (this.texts.length > 90) this.texts.shift();
  }

  // ================= combat =================
  private fireArrow(x: number, y: number, tgtUnit: number | null, tgtBld: number | null, dmg: number, side: Side) {
    this.projs.push({ id: UID++, x, y, vx: 1, vy: 0, dmg, side, tgtUnit, tgtBld });
    sfx.arrow();
  }

  private damageUnit(victim: Unit, rawDmg: number, src: Unit | null) {
    if (victim.dead) return;
    const dmg = Math.max(1, Math.round(rawDmg * rnd(0.85, 1.15)));
    victim.hp -= dmg;
    victim.hurtT = 0.15;
    this.addText(victim.x, victim.y - victim.r - 8, String(dmg), src && src.side === 0 ? "#ffe9b0" : "#ff8a70", 12);
    this.burst(victim.x, victim.y, 4, "#a3251d", "dot");
    if (src === this.hero || victim === this.hero) this.shake = Math.max(this.shake, 2.2);
    sfx.hit();
    if (victim.hp <= 0) this.killUnit(victim, src);
  }
  private damageBuilding(b: Building, rawDmg: number) {
    const dmg = Math.max(1, Math.round(rawDmg * rnd(0.85, 1.15)));
    b.hp -= dmg;
    b.flash = 0.12;
    if (Math.random() < 0.4) this.burst(b.x + rnd(-b.w / 3, b.w / 3), b.y + rnd(-b.h / 3, b.h / 3), 2, "#8f8371", "chip");
    if (b.hp <= 0) this.destroyBuilding(b);
  }
  private destroyBuilding(b: Building) {
    const i = this.buildings.indexOf(b);
    if (i >= 0) this.buildings.splice(i, 1);
    this.burst(b.x, b.y, 26, "#8f8371", "chip");
    this.burst(b.x, b.y, 14, "#5c5348", "smoke");
    sfx.death();
    if (b.side === 0) {
      this.banner(`${BUILDINGS[b.type].name} Destroyed`, b.type === "keep" ? "" : "Your realm crumbles.", "bad");
      this.shake = Math.max(this.shake, 8);
      if (b.type === "keep") this.end("defeat", "keep");
    }
  }

  private killUnit(victim: Unit, src: Unit | null) {
    victim.dead = true;
    victim.hp = 0;
    this.burst(victim.x, victim.y, 10, "#8c1f16", "dot");
    sfx.death();
    const def = UNITS[victim.type];
    if (victim.side === 1) {
      this.kills++;
      if (def.bounty > 0) {
        this.res.gold += def.bounty;
        this.addText(victim.x, victim.y - 16, `+${def.bounty} gold`, "#f6d488", 12);
        sfx.coin();
      }
      if (src && src.side === 0) {
        this.renown += def.xp;
        if (src === this.hero) this.gainXp(def.xp);
      }
      if (victim.type === "warlord") {
        this.banner("The Warlord Falls!", "Their banner is trampled in the mud.", "good");
        this.shake = Math.max(this.shake, 7);
      }
    } else {
      if (victim === this.hero) {
        this.burst(victim.x, victim.y, 30, "#8c1f16", "dot");
        this.end("defeat", "hero");
      } else if (victim.type === "villager") {
        this.addText(victim.x, victim.y - 16, "Villager slain", "#ff8a70", 12);
      }
    }
  }

  private gainXp(amt: number) {
    const h = this.hero;
    h.xp += amt;
    while (h.xp >= h.xpNeed && h.level < 20) {
      h.xp -= h.xpNeed;
      h.level++;
      h.xpNeed = Math.round(h.xpNeed * 1.25 + 15);
      h.maxHp += 30;
      h.hp = h.maxHp;
      h.dmg += 3;
      this.parts.push({ x: h.x, y: h.y, vx: 0, vy: 0, life: 0.8, max: 0.8, size: 130, color: "#f6d488", kind: "ring" });
      this.burst(h.x, h.y, 22, "#f6d488", "spark");
      this.banner(`Level ${h.level} — ${titleFor(h.level)}`, "The Warlord grows mightier. +30 HP, +3 Damage.", "good");
      sfx.levelUp();
    }
  }

  private end(result: "victory" | "defeat", reason: "hero" | "keep" | "none") {
    if (this.state === "over") return;
    this.state = "over";
    this.result = result;
    if (result === "victory") sfx.victory(); else sfx.defeat();
    const buildings = this.buildings.filter((b) => b.side === 0 && b.built).length;
    this.onEnd(result, { day: this.day, kills: this.kills, renown: this.renown, buildings, reason });
  }

  // ================= waves =================
  private startRaid() {
    this.wave++;
    this.day = this.wave;
    this.phase = "raid";
    this.phaseT = 0; this.phaseTotal = 1;
    const m = DIFFS[this.diff];
    const comp = waveComp(this.wave);
    let delay = 0;
    let camp = 0;
    for (const type of Object.keys(comp) as UnitType[]) {
      const count = Math.max(1, Math.round((comp[type] || 0) * m.count));
      for (let i = 0; i < count; i++) {
        const c = RAID_CAMPS[camp % RAID_CAMPS.length];
        camp++;
        this.pending.push({ type, x: c.x + rnd(-70, 70), y: c.y + rnd(-70, 70), t: delay });
        delay += this.wave === TOTAL_WAVES ? 0.35 : 0.5;
      }
    }
    this.banner(`Wave ${this.wave} — ${WAVE_NAMES[this.wave - 1]}`, this.wave === TOTAL_WAVES ? "The Bandit Warlord comes himself. End this!" : "Raiders ride from the camps!", "raid");
    this.redFlash = 1;
    this.shake = Math.max(this.shake, 4);
    sfx.horn();
  }

  private waveCleared() {
    const bonus = 60 + this.wave * 30;
    this.res.gold += bonus;
    this.renown += 50 + this.wave * 25;
    this.gainXpWave();
    if (this.wave >= TOTAL_WAVES) { this.end("victory", "none"); return; }
    this.phase = "prep";
    this.day = this.wave + 1;
    this.phaseT = PREP; this.phaseTotal = PREP;
    this.banner(`Wave ${this.wave} Repelled`, `+${bonus} gold plundered. Day ${this.day} dawns.`, "good");
    sfx.hornGood();
  }
  private gainXpWave() {
    if (!this.hero.dead) this.gainXp(25 + this.wave * 5);
  }

  // ================= main loop =================
  private frame(dt: number) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 14);
    this.redFlash = Math.max(0, this.redFlash - dt * 0.8);
    this.msgs.forEach((m) => (m.t += dt));
    this.msgs = this.msgs.filter((m) => m.t < m.ttl);

    if (this.state === "running") {
      this.updateCamera(dt);
      this.update(dt);
    } else if (this.state === "menu") {
      this.cam.x = WORLD_W / 2 + Math.sin(this.time * 0.07) * 260;
      this.cam.y = WORLD_H / 2 + Math.cos(this.time * 0.05) * 140;
      this.updateParticles(dt);
    }
    if (this.state !== "running") this.updateParticles(dt);
    drawWorld(this);
    if (this.mmCtx) drawMinimap(this);

    this.hudT += dt;
    if (this.hudT > 0.1) { this.hudT = 0; this.onHud(this.getHud()); }
  }

  private updateCamera(dt: number) {
    const sp = 620 / this.cam.zoom * dt;
    if (this.keys.has("w") || this.keys.has("arrowup")) this.cam.y -= sp;
    if (this.keys.has("s") || this.keys.has("arrowdown")) this.cam.y += sp;
    if (this.keys.has("a") || this.keys.has("arrowleft")) this.cam.x -= sp;
    if (this.keys.has("d") || this.keys.has("arrowright")) this.cam.x += sp;
    const edge = 26;
    if (this.mouse.inside) {
      if (this.mouse.x < edge) this.cam.x -= sp;
      if (this.mouse.x > this.cssW - edge) this.cam.x += sp;
      if (this.mouse.y < edge) this.cam.y -= sp;
      if (this.mouse.y > this.cssH - edge) this.cam.y += sp;
    }
    this.clampCam();
  }

  private update(dt: number) {
    // phase
    if (this.phase === "prep") {
      this.phaseT -= dt;
      if (this.phaseT <= 0) this.startRaid();
    } else {
      for (let i = this.pending.length - 1; i >= 0; i--) {
        const p = this.pending[i];
        p.t -= dt;
        if (p.t <= 0) {
          this.pending.splice(i, 1);
          const u = this.spawnUnit(p.type, p.x, p.y, 1);
          u.order = "move";
          u.mx = this.keep.x + rnd(-140, 140);
          u.my = this.keep.y + rnd(-140, 140);
          u.hasMove = true;
        }
      }
      if (this.pending.length === 0 && !this.units.some((u) => u.side === 1 && !u.dead)) this.waveCleared();
    }

    if (this.cryCd > 0) this.cryCd = Math.max(0, this.cryCd - dt);

    // hero regen
    if (!this.hero.dead && this.hero.hp < this.hero.maxHp) this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + 2.5 * dt);

    // units
    for (const u of this.units) if (!u.dead) this.updateUnit(u, dt);
    this.separate();
    this.units = this.units.filter((u) => !u.dead);

    // buildings: construction, queues, towers
    for (const b of this.buildings) this.updateBuilding(b, dt);

    // projectiles
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      const tgt = p.tgtUnit !== null ? this.units.find((u) => u.id === p.tgtUnit && !u.dead) : null;
      const tgtB = p.tgtBld !== null ? this.buildings.find((x) => x.id === p.tgtBld) : null;
      if (!tgt && !tgtB) { this.burst(p.x, p.y, 2, "#c8b98a", "dot"); this.projs.splice(i, 1); continue; }
      const tx = tgt ? tgt.x : tgtB!.x, ty = tgt ? tgt.y : tgtB!.y;
      const d = Math.hypot(tx - p.x, ty - p.y);
      const step = 460 * dt;
      if (d <= step + 6) {
        if (tgt) this.damageUnit(tgt, p.dmg, null);
        else this.damageBuilding(tgtB!, p.dmg);
        this.projs.splice(i, 1);
      } else {
        p.vx = (tx - p.x) / d;
        p.vy = (ty - p.y) / d;
        p.x += p.vx * step;
        p.y += p.vy * step;
      }
    }

    this.updateParticles(dt);
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt; t.y -= 26 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      if (p.kind === "chip") p.vy += 200 * dt;
      if (p.kind === "smoke") { p.vy -= 22 * dt; p.vx += Math.sin((p.y + p.x) * 0.05) * 6 * dt; }
    }
  }

  private updateBuilding(b: Building, dt: number) {
    b.flash = Math.max(0, b.flash - dt);
    if (!b.built) {
      // workers contribute from updateUnit; nothing here
      return;
    }
    // ambient village life + burning damage
    if (b.side === 0) {
      if (b.type === "house" && Math.random() < dt * 0.45) {
        this.parts.push({ x: b.x + 15, y: b.y - 24, vx: rnd(-4, 4), vy: -17, life: 1.7, max: 1.7, size: rnd(4, 6), color: "#b8b0a2", kind: "smoke" });
      }
      const frac = b.hp / b.maxHp;
      if (frac < 0.45) {
        if (Math.random() < dt * 8) this.parts.push({ x: b.x + rnd(-b.w / 3, b.w / 3), y: b.y + rnd(-b.h / 3, 0), vx: rnd(-6, 6), vy: -26, life: 1.3, max: 1.3, size: rnd(5, 10), color: "#4a4642", kind: "smoke" });
        if (Math.random() < dt * 7) this.parts.push({ x: b.x + rnd(-b.w / 3, b.w / 3), y: b.y + rnd(-b.h / 4, 0), vx: rnd(-12, 12), vy: rnd(-70, -30), life: 0.5, max: 0.5, size: rnd(1.5, 3), color: Math.random() < 0.5 ? "#e08030" : "#f6b03e", kind: "spark" });
      }
    }
    // training queue
    if (b.queue.length) {
      const q = b.queue[0];
      q.t += dt;
      if (q.t >= q.total) {
        b.queue.shift();
        const d = UNITS[q.type];
        if (this.popUsed + d.pop > this.popCap) {
          // refund if blocked at completion (rare)
          for (const k of RES_KEYS) this.res[k] += d.cost[k] || 0;
        } else {
          const u = this.spawnUnit(q.type, b.x + rnd(-14, 14), b.y + b.h / 2 + 18, 0);
          u.mx = b.x + rnd(-40, 40); u.my = b.y + b.h / 2 + 62; u.hasMove = true; u.order = "move";
          sfx.unitDone();
          this.addText(u.x, u.y - 14, d.name, "#efe3c2", 11);
        }
      }
    }
    // tower
    if (b.type === "tower" && b.side === 0) {
      b.atkT -= dt;
      if (b.atkT <= 0) {
        let best: Unit | null = null, bd = TOWER.range * TOWER.range;
        for (const u of this.units) {
          if (u.side !== 1 || u.dead) continue;
          const d = dist2(u.x, u.y, b.x, b.y);
          if (d < bd) { bd = d; best = u; }
        }
        if (best) {
          b.atkT = TOWER.atkCd;
          this.fireArrow(b.x, b.y - 20, best.id, null, TOWER.dmg, 0);
        } else b.atkT = 0.15;
      }
    }
  }

  // ---------- per-unit logic ----------
  private nearestEnemyUnit(x: number, y: number, maxD: number): Unit | null {
    let best: Unit | null = null, bd = maxD * maxD;
    for (const u of this.units) {
      if (u.dead || u.side !== 1) continue;
      const d = dist2(u.x, u.y, x, y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }
  private nearestPlayerUnit(x: number, y: number, maxD: number): Unit | null {
    let best: Unit | null = null, bd = maxD * maxD;
    for (const u of this.units) {
      if (u.dead || u.side !== 0) continue;
      const d = dist2(u.x, u.y, x, y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }
  private nearestEnemyBuilding(x: number, y: number, side: Side): Building | null {
    let best: Building | null = null, bd = 1e18;
    for (const b of this.buildings) {
      if (b.side === side) continue;
      const d = dist2(b.x, b.y, x, y) * (b.type === "keep" && side === 0 ? 0.55 : 1);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  private updateUnit(u: Unit, dt: number) {
    u.atkT -= dt;
    u.hurtT = Math.max(0, u.hurtT - dt);
    u.buffT = Math.max(0, u.buffT - dt);

    if (u.side === 1) this.updateEnemy(u, dt);
    else if (u.type === "villager") this.updateVillager(u, dt);
    else this.updateSoldier(u, dt);

    // movement integration
    if (u.hasMove) {
      const dx = u.mx - u.x, dy = u.my - u.y;
      const d = Math.hypot(dx, dy);
      const spd = u.speed * (u.buffT > 0 ? 1.35 : 1);
      if (d <= Math.max(6, spd * dt)) {
        u.x = u.mx; u.y = u.my; u.hasMove = false;
        if (u.order === "move") u.order = u.side === 1 ? null : u.order === "move" ? null : u.order;
        if (u.side === 1 && u.order === null) { /* raiders arrive: roam */ }
      } else {
        u.x += (dx / d) * spd * dt;
        u.y += (dy / d) * spd * dt;
        u.dir = Math.atan2(dy, dx);
      }
    }
    u.x = clamp(u.x, 14, WORLD_W - 14);
    u.y = clamp(u.y, 14, WORLD_H - 14);
    this.collideStatic(u);
  }

  private updateEnemy(u: Unit, dt: number) {
    // validate targets
    const tu = u.tgtUnit !== null ? this.units.find((x) => x.id === u.tgtUnit && !x.dead && x.side === 0) : null;
    const tb = u.tgtBld !== null ? this.buildings.find((x) => x.id === u.tgtBld && x.side === 0) : null;
    if (u.tgtUnit !== null && !tu) u.tgtUnit = null;
    if (u.tgtBld !== null && !tb) u.tgtBld = null;

    u.aiT -= dt;
    if (u.aiT <= 0) {
      u.aiT = 0.3;
      if (u.tgtUnit === null && u.tgtBld === null) {
        const aggro = UNITS[u.type].aggro;
        const p = this.nearestPlayerUnit(u.x, u.y, aggro);
        if (p) u.tgtUnit = p.id;
        else {
          const b = this.nearestEnemyBuilding(u.x, u.y, 0);
          if (b) u.tgtBld = b.id;
        }
      }
    }
    // opportunistic engage while marching
    if (u.tgtUnit === null && u.tgtBld === null && u.hasMove) {
      const p = this.nearestPlayerUnit(u.x, u.y, 190);
      if (p) { u.tgtUnit = p.id; u.hasMove = false; }
    }

    if (u.tgtUnit !== null && tu) this.engage(u, tu.x, tu.y, tu.r, dt, tu, null);
    else if (u.tgtBld !== null && tb) this.engage(u, tb.x, tb.y, Math.max(tb.w, tb.h) * 0.45, dt, null, tb);
  }

  private updateSoldier(u: Unit, dt: number) {
    const tu = u.tgtUnit !== null ? this.units.find((x) => x.id === u.tgtUnit && !x.dead && x.side === 1) : null;
    const tb = u.tgtBld !== null ? this.buildings.find((x) => x.id === u.tgtBld && x.side === 1) : null;
    if (u.tgtUnit !== null && !tu) u.tgtUnit = null;
    if (u.tgtBld !== null && !tb) u.tgtBld = null;

    const order = u.order;
    if (order === "follow") {
      const h = this.hero;
      const ang = u.slot * 2.4, rad = 40 + (u.slot % 5) * 16;
      const sx = h.x + Math.cos(ang) * rad, sy = h.y + Math.sin(ang) * rad;
      if (u.tgtUnit === null && dist2(u.x, u.y, sx, sy) > 40 * 40) { u.mx = sx; u.my = sy; u.hasMove = true; }
      else if (u.tgtUnit === null && u.hasMove && dist2(u.x, u.y, u.mx, u.my) < 12 * 12) u.hasMove = false;
      u.aiT -= dt;
      if (u.aiT <= 0) {
        u.aiT = 0.25;
        if (u.tgtUnit === null) {
          const e = this.nearestEnemyUnit(u.x, u.y, 200);
          if (e) { u.tgtUnit = e.id; u.hasMove = false; }
        }
      }
    } else if (order === "hold") {
      u.hasMove = false;
      u.aiT -= dt;
      if (u.aiT <= 0) {
        u.aiT = 0.25;
        if (u.tgtUnit === null) {
          const e = this.nearestEnemyUnit(u.x, u.y, UNITS[u.type].range + 50);
          if (e) u.tgtUnit = e.id;
        }
      }
    } else if (order === "charge") {
      u.aiT -= dt;
      if (u.aiT <= 0 || u.tgtUnit === null) {
        u.aiT = 0.3;
        const e = this.nearestEnemyUnit(u.x, u.y, 100000);
        if (e) { u.tgtUnit = e.id; }
        else {
          const b = this.nearestEnemyBuilding(u.x, u.y, 1);
          if (b) u.tgtBld = b.id;
        }
      }
    } else {
      // idle / move / attack: scan when no explicit target
      u.aiT -= dt;
      if (u.aiT <= 0) {
        u.aiT = 0.3;
        if (u.tgtUnit === null && u.tgtBld === null && (order === null || order === "move")) {
          const e = this.nearestEnemyUnit(u.x, u.y, UNITS[u.type].aggro);
          if (e) { u.tgtUnit = e.id; u.hasMove = false; }
        }
      }
      if (order === "attack" && u.tgtUnit === null && u.tgtBld === null) u.order = null;
    }

    if (u.tgtUnit !== null && tu) this.engage(u, tu.x, tu.y, tu.r, dt, tu, null);
    else if (u.tgtBld !== null && tb) this.engage(u, tb.x, tb.y, Math.max(tb.w, tb.h) * 0.45, dt, null, tb);
    else if (u.tgtUnit === null && u.tgtBld === null && u.order === "attack") u.order = null;
  }

  private updateVillager(u: Unit, dt: number) {
    // attacked? flee to keep
    if (u.hurtT > 0 && u.order !== "move" && this.nearestEnemyUnit(u.x, u.y, 130)) {
      this.setOrder(u, "move", { x: this.keep.x + rnd(-60, 60), y: this.keep.y + this.keep.h / 2 + 40 });
      this.addText(u.x, u.y - 18, "Fleeing!", "#ff8a70", 11);
      return;
    }
    const order = u.order;
    if (order === "gather") {
      const node = u.node !== null ? this.nodes.find((n) => n.id === u.node) : null;
      if (!node) {
        // find nearest of last kind, else idle
        u.order = null; u.node = null;
        return;
      }
      if (!u.returning) {
        const d = Math.hypot(node.x - u.x, node.y - u.y);
        if (d > node.r + 10) { u.mx = node.x; u.my = node.y; u.hasMove = true; }
        else {
          u.hasMove = false;
          u.dir = Math.atan2(node.y - u.y, node.x - u.x);
          u.gatherT += dt;
          if (u.gatherT >= 2) {
            u.gatherT = 0;
            const amt = Math.min(10, node.amount);
            node.amount -= amt;
            u.carrying += amt;
            u.carryKind = node.kind === "tree" ? "wood" : node.kind === "rock" ? "stone" : "gold";
            this.burst(node.x, node.y - 8, 3, node.kind === "tree" ? "#8a6a3a" : node.kind === "rock" ? "#9a938a" : "#f6d488", "chip");
            if (node.kind === "tree") sfx.chop(); else sfx.mine();
            if (node.amount <= 0) {
              const i = this.nodes.indexOf(node);
              if (i >= 0) this.nodes.splice(i, 1);
              u.node = null; u.order = null;
              this.addText(node.x, node.y - 10, "Depleted", "#b3a37c", 11);
            } else if (u.carrying >= 10) {
              u.returning = true;
              u.mx = this.keep.x; u.my = this.keep.y + this.keep.h / 2 + 26; u.hasMove = true;
            }
          }
        }
      } else {
        const d = Math.hypot(u.mx - u.x, u.my - u.y);
        if (!u.hasMove && d < 40) {
          if (u.carryKind) {
            this.res[u.carryKind] += u.carrying;
            this.addText(u.x, u.y - 16, `+${u.carrying} ${u.carryKind}`, u.carryKind === "gold" ? "#f6d488" : "#d8c69a", 11);
            sfx.deposit();
          }
          u.carrying = 0; u.carryKind = null; u.returning = false;
        }
      }
    } else if (order === "farm") {
      const farm = u.farm !== null ? this.buildings.find((b) => b.id === u.farm && b.built && b.type === "farm") : null;
      if (!farm) { u.order = null; u.farm = null; return; }
      const d = Math.hypot(farm.x - u.x, farm.y - u.y);
      if (d > 30) { u.mx = farm.x + rnd(-16, 16); u.my = farm.y + rnd(-16, 16); u.hasMove = true; }
      else {
        u.hasMove = false;
        u.farmT += dt;
        u.farmTick += dt;
        if (u.farmT >= 1) {
          u.farmT -= 1;
          this.res.food += 1.15;
          if (Math.random() < 0.3) this.burst(u.x + rnd(-14, 14), u.y + rnd(-10, 10), 1, "#d9b23e", "dot");
        }
        if (u.farmTick >= 4) {
          u.farmTick = 0;
          this.addText(u.x, u.y - 16, "+food", "#b7cf7a", 10);
          sfx.farmTick();
        }
      }
    } else if (order === "build") {
      const site = u.site !== null ? this.buildings.find((b) => b.id === u.site && !b.built) : null;
      if (!site) { u.order = null; u.site = null; return; }
      const d = Math.hypot(site.x - u.x, site.y - u.y);
      if (d > Math.max(site.w, site.h) * 0.6 + 12) { u.mx = site.x; u.my = site.y + site.h / 2 + 10; u.hasMove = true; }
      else {
        u.hasMove = false;
        u.dir = Math.atan2(site.y - u.y, site.x - u.x);
        const def = BUILDINGS[site.type];
        site.progress = Math.min(1, site.progress + dt / def.buildTime);
        site.hp = Math.max(site.hp, Math.round(site.maxHp * site.progress));
        if (Math.random() < dt * 4) {
          this.burst(site.x + rnd(-site.w / 3, site.w / 3), site.y + rnd(-site.h / 3, site.h / 3), 1, "#b3925c", "chip");
          sfx.hammer();
        }
        if (site.progress >= 1) {
          site.built = true;
          site.hp = site.maxHp;
          this.burst(site.x, site.y, 12, "#f6d488", "spark");
          this.addText(site.x, site.y - site.h / 2 - 10, `${def.name} complete`, "#f6d488", 12);
          sfx.unitDone();
          u.order = null; u.site = null;
        }
      }
    }
  }

  private engage(u: Unit, tx: number, ty: number, tr: number, dt: number, target: Unit | null, targetB: Building | null) {
    const dx = tx - u.x, dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    const reach = u.range + tr + u.r * 0.4;
    const isRanged = u.type === "archer" || u.type === "poacher";
    if (d > reach) {
      u.mx = tx; u.my = ty; u.hasMove = true;
      // archers keep distance
      if (isRanged && d < u.range * 0.45) {
        u.mx = u.x - dx * 0.4; u.my = u.y - dy * 0.4; u.hasMove = true;
      }
    } else {
      u.hasMove = false;
      u.dir = Math.atan2(dy, dx);
      if (u.atkT <= 0) {
        u.atkT = u.atkCd / (u.buffT > 0 ? 1.3 : 1);
        const dmg = u.dmg * (u.buffT > 0 ? 1.5 : 1);
        if (isRanged) this.fireArrow(u.x + Math.cos(u.dir) * 10, u.y + Math.sin(u.dir) * 10, target ? target.id : null, targetB ? targetB.id : null, dmg, u.side);
        else {
          if (target) this.damageUnit(target, dmg, u);
          else if (targetB) this.damageBuilding(targetB, dmg);
          this.burst(tx - Math.cos(u.dir) * tr * 0.4, ty - Math.sin(u.dir) * tr * 0.4, 3, "#e8e2d0", "spark");
          this.parts.push({ x: (u.x + tx) / 2, y: (u.y + ty) / 2 - 8, vx: u.dir, vy: 0, life: 0.15, max: 0.15, size: tr + u.r + 12, color: "#fff3d8", kind: "slash" });
        }
      }
    }
    void dt;
  }

  private separate() {
    const us = this.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      if (a.dead) continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j];
        if (b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.001 && d2 < rr * rr) {
          const d = Math.sqrt(d2);
          const push = ((rr - d) / d) * 0.5;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
      }
    }
  }

  private collideStatic(u: Unit) {
    for (const b of this.buildings) {
      const hw = b.w / 2 + u.r * 0.7, hh = b.h / 2 + u.r * 0.7;
      const dx = u.x - b.x, dy = u.y - b.y;
      if (Math.abs(dx) < hw && Math.abs(dy) < hh) {
        const px = hw - Math.abs(dx), py = hh - Math.abs(dy);
        if (px < py) u.x = b.x + Math.sign(dx || 1) * hw;
        else u.y = b.y + Math.sign(dy || 1) * hh;
      }
    }
    const gathering = u.order === "gather" ? u.node : null;
    for (const n of this.nodes) {
      if (n.id === gathering) continue;
      const dx = u.x - n.x, dy = u.y - n.y;
      const rr = n.r * 0.8 + u.r * 0.7;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.001 && d2 < rr * rr) {
        const d = Math.sqrt(d2);
        u.x = n.x + (dx / d) * rr;
        u.y = n.y + (dy / d) * rr;
      }
    }
  }

  // ================= hud snapshot =================
  getHud(): HudSnapshot {
    let sel: SelInfo = { kind: "none", label: "Nothing selected", counts: {}, total: 0, hp: 0, maxHp: 0, bType: null, built: true, progress: 1, queue: [], trains: [], hasVillager: false, status: "" };
    const b = this.selBld !== null ? this.buildings.find((x) => x.id === this.selBld) : null;
    const picked = this.selUnits.map((id) => this.units.find((u) => u.id === id)).filter((u): u is Unit => !!u && !u.dead);
    if (b) {
      const def = BUILDINGS[b.type];
      sel = {
        kind: b.built ? "building" : "site",
        label: def.name,
        counts: {}, total: 1, hp: Math.max(0, Math.round(b.hp)), maxHp: def.hp,
        bType: b.type, built: b.built, progress: b.progress,
        queue: b.queue.map((q) => ({ ...q })),
        trains: def.trains,
        hasVillager: false,
        status: b.built ? (b.type === "farm" ? "Right-click it with villagers to work" : def.desc) : `Under construction ${Math.round(b.progress * 100)}%`,
      };
    } else if (picked.length === 1) {
      const u = picked[0];
      const def = UNITS[u.type];
      let status = "Idle";
      if (u.order === "gather") status = u.returning ? "Hauling resources" : "Gathering";
      else if (u.order === "farm") status = "Farming";
      else if (u.order === "build") status = "Building";
      else if (u.order === "follow") status = "Following you";
      else if (u.order === "hold") status = "Holding position";
      else if (u.order === "charge") status = "Charging!";
      else if (u.tgtUnit !== null || u.tgtBld !== null) status = "In battle";
      else if (u.hasMove) status = "Moving";
      if (u.type === "hero") status = `${titleFor(u.level)} · ${status}`;
      sel = { kind: "units", label: def.name, counts: { [u.type]: 1 }, total: 1, hp: Math.max(0, Math.round(u.hp)), maxHp: u.maxHp, bType: null, built: true, progress: 1, queue: [], trains: [], hasVillager: u.type === "villager", status };
    } else if (picked.length > 1) {
      const counts: Partial<Record<UnitType, number>> = {};
      for (const u of picked) counts[u.type] = (counts[u.type] || 0) + 1;
      sel = { kind: "units", label: `${picked.length} units`, counts, total: picked.length, hp: 0, maxHp: 0, bType: null, built: true, progress: 1, queue: [], trains: [], hasVillager: picked.some((u) => u.type === "villager"), status: "Right-click to command · F1 Follow · F2 Hold · F3 Charge" };
    }

    const armyCount = this.units.filter((u) => u.side === 0 && !u.dead && u.type !== "villager").length;
    const enemiesLeft = this.units.filter((u) => u.side === 1 && !u.dead).length + this.pending.length;
    return {
      state: this.state, result: this.result,
      res: { ...this.res },
      popUsed: this.popUsed, popCap: this.popCap,
      day: this.day, wave: this.wave, totalWaves: TOTAL_WAVES,
      phase: this.phase, phaseT: this.phaseT, phaseTotal: this.phaseTotal,
      enemiesLeft,
      kills: this.kills, renown: this.renown, armyCount,
      hero: {
        hp: Math.max(0, Math.round(this.hero.hp)), maxHp: this.hero.maxHp,
        level: this.hero.level, xp: Math.round(this.hero.xp), xpNeed: this.hero.xpNeed,
        title: titleFor(this.hero.level), cryCd: this.cryCd, cryCdMax: CRY_CD, buffT: this.hero.buffT,
      },
      sel,
      placement: this.placement,
      msgs: [...this.msgs],
      muted: sfx.muted,
      diffLabel: DIFFS[this.diff].label,
    };
  }

  get placementGhost(): { x: number; y: number; valid: boolean } | null {
    return this.placement ? { x: this.placeX, y: this.placeY, valid: this.placeValid } : null;
  }
  get dragRect() { return this.drag && this.drag.active ? this.drag : null; }
}

export { BUILD_ORDER, BUILDINGS, UNITS, RES_KEYS };
