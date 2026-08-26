import { useEffect, useRef, useState } from "react";
import { Game } from "./game/engine";
import type { HudSnapshot } from "./game/engine";
import { BUILDINGS, BUILD_ORDER, UNITS, RES_KEYS, DIFFS, DIFF_KEYS, TOTAL_WAVES, FORMATIONS, RESEARCH } from "./game/data";
import type { BuildingType, UnitType, DiffKey, Res, Formation } from "./game/data";

// ================= icons =================
const S = ({ children, size = 16, className = "" }: { children: React.ReactNode; size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    {children}
  </svg>
);
const IcWheat = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M12 22V8" /><path d="M12 8c-3 0-4-2.5-4-5 3 0 4 2.5 4 5Z" /><path d="M12 8c3 0 4-2.5 4-5-3 0-4 2.5-4 5Z" /><path d="M12 14c-3 0-4.5-2-4.5-4.5C10.5 9.5 12 11.5 12 14Z" /><path d="M12 14c3 0 4.5-2 4.5-4.5C13.5 9.5 12 11.5 12 14Z" /></S>
);
const IcWood = (p: { size?: number; className?: string }) => (
  <S {...p}><circle cx="7" cy="12" r="4" /><path d="M7 8h11a3 3 0 0 1 0 8H7" /><path d="M7 10.5a1.5 1.5 0 0 1 0 3" /></S>
);
const IcGold = (p: { size?: number; className?: string }) => (
  <S {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><path d="M12 4v2M12 18v2M4 12h2M18 12h2" /></S>
);
const IcStone = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M8 4h8l5 6-4 10H7L3 10Z" /><path d="M3 10h18M8 4l3 6-4 10M16 4l-3 6 4 10" /></S>
);
const IcPop = (p: { size?: number; className?: string }) => (
  <S {...p}><circle cx="12" cy="7" r="4" /><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7" /></S>
);
const IcSword = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M14 4 20 4 20 10 9 21l-4-4L16 6" /><path d="M5 15l4 4M3 21l2-2" /></S>
);
const IcShield = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z" /></S>
);
const IcHorn = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M3 14c8 0 12-4 18-9-1 8-5 14-13 14H5a2 2 0 0 1-2-2Z" /><path d="M8 19v2" /></S>
);
const IcCrown = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M3 18h18l-1.5-9L15 13l-3-7-3 7-4.5-4Z" /></S>
);
const IcSkull = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 5 3.5 6.5V21h9v-3.5C18.5 16 20 14 20 11a8 8 0 0 0-8-8Z" /><circle cx="9" cy="11" r="1.4" /><circle cx="15" cy="11" r="1.4" /><path d="M12 15v2" /></S>
);
const IcHammer = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M14 4 20 10l-3 3-6-6Z" /><path d="M11 7 3 15l3 3 8-8" /></S>
);
const IcPause = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M9 5v14M15 5v14" /></S>
);
const IcPlay = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M7 4 19 12 7 20Z" /></S>
);
const IcSound = ({ muted, size = 16, className = "" }: { muted?: boolean; size?: number; className?: string }) => (
  <S size={size} className={className}><path d="M4 9v6h4l5 4V5L8 9Z" />{muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />}</S>
);
const IcBow = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M5 3c6 2 12 8 14 16" /><path d="M5 3c-1 5 1 12 14 16" /><path d="M5 3 19 19" /></S>
);
const IcHouse = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M4 11 12 4l8 7" /><path d="M6 10v10h12V10" /><path d="M10 20v-5h4v5" /></S>
);
const IcFarm = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M4 20h16M6 20v-5M10 20v-7M14 20v-7M18 20v-5" /><path d="M6 15c-2 0-3-1.5-3-3 2 0 3 1.5 3 3ZM10 13c-2 0-3-1.5-3-3 2 0 3 1.5 3 3ZM14 13c2 0 3-1.5 3-3-2 0-3 1.5-3 3ZM18 15c2 0 3-1.5 3-3-2 0-3 1.5-3 3Z" /></S>
);
const IcTower = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M7 21V8l-2-2V3h3l2 2h4l2-2h3v3l-2 2v13" /><path d="M5 21h14M10 21v-4h4v4" /></S>
);
const IcFlag = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M5 21V4" /><path d="M5 4c4-2 8 2 14 0v9c-6 2-10-2-14 0" /></S>
);
const IcHorse = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M4 20c0-5 2-8 6-9l1-4 3 2c4 1 6 4 6 8l-1 3h-3l1-3c-1-2-3-3-5-3 0 3-1 5-3 6H6l1-3" /></S>
);
const IcKeep = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M4 21V9h3V5h2v2h2V5h2v2h2V5h2v4h3v12" /><path d="M2 21h20M10 21v-5a2 2 0 0 1 4 0v5" /></S>
);
const IcAnvil = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M6 7h12c0 3-2.5 5-6 5h-1v3h3l1 4H9l1-4h3v-3C8.5 12 6 10 6 7Z" /><path d="M4 7h2" /></S>
);
const IcFlame = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M12 3c2 4 6 6 6 10a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5.5C9 9 10 10.5 11 10c-.5-2.5 0-5 1-7Z" /></S>
);
const IcBolt = (p: { size?: number; className?: string }) => (
  <S {...p}><path d="M13 2 4 14h6l-1 8 9-12h-6Z" /></S>
);
const IcCrosshair = (p: { size?: number; className?: string }) => (
  <S {...p}><circle cx="12" cy="12" r="7" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></S>
);

const RES_ICON: Record<Res, (p: { size?: number; className?: string }) => React.ReactElement> = {
  food: IcWheat, wood: IcWood, gold: IcGold, stone: IcStone,
};
const BLD_ICON: Record<BuildingType, (p: { size?: number; className?: string }) => React.ReactElement> = {
  keep: IcKeep, house: IcHouse, farm: IcFarm, barracks: IcSword, range: IcBow, blacksmith: IcAnvil, stable: IcHorse, tower: IcTower,
};
const UNIT_ICON: Record<string, (p: { size?: number; className?: string }) => React.ReactElement> = {
  villager: IcHammer, militia: IcSword, archer: IcBow, knight: IcHorse,
};

