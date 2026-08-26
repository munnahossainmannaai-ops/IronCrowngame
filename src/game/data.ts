// ---------- Ironcrown: static data & balance ----------

export const WORLD_W = 2400;
export const WORLD_H = 1600;
export const TOTAL_WAVES = 10;

export type Res = "food" | "wood" | "gold" | "stone";
export const RES_KEYS: Res[] = ["food", "wood", "gold", "stone"];

export type UnitType =
  | "villager"
  | "militia"
  | "archer"
  | "knight"
  | "hero"
  | "bandit"
  | "poacher"
  | "marauder"
  | "brute"
  | "warlord";

export type BuildingType =
  | "keep"
  | "house"
  | "farm"
  | "barracks"
  | "range"
  | "stable"
  | "tower";

export interface UnitDef {
  name: string;
  hp: number;
  dmg: number;
  range: number;
  speed: number;
  atkCd: number;
  radius: number;
  aggro: number;
  pop: number;
  cost: Partial<Record<Res, number>>;
  trainTime: number;
  xp: number;
  bounty: number;
  body: string;
  trim: string;
}

export const UNITS: Record<UnitType, UnitDef> = {
  villager: { name: "Villager", hp: 45, dmg: 3, range: 22, speed: 96, atkCd: 1.1, radius: 8, aggro: 0, pop: 1, cost: { food: 50 }, trainTime: 5, xp: 0, bounty: 0, body: "#c9a86a", trim: "#7d5a2e" },
  militia: { name: "Man-at-Arms", hp: 95, dmg: 9, range: 26, speed: 97, atkCd: 0.9, radius: 10, aggro: 240, pop: 1, cost: { food: 50, gold: 30 }, trainTime: 6, xp: 0, bounty: 0, body: "#93a9ba", trim: "#49596a" },
  archer: { name: "Longbowman", hp: 55, dmg: 7, range: 235, speed: 92, atkCd: 1.15, radius: 9, aggro: 250, pop: 1, cost: { food: 40, gold: 50 }, trainTime: 7, xp: 0, bounty: 0, body: "#7d9464", trim: "#465834" },
  knight: { name: "Knight", hp: 195, dmg: 16, range: 30, speed: 152, atkCd: 0.95, radius: 13, aggro: 260, pop: 2, cost: { food: 80, gold: 120 }, trainTime: 12, xp: 0, bounty: 0, body: "#b9c4cf", trim: "#57657a" },
  hero: { name: "The Warlord", hp: 260, dmg: 18, range: 32, speed: 128, atkCd: 0.8, radius: 12, aggro: 260, pop: 0, cost: {}, trainTime: 0, xp: 0, bounty: 0, body: "#e0b45c", trim: "#7a5c1e" },
  bandit: { name: "Bandit", hp: 55, dmg: 6, range: 24, speed: 88, atkCd: 1.0, radius: 9, aggro: 280, pop: 1, cost: {}, trainTime: 0, xp: 10, bounty: 6, body: "#a5533f", trim: "#5e2a1e" },
  poacher: { name: "Poacher", hp: 42, dmg: 5, range: 215, speed: 82, atkCd: 1.2, radius: 9, aggro: 290, pop: 1, cost: {}, trainTime: 0, xp: 12, bounty: 8, body: "#77713f", trim: "#3d3a1e" },
  marauder: { name: "Marauder", hp: 90, dmg: 10, range: 26, speed: 130, atkCd: 0.85, radius: 10, aggro: 300, pop: 1, cost: {}, trainTime: 0, xp: 16, bounty: 10, body: "#8a3d55", trim: "#471d2c" },
  brute: { name: "Brute", hp: 250, dmg: 16, range: 30, speed: 58, atkCd: 1.25, radius: 14, aggro: 260, pop: 1, cost: {}, trainTime: 0, xp: 30, bounty: 20, body: "#7d6a5a", trim: "#42362c" },
  warlord: { name: "Bandit Warlord", hp: 950, dmg: 26, range: 36, speed: 94, atkCd: 1.0, radius: 16, aggro: 340, pop: 1, cost: {}, trainTime: 0, xp: 150, bounty: 150, body: "#41383f", trim: "#8e2434" },
};

