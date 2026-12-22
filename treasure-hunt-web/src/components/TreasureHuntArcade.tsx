"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Volume2,
  VolumeX,
  Monitor,
  RotateCcw,
  Maximize2,
  Heart,
  Flame,
  Undo2,
  Radar,
  ShieldAlert,
  Sparkles,
  KeyRound,
  Lock,
  Play,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  X,
  Download,
} from "lucide-react";
import {
  createInitialGame,
  enterLevel2,
  enterLevel3,
  getHunterRank,
  getManhattanRadar,
  MAP_COLS,
  MAP_ROWS,
  movePlayerLevel1,
  scanMimic,
  submitLevel2Digit,
  submitLevel3Chest,
  submitLevel3VaultDigit,
  toBin8,
  toggleTorch,
  undoLastMove,
  type GameMode,
  type GameState,
} from "@/lib/gameEngine";
import { playSfx } from "@/lib/sfx";
import {
  EngineInspector,
  type LeaderboardEntry,
} from "@/components/EngineInspector";

const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  { id: "seed-1", player: "Noman_CS006", mode: "TORCH", score: 1120, rank: "S" },
  { id: "seed-2", player: "VaultRunner", mode: "SPEEDRUN", score: 940, rank: "S" },
  { id: "seed-3", player: "BitMaster86", mode: "CLASSIC", score: 690, rank: "A" },
  { id: "seed-4", player: "CoalExplorer", mode: "CLASSIC", score: 470, rank: "A" },
];