// ================= small pieces =================
function Cost({ cost, res }: { cost: Partial<Record<Res, number>>; res: Record<Res, number> }) {
  return (
    <span className="flex items-center gap-1.5">
      {RES_KEYS.filter((k) => cost[k]).map((k) => {
        const I = RES_ICON[k];
        const bad = (cost[k] || 0) > res[k];
        return (
          <span key={k} className={`flex items-center gap-0.5 text-[11px] font-bold ${bad ? "cost-bad" : "text-[#cbbc92]"}`}>
            <I size={11} /> {cost[k]}
          </span>
        );
      })}
    </span>
  );
}

function Bar({ pct, className, fill }: { pct: number; className?: string; fill: string }) {
  return (
    <div className={`relative overflow-hidden bg-black/60 border border-black/60 ${className ?? ""}`}>
      <div className="absolute inset-y-0 left-0 transition-[width] duration-200" style={{ width: `${Math.max(0, Math.min(100, pct * 100))}%`, background: fill }} />
    </div>
  );
}

const bannerStyle: Record<string, { color: string; Icon: (p: { size?: number; className?: string }) => React.ReactElement }> = {
  raid: { color: "#ff7a5c", Icon: IcHorn },
  good: { color: "#f6d488", Icon: IcCrown },
  bad: { color: "#e06048", Icon: IcSkull },
  info: { color: "#efe3c2", Icon: IcFlag },
};

function FormationGlyph({ kind, active }: { kind: Formation; active: boolean }) {
  const col = active ? "#f6d488" : "#8a7a54";
  const dot = (x: number, y: number, k: number) => <circle key={k} cx={x} cy={y} r="1.6" fill={col} />;
  let pts: [number, number][] = [];
  if (kind === "blob") pts = [[6, 6], [12, 6], [18, 6], [6, 12], [12, 12], [18, 12], [6, 18], [12, 18], [18, 18]];
  else if (kind === "line") pts = [[3, 12], [7.5, 12], [12, 12], [16.5, 12], [21, 12]];
  else if (kind === "wedge") pts = [[12, 4], [8, 9], [16, 9], [4, 14], [20, 14], [12, 14], [8, 19], [16, 19]];
  else pts = [[12, 4], [18.5, 7], [20, 14], [15.5, 19.5], [8.5, 19.5], [4, 14], [5.5, 7]];
  return (
    <svg width="24" height="24" viewBox="0 0 24 24">
      {pts.map((p, i) => dot(p[0], p[1], i))}
    </svg>
  );
}

function SkillBtn({
  icon, label, kbd, cd, max, onClick, title, active,
}: {
  icon: React.ReactNode; label: string; kbd: string; cd: number; max: number;
  onClick: () => void; title: string; active?: boolean;
}) {
  const ready = cd <= 0;
  const pct = ready ? 0 : cd / max;
  return (
    <button
      className={`cmd-btn relative !h-11 !w-[62px] overflow-hidden ${active ? "pulse-gold" : ""}`}
      disabled={!ready}
      onClick={onClick}
      title={title}
    >
      {!ready && (
        <span className="absolute inset-0 bg-black/70" style={{ clipPath: `inset(0 0 ${(1 - pct) * 100}% 0)` }} />
      )}
      {icon}
      <span className="font-display text-[8px] font-bold tracking-wide">{ready ? label : `${Math.ceil(cd)}s`}</span>
      <span className="absolute bottom-0.5 right-1 text-[8px] text-[#8a7a54]">{kbd}</span>
    </button>
  );
}

const ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const rom = (n: number) => ROM[Math.max(0, Math.min(ROM.length - 1, n - 1))];