export interface BuildingDef {
  name: string;
  w: number;
  h: number;
  hp: number;
  cost: Partial<Record<Res, number>>;
  buildTime: number;
  pop: number;
  desc: string;
  trains: UnitType[];
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  keep: { name: "Keep", w: 128, h: 118, hp: 1600, cost: {}, buildTime: 0, pop: 10, desc: "Heart of your realm. Trains villagers, stores resources.", trains: ["villager"] },
  house: { name: "House", w: 62, h: 60, hp: 300, cost: { wood: 60 }, buildTime: 8, pop: 5, desc: "+5 population capacity.", trains: [] },
  farm: { name: "Farm", w: 88, h: 84, hp: 220, cost: { wood: 40 }, buildTime: 6, pop: 0, desc: "Send a villager to work it for a steady food supply.", trains: [] },
  barracks: { name: "Barracks", w: 96, h: 84, hp: 520, cost: { wood: 100 }, buildTime: 12, pop: 0, desc: "Trains Men-at-Arms.", trains: ["militia"] },
  range: { name: "Archery Range", w: 92, h: 84, hp: 460, cost: { wood: 90, gold: 30 }, buildTime: 12, pop: 0, desc: "Trains Longbowmen.", trains: ["archer"] },
  stable: { name: "Stable", w: 100, h: 88, hp: 560, cost: { wood: 140, gold: 60 }, buildTime: 15, pop: 0, desc: "Trains Knights.", trains: ["knight"] },
  tower: { name: "Arrow Tower", w: 54, h: 54, hp: 430, cost: { wood: 80, stone: 50 }, buildTime: 10, pop: 0, desc: "Rains arrows on raiders. Needs stone.", trains: [] },
};

export const BUILD_ORDER: BuildingType[] = ["house", "farm", "barracks", "range", "stable", "tower"];

export const TOWER = { range: 240, dmg: 12, atkCd: 1.1 };

export const DIFF_KEYS = ["chieftain", "king", "emperor"] as const;
export type DiffKey = (typeof DIFF_KEYS)[number];
export const DIFFS: Record<DiffKey, { label: string; blurb: string; hp: number; dmg: number; count: number }> = {
  chieftain: { label: "Chieftain", blurb: "Raiders are few and frail.", hp: 0.8, dmg: 0.8, count: 0.8 },
  king: { label: "King", blurb: "The true warlord's trial.", hp: 1.0, dmg: 1.0, count: 1.0 },
  emperor: { label: "Emperor", blurb: "Hordes blacken the hills.", hp: 1.25, dmg: 1.2, count: 1.25 },
};

export const WAVE_NAMES = [
  "Wolves at the Gate",
  "The Red Company",
  "Ash & Arrow",
  "The Boar's Tusks",
  "Night of Knives",
  "The Hollow Horde",
  "Banner of the Serpent",
  "Iron Rain",
  "The Last Levy",
  "The Warlord Comes",
];

export function waveComp(n: number): Partial<Record<UnitType, number>> {
  const c: Partial<Record<UnitType, number>> = {};
  c.bandit = 3 + n;
  if (n >= 2) c.poacher = 1 + Math.floor(n * 0.7);
  if (n >= 3) c.marauder = Math.floor(n * 0.7);
  if (n >= 4) c.brute = Math.floor((n - 2) / 2);
  if (n === 7) c.warlord = 1;
  if (n >= 10) c.warlord = 1;
  return c;
}

export const TITLES = ["Squire", "Soldier", "Knight", "Banneret", "Baron", "Count", "Duke", "Warlord"];
export function titleFor(level: number): string {
  return TITLES[Math.min(Math.max(level - 1, 0), TITLES.length - 1)];
}

export const RAID_CAMPS: { x: number; y: number; label: string }[] = [
  { x: 190, y: 200, label: "North Camp" },
  { x: 2210, y: 760, label: "East Camp" },
  { x: 420, y: 1410, label: "South Camp" },
];

export const WATER: { x: number; y: number; r: number }[] = [
  { x: 2080, y: 320, r: 165 },
  { x: 300, y: 1230, r: 120 },
];