export function TreasureHuntArcade() {
  const [playerName, setPlayerName] = useState("NOMAN");
  const [selectedMode, setSelectedMode] = useState<GameMode>("CLASSIC");
  const [sfxOn, setSfxOn] = useState(true);
  const [crtOn, setCrtOn] = useState(true);
  const [paused, setPaused] = useState(false);
  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>(DEFAULT_LEADERBOARD);
  const [filterMode, setFilterMode] = useState<"ALL" | GameMode>("ALL");
  const [asmModalOpen, setAsmModalOpen] = useState(false);
  const [asmSource, setAsmSource] = useState<string>("Loading treasure_hunt.asm...");
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [game, setGame] = useState<GameState>(() => {
    const g = createInitialGame("NOMAN", "CLASSIC", 1120);
    return { ...g, phase: "MENU" };
  });

  // Load persisted leaderboard & player name
  useEffect(() => {
    try {
      const savedName = localStorage.getItem("th8086_player");
      if (savedName) setPlayerName(savedName);
      const savedBoard = localStorage.getItem("th8086_leaderboard");
      if (savedBoard) {
        const parsed = JSON.parse(savedBoard) as LeaderboardEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLeaderboard(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Save score automatically on Victory or Game Over
  const savedRunRef = useRef(false);
  useEffect(() => {
    if (
      (game.phase === "VICTORY" || game.phase === "GAMEOVER") &&
      game.score > 0 &&
      !savedRunRef.current
    ) {
      savedRunRef.current = true;
      const rank = getHunterRank(game.score).grade;
      const entry: LeaderboardEntry = {
        id: `${Date.now()}`,
        player: game.playerName,
        mode: game.mode,
        score: game.score,
        rank,
      };
      setLeaderboard((prev) => {
        const next = [...prev, entry]
          .sort((a, b) => b.score - a.score)
          .slice(0, 20);
        try {
          localStorage.setItem("th8086_leaderboard", JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }
    if (game.phase === "LEVEL1" || game.phase === "MENU") {
      savedRunRef.current = false;
    }
  }, [game.phase, game.score, game.playerName, game.mode]);

  // Fetch real treasure_hunt.asm source for the modal
  useEffect(() => {
    if (!asmModalOpen) return;
    fetch("/treasure_hunt.asm")
      .then((r) => r.text())
      .then((txt) => setAsmSource(txt))
      .catch(() => setAsmSource("; Unable to load treasure_hunt.asm"));
  }, [asmModalOpen]);

  const startNewRun = useCallback(
    (modeOverride?: GameMode) => {
      const modeToUse = modeOverride ?? selectedMode;
      const cleanName = playerName.trim() || "PLAYER";
      try {
        localStorage.setItem("th8086_player", cleanName);
      } catch {
        // Ignore
      }
      setPaused(false);
      setGame((prev) => createInitialGame(cleanName, modeToUse, prev.highScore));
      playSfx("levelWin", sfxOn);
    },
    [playerName, selectedMode, sfxOn]
  );

  const handleMove = useCallback(
    (dr: number, dc: number) => {
      if (paused) return;
      setGame((prev) => {
        if (prev.phase !== "LEVEL1") return prev;
        const { next, sfx } = movePlayerLevel1(prev, dr, dc);
        playSfx(sfx, sfxOn);
        return next;
      });
    },
    [paused, sfxOn]
  );

  const handleTorch = useCallback(() => {
    if (paused) return;
    setGame((prev) => {
      if (prev.phase !== "LEVEL1") return prev;
      playSfx("torch", sfxOn);
      return toggleTorch(prev);
    });
  }, [paused, sfxOn]);

  const handleUndo = useCallback(() => {
    if (paused) return;
    setGame((prev) => {
      if (prev.phase !== "LEVEL1") return prev;
      const { next, didUndo } = undoLastMove(prev);
      playSfx(didUndo ? "undo" : "wall", sfxOn);
      return next;
    });
  }, [paused, sfxOn]);

  const handleScan = useCallback(() => {
    if (paused) return;
    setGame((prev) => {
      if (prev.phase !== "LEVEL1") return prev;
      playSfx("scan", sfxOn);
      return scanMimic(prev);
    });
  }, [paused, sfxOn]);

  const handleDigitInput = useCallback(
    (digit: string) => {
      if (paused) return;
      setGame((prev) => {
        if (prev.phase === "LEVEL2") {
          const { next, sfx } = submitLevel2Digit(prev, digit);
          playSfx(sfx, sfxOn);
          return next;
        }
        if (prev.phase === "LEVEL3_A") {
          const { next, sfx } = submitLevel3Chest(prev, digit);
          playSfx(sfx, sfxOn);
          return next;
        }
        if (prev.phase === "LEVEL3_B") {
          const { next, sfx } = submitLevel3VaultDigit(prev, digit);
          playSfx(sfx, sfxOn);
          return next;
        }
        return prev;
      });
    },
    [paused, sfxOn]
  );

  // Keyboard listener (WASD / Arrows / F / U / E / P / R / 0-9 / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        asmModalOpen
      ) {
        return;
      }
      const key = e.key;
      const upper = key.toUpperCase();

      if (upper === "P" && game.phase !== "MENU") {
        e.preventDefault();
        setPaused((p) => !p);
        return;
      }
      if (upper === "R" && game.phase !== "MENU") {
        e.preventDefault();
        startNewRun();
        return;
      }

      if (paused) return;

      if (game.phase === "LEVEL1") {
        if (upper === "W" || key === "ArrowUp") {
          e.preventDefault();
          handleMove(-1, 0);
        } else if (upper === "S" || key === "ArrowDown") {
          e.preventDefault();
          handleMove(1, 0);
        } else if (upper === "A" || key === "ArrowLeft") {
          e.preventDefault();
          handleMove(0, -1);
        } else if (upper === "D" || key === "ArrowRight") {
          e.preventDefault();
          handleMove(0, 1);
        } else if (upper === "F") {
          e.preventDefault();
          handleTorch();
        } else if (upper === "U") {
          e.preventDefault();
          handleUndo();
        } else if (upper === "E") {
          e.preventDefault();
          handleScan();
        }
      } else if (
        game.phase === "LEVEL2" ||
        game.phase === "LEVEL3_A" ||
        game.phase === "LEVEL3_B"
      ) {
        if (/^[0-9]$/.test(key)) {
          e.preventDefault();
          handleDigitInput(key);
        }
      } else if (key === "Enter") {
        if (game.phase === "LEVEL1_CLEAR") {
          setGame((prev) => enterLevel2(prev));
          playSfx("step", sfxOn);
        } else if (game.phase === "LEVEL2_CLEAR") {
          setGame((prev) => enterLevel3(prev));
          playSfx("step", sfxOn);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    game.phase,
    paused,
    asmModalOpen,
    handleMove,
    handleTorch,
    handleUndo,
    handleScan,
    handleDigitInput,
    startNewRun,
    sfxOn,
  ]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const radar = getManhattanRadar(game.playerRow, game.playerCol);
  const rankInfo = getHunterRank(game.score);

  const renderTileVisual = (tile: string, r: number, c: number) => {
    const isFogged =
      game.torchMode === 1 &&
      (Math.abs(r - game.playerRow) > 1 || Math.abs(c - game.playerCol) > 1);

    if (isFogged) {
      return (
        <div className="flex h-full w-full items-center justify-center rounded-lg border border-slate-800/80 bg-[#050712] text-slate-700">
          <span className="font-arcade text-sm">?</span>
        </div>
      );
    }

    switch (tile) {
      case "#":
        return (
          <div className="flex h-full w-full items-center justify-center rounded-lg border border-indigo-900/80 bg-gradient-to-br from-slate-800 to-slate-900 shadow-inner">
            <div className="h-3/5 w-3/5 rounded-sm border border-indigo-500/20 bg-indigo-950/60" />
          </div>
        );
      case "P":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border-2 border-cyan-400 bg-cyan-500/20 shadow-[0_0_18px_rgba(34,211,238,0.45)]">
            <span className="cyan-glow font-arcade text-base text-cyan-200">P</span>
            <span className="font-mono-code text-[8px] text-cyan-300">HERO</span>
          </div>
        );
      case "*":
        return (
          <div className="flex h-full w-full items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/10">
            <div className="animate-coin flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-400/30 font-arcade text-xs text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.6)]">
              ★
            </div>
          </div>
        );
      case "@":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-emerald-400/50 bg-emerald-500/15 shadow-[0_0_14px_rgba(16,185,129,0.3)]">
            <span className="animate-portal font-arcade text-sm text-emerald-300">@</span>
            <span className="font-mono-code text-[8px] text-emerald-300">WARP</span>
          </div>
        );
      case "G":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border-2 border-fuchsia-500/80 bg-fuchsia-600/20 shadow-[0_0_16px_rgba(217,70,239,0.45)]">
            <ShieldAlert className="h-5 w-5 text-fuchsia-300" />
            <span className="font-mono-code text-[8px] font-bold text-fuchsia-200">
              GUARD
            </span>
          </div>
        );
      case "X":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-rose-500/50 bg-rose-500/15">
            <span className="font-arcade text-sm text-rose-400">X</span>
            <span className="font-mono-code text-[8px] text-rose-300">TRAP</span>
          </div>
        );
      case "M":
        return (
          <div
            className={`flex h-full w-full flex-col items-center justify-center rounded-lg border ${
              game.mimicScanned
                ? game.mimicIsTrap
                  ? "border-rose-400 bg-rose-500/20"
                  : "border-emerald-400 bg-emerald-500/20"
                : "border-purple-400/60 bg-purple-500/15"
            }`}
          >
            <Sparkles
              className={`h-4 w-4 ${
                game.mimicScanned
                  ? game.mimicIsTrap
                    ? "text-rose-300"
                    : "text-emerald-300"
                  : "text-purple-300"
              }`}
            />
            <span className="font-mono-code text-[8px] font-bold text-slate-200">
              {game.mimicScanned
                ? game.mimicIsTrap
                  ? "MIMIC!"
                  : "GOLD!"
                : "MYST?"}
            </span>
          </div>
        );
      case "T":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border-2 border-amber-300 bg-gradient-to-br from-amber-400/30 to-yellow-600/30 shadow-[0_0_20px_rgba(251,191,36,0.55)]">
            <span className="gold-glow font-arcade text-sm text-amber-200">T</span>
            <span className="font-mono-code text-[8px] font-bold text-amber-200">
              CHEST
            </span>
          </div>
        );
      default:
        return (
          <div className="flex h-full w-full items-center justify-center rounded-lg border border-slate-800/50 bg-[#080d1e]">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-700" />
          </div>
        );
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen w-full overflow-x-hidden px-3 py-4 sm:px-6 lg:px-8"
    >
      {crtOn && <div className="crt-overlay fixed inset-0 z-40" />}

      <div className="mx-auto max-w-7xl">
        {/* TOP ARCADE CABINET HEADER */}
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-[#0a0f24]/95 px-4 py-3 shadow-[0_0_30px_rgba(251,191,36,0.08)]">
          <div>
            <div className="font-mono-code text-[10px] tracking-[0.25em] text-amber-400/90">
              1 COIN · 1 PLAY · CS226L 8086 ASSEMBLY CCP
            </div>
            <h1 className="gold-glow mt-1 font-arcade text-lg text-amber-300 sm:text-xl">
              TREASURE HUNT 8086
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono-code text-xs">
            <button
              onClick={() => setSfxOn((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition ${
                sfxOn
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-400"
              }`}
            >
              {sfxOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              SFX: {sfxOn ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => setCrtOn((c) => !c)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition ${
                crtOn
                  ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-300"
                  : "border-slate-700 bg-slate-900 text-slate-400"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              CRT: {crtOn ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => game.phase !== "MENU" && setPaused((p) => !p)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:border-amber-400/50"
            >
              {paused ? "RESUME" : "PAUSE"}
            </button>
            <button
              onClick={() => startNewRun()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:border-amber-400/50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              RESET
            </button>
            <button
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:border-cyan-400/50"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              FULL
            </button>
          </div>
        </header>

        {/* SCOREBOARD HUD STRIP */}
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-[#0b1024]/90 px-3 py-2">
            <div className="font-mono-code text-[10px] text-slate-400">1UP SCORE</div>
            <div className="font-arcade text-sm text-amber-300">
              {String(game.score).padStart(6, "0")}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1024]/90 px-3 py-2">
            <div className="font-mono-code text-[10px] text-slate-400">STAGE / MODE</div>
            <div className="font-mono-code text-sm font-bold text-cyan-300">
              LVL {game.level} · {game.mode}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1024]/90 px-3 py-2">
            <div className="font-mono-code text-[10px] text-slate-400">RELICS (BIN)</div>
            <div className="font-mono-code text-sm font-bold text-emerald-300">
              {toBin8(game.inventoryMask)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b1024]/90 px-3 py-2">
            <div className="font-mono-code text-[10px] text-slate-400">COMBO STREAK</div>
            <div className="font-mono-code text-sm font-bold text-purple-300">
              {game.comboStreak} {game.comboStreak >= 2 ? "· ×2 SHL!" : ""}
            </div>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-800 bg-[#0b1024]/90 px-3 py-2 sm:col-span-1">
            <div className="font-mono-code text-[10px] text-slate-400">
              LIVES / TRIES
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`h-4 w-4 ${
                    i < game.livesLeft
                      ? "fill-rose-500 text-rose-400"
                      : "text-slate-700"
                  }`}
                />
              ))}
              {game.phase === "LEVEL1" && (
                <span className="ml-auto font-mono-code text-xs text-amber-300">
                  {game.movesLeft} mv
                </span>
              )}
            </div>
          </div>
        </div>

        {/* MAIN 2-COLUMN ARCADE CABINET GRID */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT / MAIN GAME PLAYFIELD */}
          <main className="flex flex-col gap-4 lg:col-span-8">
            <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-[#090e22]/95 p-4 shadow-[0_0_40px_rgba(79,70,229,0.14)] sm:p-6">
              {/* STATUS TICKER */}
              <div
                className={`mb-4 rounded-xl border px-3.5 py-2.5 font-mono-code text-xs sm:text-sm ${
                  game.statusTone === "good"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                    : game.statusTone === "danger"
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    : game.statusTone === "warn"
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                    : "border-cyan-500/30 bg-cyan-500/10 text-cyan-200"
                }`}
              >
                &gt; {game.statusMessage}
              </div>

              {/* PHASE: MENU (READY PLAYER ONE) */}
              {game.phase === "MENU" && (
                <div className="mx-auto max-w-lg py-4 text-center">
                  <div className="mb-2 font-mono-code text-xs tracking-[0.25em] text-cyan-300">
                    CLASSIC 8086 ARCADE EDITION
                  </div>
                  <h2 className="gold-glow mb-4 font-arcade text-xl text-amber-300 sm:text-2xl">
                    READY PLAYER ONE
                  </h2>
                  <p className="mb-6 text-sm text-slate-300">
                    Explore the 5×7 Vault Maze, dodge the patrolling Guard, warp
                    through Portals, crack AND/XOR Bitwise Locks, and unlock the
                    clock-randomized Guardian Vault!
                  </p>

                  <div className="mb-4 text-left">
                    <label className="mb-1.5 block font-mono-code text-xs uppercase text-slate-400">
                      Enter Your Name
                    </label>
                    <input
                      type="text"
                      maxLength={14}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="YOUR NAME"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 font-mono-code text-sm uppercase tracking-wider text-amber-200 outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="mb-6 text-left">
                    <div className="mb-1.5 font-mono-code text-xs uppercase text-slate-400">
                      Select Challenge Mode
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(
                        [
                          ["CLASSIC", "15 Moves · Full View"],
                          ["TORCH", "Fog-of-War · +50 Bonus"],
                          ["SPEEDRUN", "12 Moves · ×2 Combo"],
                        ] as const
                      ).map(([m, desc]) => (
                        <button
                          key={m}
                          onClick={() => setSelectedMode(m)}
                          className={`rounded-xl border p-3 text-left transition ${
                            selectedMode === m
                              ? "border-amber-400 bg-amber-400/15 text-amber-200 shadow-[0_0_15px_rgba(251,191,36,0.2)]"
                              : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600"
                          }`}
                        >
                          <div className="font-arcade text-[10px]">{m}</div>
                          <div className="mt-1 font-mono-code text-[11px] text-slate-400">
                            {desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => startNewRun()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-6 py-3.5 font-arcade text-xs text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.45)] transition hover:brightness-110"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    START TREASURE HUNT
                  </button>
                </div>
              )}

              {/* PHASE: LEVEL 1 MAZE */}
              {game.phase === "LEVEL1" && (
                <div>
                  {/* Live Radar & Action Badges */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono-code text-xs">
                    <div className="flex items-center gap-2">
                      <Radar className="h-4 w-4 text-cyan-400" />
                      <span className="text-slate-400">RADAR:</span>
                      <span
                        className={`rounded px-2 py-0.5 font-bold ${
                          radar.label === "HOT!"
                            ? "bg-rose-500/20 text-rose-300"
                            : radar.label === "WARM"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-cyan-500/20 text-cyan-300"
                        }`}
                      >
                        {radar.label} ({radar.detail})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] ${
                          game.torchMode === 1
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        TORCH: {game.torchMode === 1 ? "ON (+50)" : "OFF"}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-cyan-300">
                        UNDO DEPTH: {game.undoStack.length}
                      </span>
                    </div>
                  </div>

                  {/* 5x7 Interactive Maze Grid (Swipe-Enabled) */}
                  <div
                    onTouchStart={(e) => {
                      const t = e.touches[0];
                      touchStartRef.current = { x: t.clientX, y: t.clientY };
                    }}
                    onTouchEnd={(e) => {
                      if (!touchStartRef.current) return;
                      const t = e.changedTouches[0];
                      const dx = t.clientX - touchStartRef.current.x;
                      const dy = t.clientY - touchStartRef.current.y;
                      touchStartRef.current = null;
                      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
                      if (Math.abs(dx) > Math.abs(dy)) {
                        handleMove(0, dx > 0 ? 1 : -1);
                      } else {
                        handleMove(dy > 0 ? 1 : -1, 0);
                      }
                    }}
                    className="mx-auto grid max-w-xl gap-1.5 sm:gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${MAP_COLS}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: MAP_ROWS }).map((_, r) =>
                      Array.from({ length: MAP_COLS }).map((__, c) => {
                        const idx = r * MAP_COLS + c;
                        return (
                          <div key={idx} className="aspect-square">
                            {renderTileVisual(game.map[idx], r, c)}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Arcade Controls: Cross D-Pad + Niche Action Buttons */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    {/* Cross D-Pad */}
                    <div className="mx-auto grid grid-cols-3 gap-1.5 sm:mx-0">
                      <div />
                      <button
                        onClick={() => handleMove(-1, 0)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 active:scale-95"
                        aria-label="Move Up"
                      >
                        <ArrowUp className="h-5 w-5" />
                      </button>
                      <div />
                      <button
                        onClick={() => handleMove(0, -1)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 active:scale-95"
                        aria-label="Move Left"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handleMove(1, 0)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 active:scale-95"
                        aria-label="Move Down"
                      >
                        <ArrowDown className="h-5 w-5" />
                      </button>
                      <button
                        onClick={() => handleMove(0, 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 active:scale-95"
                        aria-label="Move Right"
                      >
                        <ArrowRight className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Niche Action Buttons */}
                    <div className="mx-auto flex flex-wrap justify-center gap-2 sm:mx-0">
                      <button
                        onClick={handleTorch}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 font-mono-code text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
                      >
                        <Flame className="h-4 w-4" />
                        [F] TORCH FOG
                      </button>
                      <button
                        onClick={handleUndo}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2.5 font-mono-code text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25 active:scale-95"
                      >
                        <Undo2 className="h-4 w-4" />
                        [U] LIFO UNDO
                      </button>
                      <button
                        onClick={handleScan}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3.5 py-2.5 font-mono-code text-xs font-bold text-purple-200 transition hover:bg-purple-500/25 active:scale-95"
                      >
                        <Radar className="h-4 w-4" />
                        [E] SCAN CHEST M
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* PHASE: LEVEL 1 CLEAR */}
              {game.phase === "LEVEL1_CLEAR" && (
                <div className="py-10 text-center">
                  <div className="mb-2 font-mono-code text-xs text-emerald-300">
                    RELIC BIT 0 SET · 0000_0001b
                  </div>
                  <h2 className="gold-glow mb-3 font-arcade text-xl text-amber-300">
                    LEVEL 1 CLEARED!
                  </h2>
                  <p className="mb-6 text-sm text-slate-300">
                    Vault Key obtained! Proceed to Level 2 to crack the Ancient
                    Bitwise Cipher Lockbox.
                  </p>
                  <button
                    onClick={() => {
                      setGame((prev) => enterLevel2(prev));
                      playSfx("step", sfxOn);
                    }}
                    className="rounded-xl bg-amber-400 px-6 py-3 font-arcade text-xs text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] hover:brightness-110"
                  >
                    ENTER LEVEL 2 →
                  </button>
                </div>
              )}

              {/* PHASE: LEVEL 2 BITWISE PUZZLES */}
              {game.phase === "LEVEL2" && (
                <div className="mx-auto max-w-md py-4 text-center">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/10 px-3 py-1 font-mono-code text-xs text-cyan-300">
                    <Lock className="h-3.5 w-3.5" />
                    LEVEL 2 · PUZZLE {game.l2Stage} OF 2
                  </div>

                  <div className="my-4 rounded-xl border border-slate-700 bg-[#050816] p-4 font-mono-code">
                    {game.l2Stage === 1 ? (
                      <>
                        <div className="mb-2 text-xs text-amber-300">
                          [AND BITMASK LOCK — Lab 07]
                        </div>
                        <div className="space-y-1 text-lg text-slate-200">
                          <div>
                            Key A = <span className="text-cyan-300">1010b</span> (10)
                          </div>
                          <div>
                            Mask B = <span className="text-purple-300">1100b</span> (12)
                          </div>
                          <div className="border-t border-slate-700 pt-2 text-amber-300">
                            Compute (A AND B) in decimal:
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="mb-2 text-xs text-amber-300">
                          [XOR CIPHER LOCK — Lab 07]
                        </div>
                        <div className="space-y-1 text-lg text-slate-200">
                          <div>
                            Key C = <span className="text-cyan-300">0111b</span> (7)
                          </div>
                          <div>
                            Mask D = <span className="text-purple-300">0010b</span> (2)
                          </div>
                          <div className="border-t border-slate-700 pt-2 text-amber-300">
                            Compute (C XOR D) in decimal:
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button
                        key={d}
                        onClick={() => handleDigitInput(d)}
                        className="rounded-xl border border-cyan-500/35 bg-slate-900 py-3 font-arcade text-sm text-cyan-200 transition hover:border-amber-400 hover:bg-amber-400/20 hover:text-amber-200 active:scale-95"
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PHASE: LEVEL 2 CLEAR */}
              {game.phase === "LEVEL2_CLEAR" && (
                <div className="py-10 text-center">
                  <div className="mb-2 font-mono-code text-xs text-emerald-300">
                    RELIC BITS SET · 0000_0011b
                  </div>
                  <h2 className="gold-glow mb-3 font-arcade text-xl text-amber-300">
                    LEVEL 2 CLEARED!
                  </h2>
                  <p className="mb-6 text-sm text-slate-300">
                    Cipher Gem obtained! Enter the Guardian&apos;s Vault to locate
                    the clock-randomized Master Key chest.
                  </p>
                  <button
                    onClick={() => {
                      setGame((prev) => enterLevel3(prev));
                      playSfx("step", sfxOn);
                    }}
                    className="rounded-xl bg-amber-400 px-6 py-3 font-arcade text-xs text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] hover:brightness-110"
                  >
                    ENTER LEVEL 3 →
                  </button>
                </div>
              )}

              {/* PHASE: LEVEL 3 STAGE A (RANDOMIZED CHEST LINEAR SEARCH) */}
              {game.phase === "LEVEL3_A" && (
                <div className="mx-auto max-w-lg py-4 text-center">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 font-mono-code text-xs text-amber-300">
                    <KeyRound className="h-3.5 w-3.5" />
                    LEVEL 3 · STAGE A — LINEAR SEARCH (INT 1Ah ROTATED)
                  </div>
                  <p className="mb-4 text-sm text-slate-300">
                    6 sealed chests were rotated by the system clock. Click (or
                    type) the chest holding the{" "}
                    <strong className="text-amber-300">LARGEST code</strong> to
                    claim the Master Key!
                  </p>

                  <div className="mb-5 grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {game.vaultChests.map((digit, idx) => (
                      <button
                        key={`${digit}-${idx}`}
                        onClick={() => handleDigitInput(digit)}
                        className="group flex flex-col items-center rounded-xl border border-amber-500/35 bg-slate-900/90 p-3 transition hover:border-amber-300 hover:bg-amber-400/15 active:scale-95"
                      >
                        <span className="font-mono-code text-[10px] text-slate-500">
                          SI={idx}
                        </span>
                        <span className="my-1 font-arcade text-lg text-amber-300 group-hover:scale-110">
                          {digit}
                        </span>
                        <span className="font-mono-code text-[9px] text-cyan-300">
                          CHEST #{idx + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PHASE: LEVEL 3 STAGE B (3-DIGIT GRAND VAULT) */}
              {game.phase === "LEVEL3_B" && (
                <div className="mx-auto max-w-md py-4 text-center">
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 font-mono-code text-xs text-emerald-300">
                    <Lock className="h-3.5 w-3.5" />
                    LEVEL 3 · STAGE B — FINAL 3-DIGIT VAULT LOCK
                  </div>
                  <div className="my-3 rounded-xl border border-slate-700 bg-[#050816] p-3 font-mono-code text-sm text-slate-200">
                    Clue: <span className="text-amber-300">D1 = 2+2</span> ·{" "}
                    <span className="text-cyan-300">D2 = 5-3</span> ·{" "}
                    <span className="text-emerald-300">D3 = 4+3</span>
                  </div>

                  {/* 3-Digit Display Slots */}
                  <div className="my-4 flex justify-center gap-3">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-amber-400/60 bg-slate-950 font-arcade text-xl text-amber-300"
                      >
                        {game.vaultInput[i] ?? "_"}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button
                        key={d}
                        onClick={() => handleDigitInput(d)}
                        className="rounded-xl border border-emerald-500/35 bg-slate-900 py-3 font-arcade text-sm text-emerald-200 transition hover:border-amber-400 hover:bg-amber-400/20 active:scale-95"
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PHASE: VICTORY OR GAME OVER */}
              {(game.phase === "VICTORY" || game.phase === "GAMEOVER") && (
                <div className="py-8 text-center">
                  <div className="mb-2 font-mono-code text-xs uppercase tracking-[0.25em] text-cyan-300">
                    {game.phase === "VICTORY"
                      ? "ALL 3 LEVELS & RELICS UNLOCKED"
                      : "VAULT LOCKDOWN TRIGGERED"}
                  </div>
                  <h2
                    className={`mb-4 font-arcade text-xl sm:text-2xl ${
                      game.phase === "VICTORY"
                        ? "gold-glow text-amber-300"
                        : "text-rose-400"
                    }`}
                  >
                    {game.phase === "VICTORY" ? "GRAND VICTORY!" : "GAME OVER"}
                  </h2>

                  <div className="mx-auto mb-6 grid max-w-md grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4 font-mono-code text-sm">
                    <div className="text-left text-slate-400">PLAYER</div>
                    <div className="text-right font-bold text-slate-100">
                      {game.playerName}
                    </div>
                    <div className="text-left text-slate-400">FINAL SCORE</div>
                    <div className="text-right font-bold text-amber-300">
                      {game.score}
                    </div>
                    <div className="text-left text-slate-400">HUNTER RANK</div>
                    <div className={`text-right font-bold ${rankInfo.color}`}>
                      {rankInfo.title} ({rankInfo.grade})
                    </div>
                    <div className="text-left text-slate-400">RELIC MASK</div>
                    <div className="text-right font-bold text-emerald-300">
                      {toBin8(game.inventoryMask)}
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={() => startNewRun()}
                      className="rounded-xl bg-amber-400 px-6 py-3 font-arcade text-xs text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)] hover:brightness-110"
                    >
                      PLAY AGAIN (R)
                    </button>
                    <button
                      onClick={() =>
                        setGame((prev) => ({ ...prev, phase: "MENU" }))
                      }
                      className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 font-arcade text-xs text-slate-200 hover:border-cyan-400/50"
                    >
                      MAIN MENU
                    </button>
                  </div>
                </div>
              )}

              {/* PAUSE OVERLAY */}
              {paused && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-sm">
                  <div className="gold-glow mb-4 font-arcade text-xl text-amber-300">
                    PAUSED
                  </div>
                  <button
                    onClick={() => setPaused(false)}
                    className="rounded-xl bg-cyan-400 px-6 py-3 font-arcade text-xs text-slate-950"
                  >
                    RESUME (P)
                  </button>
                </div>
              )}
            </div>

            {/* FOOTER CONTROLS LEGEND */}
            <div className="rounded-xl border border-slate-800 bg-[#0b1024]/80 px-4 py-3 font-mono-code text-xs text-slate-400">
              <strong className="text-slate-200">Controls:</strong>{" "}
              <span className="text-cyan-300">W/A/S/D</span> or Arrows to Move ·{" "}
              <span className="text-amber-300">F</span> Torch Fog ·{" "}
              <span className="text-cyan-300">U</span> LIFO Undo ·{" "}
              <span className="text-purple-300">E</span> Scan Chest M ·{" "}
              <span className="text-slate-200">P</span> Pause ·{" "}
              <span className="text-slate-200">R</span> Reset · Swipe Maze on
              Mobile
            </div>
          </main>

          {/* RIGHT SIDEBAR — 8086 ENGINE INSPECTOR + LEADERBOARD + SCORING */}
          <div className="lg:col-span-4">
            <EngineInspector
              game={game}
              leaderboard={leaderboard}
              filterMode={filterMode}
              onFilterMode={setFilterMode}
              onOpenAsmModal={() => setAsmModalOpen(true)}
            />
          </div>
        </div>
      </div>

      {/* FULL 8086 .ASM SOURCE VIEWER MODAL */}
      {asmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-2xl border border-cyan-500/40 bg-[#080d1e] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="font-mono-code text-sm font-bold text-cyan-300">
                treasure_hunt.asm — 16-bit 8086 EMU8086 Source
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="/treasure_hunt.asm"
                  download="treasure_hunt.asm"
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 font-mono-code text-xs font-bold text-slate-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .ASM
                </a>
                <button
                  onClick={() => setAsmModalOpen(false)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono-code text-xs leading-relaxed text-emerald-300">
              {asmSource}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