// ================= App =================
export default function App() {
  const cvRef = useRef<HTMLCanvasElement | null>(null);
  const mmRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [diff, setDiff] = useState<DiffKey>("king");
  const [endInfo, setEndInfo] = useState<{ result: "victory" | "defeat" | "tutorial"; stats: { day: number; kills: number; renown: number; buildings: number; reason: string } } | null>(null);
  const [best, setBest] = useState<{ wins: number; renown: number; kills: number; wave: number }>(() => {
    try { return JSON.parse(localStorage.getItem("ironcrown_best") || "") as { wins: number; renown: number; kills: number; wave: number }; }
    catch { return { wins: 0, renown: 0, kills: 0, wave: 0 }; }
  });

  useEffect(() => {
    if (!cvRef.current) return;
    const g = new Game(
      cvRef.current,
      (h) => setHud(h),
      (result, stats) => {
        setEndInfo({ result, stats });
        if (result !== "tutorial") {
          setBest((prev) => {
            const nb = {
              wins: prev.wins + (result === "victory" ? 1 : 0),
              renown: Math.max(prev.renown, stats.renown),
              kills: Math.max(prev.kills, stats.kills),
              wave: Math.max(prev.wave, stats.day),
            };
            try { localStorage.setItem("ironcrown_best", JSON.stringify(nb)); } catch { /* noop */ }
            return nb;
          });
        }
      },
    );
    gameRef.current = g;
    if (mmRef.current) g.attachMinimap(mmRef.current);
    return () => { g.destroy(); gameRef.current = null; };
  }, []);

  const mmCb = (el: HTMLCanvasElement | null) => {
    mmRef.current = el;
    gameRef.current?.attachMinimap(el);
  };

  const g = () => gameRef.current;
  const afford = (cost: Partial<Record<Res, number>>) => !!hud && RES_KEYS.every((k) => (cost[k] || 0) <= hud.res[k]);

  const startGame = () => { setEndInfo(null); g()?.begin(diff); };
  const startTutorial = () => { setEndInfo(null); g()?.beginTutorial(); };
  const toMenu = () => { setEndInfo(null); g()?.toMenu(); };

  const sel = hud?.sel;
  const placing = hud?.placement ?? null;
  const showBuildDock = !!hud && (placing || sel?.hasVillager);
  const showTrainDock = !!hud && sel && (sel.kind === "building" || sel.kind === "site") && sel.trains.length > 0;
  const showOrderDock = !!hud && sel?.kind === "units" && !sel.hasVillager && sel.total > 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none bg-[#120d08]" onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={cvRef} className="absolute inset-0 block h-full w-full cursor-crosshair" />

      {/* ============ HUD (in-game) ============ */}
      {hud && hud.state !== "menu" && (
        <>
          {/* top bar */}
          <div className="panel-iron absolute inset-x-0 top-0 z-20 flex h-12 items-center gap-4 border-x-0 border-t-0 px-3">
            <div className="flex items-center gap-2 text-[#e0aa3e]">
              <IcCrown size={20} />
              <span className="font-display text-sm font-black tracking-[0.18em] text-[#f6d488]">IRONCROWN</span>
              <span className="hidden text-[11px] italic text-[#b3a37c] lg:inline">· {hud.diffLabel}</span>
            </div>
            <div className="mx-1 h-6 w-px bg-[#6b5226]/60" />
            <div className="flex items-center gap-4">
              {RES_KEYS.map((k) => {
                const I = RES_ICON[k];
                return (
                  <span key={k} className="flex items-center gap-1.5" title={k}>
                    <I size={16} className="text-[#e0aa3e]" />
                    <span className="font-body text-sm font-bold tabular-nums text-[#efe3c2]">{Math.floor(hud.res[k])}</span>
                  </span>
                );
              })}
              <span className="flex items-center gap-1.5" title="population">
                <IcPop size={16} className={hud.popUsed >= hud.popCap ? "text-[#e06048]" : "text-[#e0aa3e]"} />
                <span className={`font-body text-sm font-bold tabular-nums ${hud.popUsed >= hud.popCap ? "text-[#e06048]" : "text-[#efe3c2]"}`}>
                  {hud.popUsed}/{hud.popCap}
                </span>
              </span>
              <span
                className="flex items-center gap-1 border border-[#6b5226] bg-[#241b12] px-1.5 py-0.5"
                title={`${hud.ageName} — age up at your Keep`}
              >
                <IcCrown size={13} className="text-[#e0aa3e]" />
                <span className="font-display text-[10px] font-black tracking-[0.1em] text-[#f6d488]">
                  {"I".repeat(hud.age)} · {hud.ageName.replace(" Age", "").toUpperCase()}
                </span>
              </span>
            </div>

            <div className="mx-auto flex items-center gap-3">
              {hud.tutorial ? (
                <span className="flex items-center gap-2 font-display text-xs font-black tracking-[0.18em] text-[#f6d488]">
                  <IcHammer size={14} className="text-[#e0aa3e]" />
                  TRIAL {rom(hud.tutorial.step + 1)} / {rom(hud.tutorial.total)} — {hud.tutorial.title.toUpperCase()}
                </span>
              ) : hud.phase === "prep" ? (
                <>
                  <span className="font-display text-xs font-bold tracking-[0.14em] text-[#cbbc92]">DAY {hud.day}</span>
                  <div className="w-40">
                    <div className="mb-0.5 text-center text-[10px] font-bold tracking-wider text-[#b3a37c]">
                      RAID IN <span className="text-[#f6d488]">{Math.ceil(hud.phaseT)}s</span>
                    </div>
                    <Bar pct={1 - hud.phaseT / hud.phaseTotal} className="h-1.5 w-full" fill="linear-gradient(90deg,#8a6420,#e0aa3e)" />
                  </div>
                  <span className="text-[11px] text-[#b3a37c]">Wave {Math.min(hud.day, hud.totalWaves)}/{hud.totalWaves}</span>
                </>
              ) : (
                <>
                  <span className="torch flex items-center gap-1.5 font-display text-xs font-black tracking-[0.16em] text-[#ff7a5c]">
                    <IcSword size={14} /> RAID {hud.wave}
                  </span>
                  <div className="w-40">
                    <div className="mb-0.5 text-center text-[10px] font-bold tracking-wider text-[#b3a37c]">
                      RAIDERS LEFT <span className="text-[#ff7a5c]">{hud.enemiesLeft}</span>
                    </div>
                    <Bar pct={hud.enemiesLeft > 0 ? 1 : 0} className="h-1.5 w-full" fill="linear-gradient(90deg,#7a2018,#c23b2e)" />
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-[12px] text-[#cbbc92]" title="raiders slain">
                <IcSkull size={15} className="text-[#c23b2e]" /> <b className="tabular-nums">{hud.kills}</b>
              </span>
              <span className="flex items-center gap-1.5 text-[12px] text-[#cbbc92]" title="renown">
                <IcFlag size={15} className="text-[#e0aa3e]" /> <b className="tabular-nums text-[#f6d488]">{hud.renown}</b>
              </span>
              <span className="flex items-center gap-0.5" title="Game speed">
                {[1, 2, 3].map((s) => (
                  <button
                    key={s}
                    onClick={() => g()?.setSpeed(s)}
                    className={`border px-1.5 py-0.5 font-display text-[10px] font-black tabular-nums transition-colors ${
                      hud.speed === s
                        ? "border-[#e0aa3e] bg-[#362816] text-[#f6d488]"
                        : "border-[#5d4820] bg-[#191208] text-[#8a7a54] hover:border-[#8a6a2c] hover:text-[#cbbc92]"
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </span>
              <button className="ghost-btn !px-2.5 !py-1.5" onClick={() => g()?.toggleMute()} title="Mute (M)">
                <IcSound muted={hud.muted} size={15} />
              </button>
              <button className="ghost-btn !px-2.5 !py-1.5" onClick={() => g()?.togglePause()} title="Pause (P)">
                {hud.state === "paused" ? <IcPlay size={15} /> : <IcPause size={15} />}
              </button>
            </div>
          </div>

          {/* banner messages */}
          <div className="pointer-events-none absolute inset-x-0 top-16 z-30 flex flex-col items-center gap-1">
            {hud.msgs.map((m) => {
              const st = bannerStyle[m.kind];
              const I = st.Icon;
              return (
                <div key={m.id} className="banner-msg flex flex-col items-center">
                  <div className="flex items-center gap-2" style={{ color: st.color }}>
                    <I size={20} />
                    <span className="font-display text-2xl font-black tracking-[0.18em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">{m.text}</span>
                    <I size={20} />
                  </div>
                  {m.sub && <span className="font-body text-sm italic text-[#d8c69a] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">{m.sub}</span>}
                </div>
              );
            })}
          </div>

          {/* tutorial coach */}
          {hud.tutorial && (
            <div key={hud.tutorial.step} className="parchment coach-in absolute right-3 top-16 z-30 w-[312px] p-4">
              <div className="flex items-center justify-between border-b border-[#b08c4a]/60 pb-1.5">
                <span className="flex items-center gap-1.5 font-display text-[10px] font-black tracking-[0.22em] text-[#8a5c20]">
                  <IcSword size={12} /> MASTER-AT-ARMS
                </span>
                <span className="font-display text-[11px] font-black text-[#5a3c14]">{rom(hud.tutorial.step + 1)} / {rom(hud.tutorial.total)}</span>
              </div>
              <div className="mt-1.5 font-display text-lg font-black leading-tight text-[#3c2508]">{hud.tutorial.title}</div>
              <p className="mt-1 font-body text-[13px] leading-snug text-[#4d3413]">{hud.tutorial.text}</p>
              {hud.tutorial.progress && (
                <div className="mt-2">
                  <div className="flex justify-between text-[10px] font-bold tracking-wider text-[#8a5c20]">
                    <span>{hud.tutorial.progress.label.toUpperCase()}</span>
                    <span className="tabular-nums">{hud.tutorial.progress.cur}/{hud.tutorial.progress.max}</span>
                  </div>
                  <div className="mt-0.5 h-2 border border-[#8a6a34] bg-[#cdb684]">
                    <div
                      className="h-full transition-[width] duration-300"
                      style={{ width: `${Math.min(100, (hud.tutorial.progress.cur / hud.tutorial.progress.max) * 100)}%`, background: "linear-gradient(90deg,#a3701f,#e0aa3e)" }}
                    />
                  </div>
                </div>
              )}
              <button className="parchment-btn mt-3 w-full py-1 font-display text-[10px] font-black tracking-[0.22em]" onClick={toMenu}>
                ABANDON THE TRIAL
              </button>
            </div>
          )}
        </>
      )}

      {/* ============ bottom bar (always mounted: holds the minimap canvas ref) ============ */}
      {hud && hud.state !== "menu" && (
        <div className="panel-iron absolute inset-x-0 bottom-0 z-20 flex items-stretch gap-2 border-x-0 border-b-0 p-2">
          {/* minimap */}
          <div className="flex flex-col items-center gap-0.5">
            <canvas ref={mmCb} className="h-[104px] w-[160px] cursor-pointer border border-[#6b5226] bg-[#1a140d]" />
            <span className="text-[9px] tracking-[0.2em] text-[#b3a37c]">Realm of Emberfall</span>
          </div>

          {/* command dock */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-1 px-1">
              {placing ? (
                <div className="flex items-center gap-2 text-[12px] text-[#d8c69a]">
                  <IcHammer size={15} className="text-[#e0aa3e]" />
                  <span>
                    Placing <b className="text-[#f6d488]">{BUILDINGS[placing].name}</b> — left-click to build · right-click / Esc to cancel
                  </span>
                </div>
              ) : sel && sel.kind !== "none" ? (
                <div className="flex items-center gap-2 text-[12px] text-[#d8c69a]">
                  <span className="font-display text-[13px] font-bold tracking-wider text-[#f6d488]">{sel.label}</span>
                  {sel.maxHp > 0 && (
                    <span className="tabular-nums text-[#b3a37c]">
                      {sel.hp}/{sel.maxHp}
                    </span>
                  )}
                  <span className="truncate italic text-[#b3a37c]">{sel.status}</span>
                </div>
              ) : (
                <div className="text-[12px] italic text-[#b3a37c]">
                  Drag to select troops · right-click to command · select villagers to build · F1/F2/F3 battlefield orders
                </div>
              )}

              <div className="flex items-end gap-1.5 overflow-x-auto pb-0.5">
                {/* build buttons */}
                {showBuildDock &&
                  BUILD_ORDER.map((bt) => {
                    const def = BUILDINGS[bt];
                    const I = BLD_ICON[bt];
                    const locked = def.needsAge > hud!.age;
                    const ok = afford(def.cost) && !locked;
                    return (
                      <button
                        key={bt}
                        className={`cmd-btn relative ${placing === bt ? "!border-[#e0aa3e] !bg-[#362816]" : ""} ${locked ? "!opacity-50" : ""}`}
                        disabled={!ok}
                        onClick={() => g()?.setPlacement(bt)}
                        title={locked ? `${def.name} — requires the ${def.needsAge === 2 ? "Feudal" : "Castle"} Age` : `${def.name} — ${def.desc}`}
                      >
                        <I size={20} className={locked ? "text-[#8a7a54]" : "text-[#e0aa3e]"} />
                        <span className="font-display text-[9px] font-bold tracking-wide">{def.name.split(" ")[0]}</span>
                        {locked ? (
                          <span className="flex items-center gap-0.5 text-[9px] font-bold text-[#c23b2e]">
                            <IcShield size={9} /> AGE {def.needsAge === 3 ? "III" : "II"}
                          </span>
                        ) : (
                          <Cost cost={def.cost} res={hud!.res} />
                        )}
                      </button>
                    );
                  })}

                {/* train buttons + queue */}
                {showTrainDock && sel && (
                  <>
                    {sel.trains.map((ut) => {
                      const def = UNITS[ut];
                      const I = UNIT_ICON[ut] ?? IcSword;
                      const popOk = hud!.popUsed + def.pop <= hud!.popCap;
                      const ok = afford(def.cost) && popOk && sel.built;
                      return (
                        <button key={ut} className="cmd-btn" disabled={!ok} onClick={() => { const id = g()?.selBld; if (id != null) g()?.train(id, ut); }} title={`${def.name} — ${popOk ? "" : "needs houses · "}${def.trainTime}s`}>
                          <I size={20} className="text-[#e0aa3e]" />
                          <span className="font-display text-[9px] font-bold tracking-wide">{def.name.split("-")[0]}</span>
                          <Cost cost={def.cost} res={hud!.res} />
                        </button>
                      );
                    })}
                    {sel.queue.map((q, i) => (
                      <div key={i} className="relative flex h-16 w-[74px] flex-col items-center justify-center gap-1 border border-[#5d4820] bg-[#191208] px-1">
                        <span className="font-display text-[9px] font-bold tracking-wide text-[#d8c69a]">{UNITS[q.type].name.split("-")[0]}</span>
                        <Bar pct={q.t / q.total} className="h-1.5 w-14" fill="linear-gradient(90deg,#8a6420,#f6d488)" />
                        <button
                          className="absolute right-0.5 top-0.5 px-1 text-[10px] leading-none text-[#b3a37c] hover:text-[#e06048]"
                          onClick={() => { const id = g()?.selBld; if (id != null) g()?.cancelTrain(id, i); }}
                          title="Cancel (refund)"
                        >
                          ✕
                        </button>
                        {i === 0 && <span className="text-[8px] uppercase tracking-widest text-[#8a7a54]">training</span>}
                      </div>
                    ))}
                  </>
                )}

                {/* battlefield orders */}
                {showOrderDock && (
                  <>
                    <button className="cmd-btn" onClick={() => g()?.orderFollow()} title="Follow the Warlord (F1)">
                      <IcFlag size={20} className="text-[#e0aa3e]" />
                      <span className="font-display text-[9px] font-bold tracking-wide">Follow</span>
                      <span className="text-[9px] text-[#8a7a54]"><kbd className="keycap !text-[9px]">F1</kbd></span>
                    </button>
                    <button className="cmd-btn" onClick={() => g()?.orderHold()} title="Hold position (F2)">
                      <IcShield size={20} className="text-[#e0aa3e]" />
                      <span className="font-display text-[9px] font-bold tracking-wide">Hold</span>
                      <span className="text-[9px] text-[#8a7a54]"><kbd className="keycap !text-[9px]">F2</kbd></span>
                    </button>
                    <button className="cmd-btn" onClick={() => g()?.orderCharge()} title="Charge the enemy (F3)">
                      <IcSword size={20} className="text-[#c23b2e]" />
                      <span className="font-display text-[9px] font-bold tracking-wide">Charge</span>
                      <span className="text-[9px] text-[#8a7a54]"><kbd className="keycap !text-[9px]">F3</kbd></span>
                    </button>
                    <button
                      className={`cmd-btn ${hud!.armed ? "!border-[#c23b2e] !bg-[#3a1410]" : ""}`}
                      onClick={() => g()?.toggleArmed()}
                      title="Attack-move: then click ground (A)"
                    >
                      <IcCrosshair size={20} className="text-[#c23b2e]" />
                      <span className="font-display text-[9px] font-bold tracking-wide">{hud!.armed ? "Click ground…" : "Atk-Move"}</span>
                      <span className="text-[9px] text-[#8a7a54]"><kbd className="keycap !text-[9px]">A</kbd></span>
                    </button>
                    <button className="cmd-btn" onClick={() => g()?.stopSelected()} title="Stop all orders (S)">
                      <IcPause size={20} className="text-[#e0aa3e]" />
                      <span className="font-display text-[9px] font-bold tracking-wide">Stop</span>
                      <span className="text-[9px] text-[#8a7a54]"><kbd className="keycap !text-[9px]">S</kbd></span>
                    </button>

                    {/* formation selector */}
                    <div className="ml-1 flex items-center gap-1 self-center border-l border-[#5d4820] pl-2">
                      {FORMATIONS.map((f) => {
                        const active = hud!.formation === f.key;
                        return (
                          <button
                            key={f.key}
                            className={`cmd-btn !h-12 !w-[52px] ${active ? "!border-[#e0aa3e] !bg-[#362816]" : ""}`}
                            onClick={() => g()?.setFormation(f.key)}
                            title={`${f.name} — ${f.blurb}${f.hotkey ? ` (${f.hotkey})` : ""}`}
                          >
                            <FormationGlyph kind={f.key} active={active} />
                            <span className="font-display text-[8px] font-bold tracking-wide">{f.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    {sel && (
                      <div className="ml-1 flex items-center gap-2 pb-2 text-[11px] text-[#cbbc92]">
                        {Object.entries(sel.counts).map(([t, n]) => {
                          const I = UNIT_ICON[t] ?? IcSword;
                          return (
                            <span key={t} className="flex items-center gap-1">
                              <I size={13} className="text-[#e0aa3e]" /> {n}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* keep: age up · blacksmith: research */}
                {sel?.kind === "building" && sel.bType === "keep" && hud!.ageUp && (
                  <div className="flex items-center gap-2 self-center border-l border-[#5d4820] pl-2">
                    <button
                      className="cmd-btn !h-14 !w-auto !flex-row !gap-2 !px-3"
                      disabled={!afford(hud!.ageUp.cost)}
                      onClick={() => g()?.upgradeAge()}
                      title={`Advance to the next age (unlocks at wave ${hud!.ageUp.needWave})`}
                    >
                      <IcCrown size={20} className="text-[#f6d488]" />
                      <span className="flex flex-col items-start leading-tight">
                        <span className="font-display text-[10px] font-black tracking-wide text-[#f6d488]">AGE UP</span>
                        {hud!.wave < hud!.ageUp.needWave ? (
                          <span className="text-[9px] text-[#e06048]">wave {hud!.ageUp.needWave}</span>
                        ) : (
                          <Cost cost={hud!.ageUp.cost} res={hud!.res} />
                        )}
                      </span>
                    </button>
                  </div>
                )}
                {sel?.kind === "building" && sel.bType === "blacksmith" && (
                  <div className="flex items-center gap-1.5 self-center border-l border-[#5d4820] pl-2">
                    {(["weapon", "armor"] as const).map((rk) => {
                      const tier = rk === "weapon" ? hud!.weaponT : hud!.armorT;
                      const maxed = tier >= 3;
                      const cost = maxed ? null : RESEARCH[rk].costs[tier];
                      const I = rk === "weapon" ? IcSword : IcShield;
                      return (
                        <button
                          key={rk}
                          className="cmd-btn !h-14 !w-auto !flex-row !gap-2 !px-3"
                          disabled={maxed || !cost || !afford(cost)}
                          onClick={() => g()?.research(rk)}
                          title={`${RESEARCH[rk].name} ${rk === "weapon" ? "+7% damage" : "+8% health"} per tier`}
                        >
                          <I size={20} className="text-[#e0aa3e]" />
                          <span className="flex flex-col items-start leading-tight">
                            <span className="font-display text-[10px] font-black tracking-wide">{rk === "weapon" ? "WEAPONS" : "ARMOR"}</span>
                            <span className="flex items-center gap-1">
                              {[0, 1, 2].map((i) => (
                                <span key={i} className={`h-1.5 w-3 ${i < tier ? "bg-[#e0aa3e]" : "bg-[#5d4820]"}`} />
                              ))}
                              {maxed ? <span className="ml-1 text-[9px] font-bold text-[#f6d488]">MAX</span> : cost && <Cost cost={cost} res={hud!.res} />}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* hero dock */}
            <div className="panel-edge-t w-[268px] shrink-0 border border-[#6b5226] bg-gradient-to-b from-[#241b12] to-[#170f08] p-2">
              <div className="flex items-center gap-2">
                <div className={`relative flex h-12 w-12 items-center justify-center border ${hud.hero.buffT > 0 ? "pulse-gold border-[#f6d488]" : "border-[#6b5226]"} bg-[#2c2013]`}>
                  <IcCrown size={26} className="text-[#e0aa3e]" />
                  <span className="absolute -bottom-1.5 -right-1.5 border border-[#e0aa3e] bg-[#17100a] px-1 font-display text-[10px] font-black text-[#f6d488]">
                    {hud.hero.level}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-[12px] font-black tracking-wider text-[#f6d488]">WARLORD</span>
                    <span className="text-[10px] italic text-[#b3a37c]">{hud.hero.title}</span>
                  </div>
                  <Bar pct={hud.hero.hp / hud.hero.maxHp} className="mt-1 h-2.5 w-full" fill={hud.hero.hp / hud.hero.maxHp > 0.35 ? "linear-gradient(90deg,#3e6b2c,#7fae4f)" : "linear-gradient(90deg,#7a2018,#c23b2e)"} />
                  <div className="mt-0.5 flex justify-between text-[9px] tabular-nums text-[#b3a37c]">
                    <span>{hud.hero.hp}/{hud.hero.maxHp}</span>
                    <span className="text-[#e0aa3e]">XP {hud.hero.xp}/{hud.hero.xpNeed}</span>
                  </div>
                  <Bar pct={hud.hero.xp / hud.hero.xpNeed} className="mt-0.5 h-1 w-full" fill="linear-gradient(90deg,#8a6420,#f6d488)" />
                </div>
              </div>
              <div className="mt-1.5 flex items-end gap-1">
                <SkillBtn
                  icon={<IcBolt size={16} className="text-[#f6d488]" />}
                  label="CLEAVE" kbd="Q"
                  cd={hud.skills.cleave.cd} max={hud.skills.cleave.max}
                  onClick={() => g()?.cleave()}
                  title="Cleave — sweeping arc damage in front of the Warlord (Q)"
                />
                <SkillBtn
                  icon={<IcFlame size={16} className="text-[#8fd46a]" />}
                  label="RALLY" kbd="E"
                  cd={hud.skills.surge.cd} max={hud.skills.surge.max}
                  onClick={() => g()?.surge()}
                  title="Rally — heal the Warlord and nearby troops (E)"
                />
                <SkillBtn
                  icon={<IcHorn size={16} className="text-[#e0aa3e]" />}
                  label={hud.hero.buffT > 0 ? "RAGING" : "CRY"} kbd="␣"
                  cd={hud.skills.cry.cd} max={hud.skills.cry.max}
                  onClick={() => g()?.warCry()}
                  title="War Cry — empower nearby troops (Space)"
                  active={hud.hero.buffT > 0}
                />
                <button className="cmd-btn !h-11 !w-[46px]" onClick={() => g()?.centerHero()} title="Center on Warlord (H)">
                  <IcCrown size={15} className="text-[#e0aa3e]" />
                  <span className="text-[8px] text-[#8a7a54]">H</span>
                </button>
                <button className="cmd-btn !h-11 !w-[52px]" onClick={() => g()?.selectAllArmy()} title="Select all army (C)">
                  <IcSword size={15} className="text-[#e0aa3e]" />
                  <span className="text-[8px] text-[#8a7a54]">C·{hud.armyCount}</span>
                </button>
              </div>
            </div>
        </div>
      )}

      {/* ============ START SCREEN ============ */}
      {hud?.state === "menu" && (
        <div className="absolute inset-0 z-40 overflow-y-auto scroll-iron">
          <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 30% 20%, rgba(74,106,58,0.5), transparent 55%), radial-gradient(ellipse at 75% 80%, rgba(142,36,52,0.22), transparent 50%), linear-gradient(180deg, rgba(10,8,5,0.82), rgba(10,8,5,0.9))" }} />
          <div className="pointer-events-none absolute inset-0 opacity-[0.05]" style={{ background: "repeating-linear-gradient(45deg, #f6d488 0 1px, transparent 1px 9px)" }} />

          <div className="relative mx-auto flex min-h-full max-w-6xl flex-col px-8 py-8">
            <div className="fade-up flex items-center justify-between">
              <span className="font-display text-[11px] font-bold tracking-[0.34em] text-[#b3a37c]">THE REALM OF EMBERFALL</span>
              <span className="text-[11px] italic text-[#8a7a54]">ten waves stand between you and the crown</span>
            </div>

            <div className="fade-up mt-8 grid gap-10 lg:grid-cols-[1.25fr_1fr]" style={{ animationDelay: "0.08s" }}>
              <div>
                <div className="flex items-center gap-3 text-[#e0aa3e]">
                  <IcSword size={30} className="-scale-x-100" />
                  <IcCrown size={40} className="text-[#f6d488]" />
                  <IcSword size={30} />
                </div>
                <h1 className="font-display mt-3 text-[64px] font-black leading-[0.95] tracking-[0.06em] text-[#efe3c2] drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] sm:text-[84px]">
                  IRON<span className="text-[#e0aa3e]">CROWN</span>
                </h1>
                <div className="mt-2 font-display text-lg font-bold tracking-[0.42em] text-[#c23b2e]">RISE OF THE WARLORD</div>
                <p className="mt-5 max-w-xl font-body text-[15px] leading-relaxed text-[#cbbc92]">
                  The old king is dead and the hills swarm with bandits. Take up your sword, raise a village from the
                  wildwood, and lead your warband in person — <em className="text-[#f6d488]">a warlord fights beside his men</em>.
                  Survive ten raids, slay the Bandit Warlord, and the Ironcrown is yours.
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[
                    { I: IcWood, t: "Gather", d: "Villagers fell trees, quarry stone and mine gold — haul it home before dusk." },
                    { I: IcHammer, t: "Build", d: "Houses, farms, barracks, a blacksmith, stables and arrow towers." },
                    { I: IcSword, t: "Command", d: "F1 follow, F2 hold, F3 charge — plus line, wedge & circle formations." },
                    { I: IcCrown, t: "Lead", d: "Your Warlord levels with every kill and unleashes Cleave, Rally and War Cry." },
                    { I: IcAnvil, t: "Progress", d: "Age up to Feudal & Castle for stronger troops; forge weapons and armor." },
                    { I: IcHorse, t: "War", d: "Knights lance-charge, archers volley, towers rain arrows on the horde." },
                  ].map(({ I, t, d }, i) => (
                    <div key={t} className="fade-up flex gap-3 border border-[#6b5226]/50 bg-[#191208]/70 p-3" style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                      <I size={22} className="mt-0.5 shrink-0 text-[#e0aa3e]" />
                      <div>
                        <div className="font-display text-[13px] font-black tracking-[0.2em] text-[#f6d488]">{t.toUpperCase()}</div>
                        <div className="mt-0.5 text-[12.5px] leading-snug text-[#b3a37c]">{d}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="fade-up flex flex-col" style={{ animationDelay: "0.2s" }}>
                <div className="panel-iron flex-1 p-5">
                  <div className="font-display text-[13px] font-black tracking-[0.28em] text-[#e0aa3e]">CHOOSE YOUR TRIAL</div>
                  <div className="mt-3 flex flex-col gap-2">
                    {DIFF_KEYS.map((k) => {
                      const d = DIFFS[k];
                      const on = diff === k;
                      return (
                        <button
                          key={k}
                          onClick={() => setDiff(k)}
                          className={`flex items-center gap-3 border p-3 text-left transition-all ${on ? "border-[#e0aa3e] bg-[#31240f] shadow-[0_0_16px_rgba(224,170,62,0.25)]" : "border-[#5d4820] bg-[#191208] hover:border-[#8a6a2c]"}`}
                        >
                          <IcShield size={26} className={on ? "text-[#f6d488]" : "text-[#8a6a2c]"} />
                          <span className="flex-1">
                            <span className={`font-display block text-[14px] font-black tracking-[0.18em] ${on ? "text-[#f6d488]" : "text-[#d8c69a]"}`}>{d.label.toUpperCase()}</span>
                            <span className="block text-[12px] italic text-[#b3a37c]">{d.blurb}</span>
                          </span>
                          {on && <IcCrown size={18} className="text-[#e0aa3e]" />}
                        </button>
                      );
                    })}
                  </div>
                  <button className="big-btn mt-5 w-full" onClick={startGame}>
                    Raise Your Banner
                  </button>
                  <button className="ghost-btn mt-2 flex w-full items-center justify-center gap-2" onClick={startTutorial}>
                    <IcHammer size={15} className="text-[#e0aa3e]" />
                    First to War? — Take the Trial (Tutorial)
                  </button>
                  <div className="mt-3 text-center text-[11px] italic text-[#8a7a54]">
                    Defend your keep through {TOTAL_WAVES} waves · your Warlord must survive
                  </div>
                </div>

                <div className="panel-iron mt-3 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[11px] font-black tracking-[0.28em] text-[#e0aa3e]">CHRONICLES</span>
                    <IcFlag size={13} className="text-[#8a6a2c]" />
                  </div>
                  {best.wins + best.renown + best.kills + best.wave > 0 ? (
                    <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                      {[
                        { l: "Crowns", v: best.wins },
                        { l: "Renown", v: best.renown },
                        { l: "Slain", v: best.kills },
                        { l: "Wave", v: best.wave },
                      ].map((s) => (
                        <div key={s.l} className="border border-[#5d4820]/60 bg-[#191208] py-1.5">
                          <div className="font-display text-base font-black tabular-nums text-[#f6d488]">{s.v}</div>
                          <div className="text-[9px] tracking-[0.18em] text-[#8a7a54]">{s.l.toUpperCase()}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-2 text-[11.5px] italic text-[#8a7a54]">No deeds yet inscribed. The heralds await your first war.</div>
                  )}
                </div>

                <div className="panel-iron mt-3 p-4">
                  <div className="font-display text-[11px] font-black tracking-[0.28em] text-[#e0aa3e]">FIELD MANUAL</div>
                  <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[11.5px] text-[#cbbc92]">
                    <span><kbd className="keycap">Drag</kbd> / <kbd className="keycap">Dbl-click</kbd></span><span>select troops · double-click selects all of a kind</span>
                    <span><kbd className="keycap">Right-click</kbd></span><span>move · attack · gather · build · farm · <kbd className="keycap">Shift</kbd>+R-click queues waypoints / patrol</span>
                    <span><kbd className="keycap">F1</kbd> <kbd className="keycap">F2</kbd> <kbd className="keycap">F3</kbd></span><span>follow me · hold · charge</span>
                    <span><kbd className="keycap">F4</kbd> <kbd className="keycap">F5</kbd> <kbd className="keycap">F6</kbd></span><span>line · wedge · circle formation</span>
                    <span><kbd className="keycap">Q</kbd> <kbd className="keycap">E</kbd> <kbd className="keycap">Space</kbd></span><span>Cleave · Rally · War Cry (hero skills)</span>
                    <span><kbd className="keycap">A</kbd> <kbd className="keycap">S</kbd></span><span>attack-move (then click ground) · stop</span>
                    <span><kbd className="keycap">1</kbd>–<kbd className="keycap">3</kbd> / <kbd className="keycap">Shift</kbd>+<kbd className="keycap">1</kbd>–<kbd className="keycap">3</kbd></span><span>recall / assign control groups</span>
                    <span><kbd className="keycap">Arrows</kbd> / <kbd className="keycap">Wheel</kbd></span><span>pan camera · zoom (edges also pan)</span>
                    <span><kbd className="keycap">H</kbd> <kbd className="keycap">C</kbd> <kbd className="keycap">P</kbd> <kbd className="keycap">M</kbd></span><span>hero · select army · pause · mute</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-auto pt-6 text-center text-[10px] tracking-[0.3em] text-[#6b5226]">FORGED IN THE EMBERFALL · ANNO 1187</div>
          </div>
        </div>
      )}

      {/* ============ PAUSE ============ */}
      {hud?.state === "paused" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-[2px]">
          <div className="panel-iron fade-up w-[380px] p-6 text-center">
            <IcShield size={34} className="mx-auto text-[#e0aa3e]" />
            <h2 className="font-display mt-2 text-3xl font-black tracking-[0.2em] text-[#efe3c2]">PARLEY</h2>
            <p className="mt-1 text-[13px] italic text-[#b3a37c]">The battle holds its breath.</p>
            <div className="mt-5 flex flex-col gap-2">
              <button className="big-btn !text-[15px]" onClick={() => g()?.togglePause()}>Resume Battle</button>
              <button className="ghost-btn" onClick={startGame}>Restart the War</button>
              <button className="ghost-btn" onClick={toMenu}>Abandon to Menu</button>
            </div>
            <div className="mt-4 text-[11px] text-[#8a7a54]">F1 follow · F2 hold · F3 charge · F4-6 formations · Q/E/Space skills</div>
          </div>
        </div>
      )}

      {/* ============ END ============ */}
      {hud?.state === "over" && endInfo && endInfo.result === "tutorial" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70">
          <div className="parchment coach-in w-[460px] p-7 text-center">
            <IcCrown size={42} className="mx-auto text-[#a3701f]" />
            <h2 className="font-display mt-2 text-4xl font-black tracking-[0.14em] text-[#3c2508]">TRIAL COMPLETE</h2>
            <p className="mt-2 font-body text-[14px] italic leading-relaxed text-[#4d3413]">
              You gather, build, train and fight — the basics are in your blood. The bandit camps still fester on the
              horizon, and ten raids stand between you and the Ironcrown.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button className="big-btn !text-[15px]" onClick={toMenu}>Now, to the True War</button>
            </div>
            <div className="mt-3 text-[11px] italic text-[#8a5c20]">Your chronicle begins anew in a real battle.</div>
          </div>
        </div>
      )}
      {hud?.state === "over" && endInfo && endInfo.result !== "tutorial" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70">
          <div className="panel-iron fade-up w-[460px] p-7 text-center">
            {endInfo.result === "victory" ? (
              <>
                <IcCrown size={44} className="mx-auto text-[#f6d488]" />
                <h2 className="font-display mt-2 text-4xl font-black tracking-[0.18em] text-[#f6d488] drop-shadow-[0_3px_0_rgba(0,0,0,0.6)]">VICTORY</h2>
                <p className="mt-2 text-[14px] italic leading-relaxed text-[#cbbc92]">
                  The Bandit Warlord lies slain and his horde scatters like crows. The realm of Emberfall is yours —
                  the Ironcrown rests upon a worthy brow.
                </p>
              </>
            ) : (
              <>
                <IcSkull size={44} className="mx-auto text-[#c23b2e]" />
                <h2 className="font-display mt-2 text-4xl font-black tracking-[0.18em] text-[#c23b2e] drop-shadow-[0_3px_0_rgba(0,0,0,0.6)]">DEFEAT</h2>
                <p className="mt-2 text-[14px] italic leading-relaxed text-[#cbbc92]">
                  {endInfo.stats.reason === "hero"
                    ? "Your Warlord has fallen in battle. Without their banner, the warband breaks and the realm is lost."
                    : "The keep has burned to the ground. Emberfall belongs to the raiders now."}
                </p>
              </>
            )}
            <div className="mt-5 grid grid-cols-4 gap-2">
              {[
                { l: "Days", v: endInfo.stats.day },
                { l: "Slain", v: endInfo.stats.kills },
                { l: "Renown", v: endInfo.stats.renown },
                { l: "Works", v: endInfo.stats.buildings },
              ].map((s) => (
                <div key={s.l} className="border border-[#5d4820] bg-[#191208] p-2">
                  <div className="font-display text-xl font-black tabular-nums text-[#f6d488]">{s.v}</div>
                  <div className="text-[10px] tracking-[0.2em] text-[#b3a37c]">{s.l.toUpperCase()}</div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-center gap-2">
              <button className="big-btn !text-[15px]" onClick={startGame}>{endInfo.result === "victory" ? "War Again" : "Rise Again"}</button>
              <button className="ghost-btn self-center" onClick={toMenu}>Main Menu</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


