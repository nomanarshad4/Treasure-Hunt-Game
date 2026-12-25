"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Volume2,
  VolumeX,
  Sparkles,
  RotateCcw,
  Maximize2,
  Flame,
  Undo2,
  Compass,
  ShieldAlert,
  KeyRound,
  Lock,
  Play,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  X,
  Download,
  Pause,
  Crown,
  Award,
} from "lucide-react";
import {
  createInitialGame,
  enterLevel2,
  enterLevel3,
  expireTorchFlash,
  getHunterRank,
  getManhattanRadar,
  getMaxTorchUses,
  MAP_COLS,
  MAP_ROWS,
  MAX_UNDO_USES,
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
import {
  isAudioRunning,
  playSfx,
  subscribeAudioState,
  unlockAudio,
} from "@/lib/sfx";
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

const FIREFLIES = [
  { left: "7%", top: "18%", size: 12, delay: "0s" },
  { left: "22%", top: "74%", size: 10, delay: "1.4s" },
  { left: "46%", top: "12%", size: 9, delay: "2.3s" },
  { left: "72%", top: "82%", size: 13, delay: "0.7s" },
  { left: "92%", top: "30%", size: 11, delay: "1.9s" },
];

/** Glossy Cartoon Gold Star (lit vs wooden unlit, from Refs 1, 4, 6, 7) */
function GameStar({ filled, size = 44 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={filled ? "drop-shadow-[0_4px_6px_rgba(76,33,8,0.55)]" : "opacity-85"}
    >
      <defs>
        <linearGradient id="goldStarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF08A" />
          <stop offset="48%" stopColor="#FFC124" />
          <stop offset="100%" stopColor="#E37B06" />
        </linearGradient>
        <linearGradient id="emptyStarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#80451A" />
          <stop offset="100%" stopColor="#4A2208" />
        </linearGradient>
      </defs>
      <path
        d="M24 4.5l5.9 12 13.2 1.9-9.55 9.3 2.25 13.15L24 34.6l-11.8 6.25 2.25-13.15-9.55-9.3 13.2-1.9L24 4.5z"
        fill={filled ? "url(#goldStarGrad)" : "url(#emptyStarGrad)"}
        stroke="#4C2108"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M24 9.5l3.6 7.3 6.8 1-4.8 4.6"
          fill="none"
          stroke="#FFF9D1"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.75"
        />
      )}
    </svg>
  );
}

/** Glossy Cartoon Red Heart (lit vs dark brown empty, Ref 1) */
function GameHeart({ filled }: { filled: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" className="drop-shadow-[0_2px_0_#3F1C07]">
      <path
        d="M14 24.2C14 24.2 3.2 17.4 3.2 9.8C3.2 6.3 5.9 3.6 9.3 3.6C11.4 3.6 13.2 4.7 14 6.4C14.8 4.7 16.6 3.6 18.7 3.6C22.1 3.6 24.8 6.3 24.8 9.8C24.8 17.4 14 24.2 14 24.2Z"
        fill={filled ? "#FF4252" : "#5B2E14"}
        stroke="#3F1C07"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {filled && (
        <ellipse
          cx="9.3"
          cy="8.6"
          rx="2.3"
          ry="1.3"
          transform="rotate(-25 9.3 8.6)"
          fill="#FFC4C9"
          opacity="0.9"
        />
      )}
    </svg>
  );
}

/** Glossy Cartoon Gold Coin Icon (Refs 1 & 4) */
function GameCoinIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0 drop-shadow-[0_2px_0_#4C2108]">
      <circle cx="18" cy="18" r="15" fill="#FFB91C" stroke="#5A2A06" strokeWidth="3" />
      <circle cx="18" cy="18" r="10.5" fill="#FFDC52" stroke="#D17A08" strokeWidth="2" />
      <text
        x="18"
        y="23"
        textAnchor="middle"
        fill="#A45005"
        fontSize="15"
        fontWeight="900"
        fontFamily="sans-serif"
      >
        ★
      </text>
    </svg>
  );
}

/** Lush Foliage Grass Tuft peeking behind wooden header (Ref 1 & 4) */
function GrassAccent({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 28"
      className={`pointer-events-none h-7 w-14 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M6 26 C4 14, 10 6, 16 4 C14 12, 16 18, 20 22 C20 11, 27 3, 33 2 C31 11, 33 17, 36 22 C39 12, 46 6, 53 7 C48 14, 48 20, 52 26 Z"
        fill="#62C420"
        stroke="#275707"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TreasureHuntArcade() {
  const [playerName, setPlayerName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameMode>("CLASSIC");
  const [sfxOn, setSfxOn] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const unlockedAtRef = useRef<number>(0);
  const [fxOn, setFxOn] = useState(true);
  const [paused, setPaused] = useState(false);
  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>(DEFAULT_LEADERBOARD);
  const [filterMode, setFilterMode] = useState<"ALL" | GameMode>("ALL");
  const [asmModalOpen, setAsmModalOpen] = useState(false);
  const [asmSource, setAsmSource] = useState<string>("Loading treasure_hunt.asm...");
  const containerRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [game, setGame] = useState<GameState>(() => {
    const g = createInitialGame("", "CLASSIC", 1120);
    return { ...g, phase: "MENU" };
  });

  // Eagerly unlock Web Audio on mount & keep retrying on any gesture until running
  useEffect(() => {
    const unsubscribe = subscribeAudioState((running) => {
      if (running && unlockedAtRef.current === 0) {
        unlockedAtRef.current =
          typeof performance !== "undefined" ? performance.now() : Date.now();
      }
      setAudioUnlocked(running);
    });

    const events = [
      "pointerdown",
      "mousedown",
      "click",
      "keydown",
      "touchstart",
    ] as const;

    const cleanup = () => {
      events.forEach((ev) => window.removeEventListener(ev, handleUnlock, true));
    };

    const handleUnlock = () => {
      unlockAudio().then((running) => {
        if (running) cleanup();
      });
    };

    // Try auto-unlocking right on page load (works immediately when browser permits)
    unlockAudio().then((running) => {
      if (!running) {
        events.forEach((ev) =>
          window.addEventListener(ev, handleUnlock, { capture: true })
        );
      }
    });

    return () => {
      unsubscribe();
      cleanup();
    };
  }, []);

  const handleToolbarHover = useCallback(() => {
    playSfx("hover", sfxOn);
  }, [sfxOn]);

  // Load persisted leaderboard (do not auto-fill player name on arrival)
  useEffect(() => {
    try {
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
      const cleanName = playerName.trim();
      if (!cleanName) {
        setNameError("Please enter your name before starting the game!");
        setGame((prev) => ({
          ...prev,
          phase: "MENU",
          statusMessage: "ERROR: Enter your name first before starting the Treasure Hunt!",
          statusTone: "danger",
        }));
        playSfx("wrong", sfxOn);
        nameInputRef.current?.focus();
        return;
      }
      setNameError(null);
      setPaused(false);
      setGame((prev) =>
        createInitialGame(cleanName, modeToUse, prev.highScore, prev.mapId)
      );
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
      const { next, used } = toggleTorch(prev);
      playSfx(used ? "torch" : "wall", sfxOn);
      return next;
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
      if (document.activeElement?.tagName === "INPUT" || asmModalOpen) {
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

  // Auto-fade Torch Flash back to '?' darkness after 2 seconds
  useEffect(() => {
    if (!game.flashLit || paused) return;
    const timer = window.setTimeout(() => {
      setGame((prev) => expireTorchFlash(prev));
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [game.flashLit, paused]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const radar = getManhattanRadar(game.playerRow, game.playerCol, game.map);
  const rankInfo = getHunterRank(game.score);
  const maxMoves = game.mode === "SPEEDRUN" ? 12 : 15;
  const movePct = Math.max(0, Math.min(100, Math.round((game.movesLeft / maxMoves) * 100)));
  const starsEarned =
    game.phase === "GAMEOVER"
      ? 0
      : game.score >= 700
      ? 3
      : game.score >= 300
      ? 2
      : 1;

  // Dynamic top ribbon on the main game board
  const boardRibbon = (() => {
    switch (game.phase) {
      case "MENU":
        return { text: "ADVENTURE QUEST", cls: "ribbon-green" };
      case "LEVEL1":
        return {
          text: `MAP ${game.mapId}/5 · ${game.mapName.toUpperCase()}`,
          cls: "ribbon-green",
        };
      case "LEVEL1_CLEAR":
        return { text: "LEVEL 1 COMPLETE!", cls: "ribbon-gold" };
      case "LEVEL2":
        return { text: "LEVEL 2 · CIPHER LOCK", cls: "ribbon-blue" };
      case "LEVEL2_CLEAR":
        return { text: "LEVEL 2 COMPLETE!", cls: "ribbon-gold" };
      case "LEVEL3_A":
        return { text: "LEVEL 3 · CHEST SEARCH", cls: "ribbon-gold" };
      case "LEVEL3_B":
        return { text: "LEVEL 3 · GRAND VAULT", cls: "ribbon-green" };
      case "VICTORY":
        return { text: "GRAND VICTORY!", cls: "ribbon-gold" };
      case "GAMEOVER":
        return { text: "VAULT LOCKDOWN!", cls: "ribbon-red" };
    }
  })();

  const renderTileVisual = (tile: string, r: number, c: number) => {
    const isFogged =
      game.torchMode === 1 &&
      !game.flashLit &&
      (Math.abs(r - game.playerRow) > 1 || Math.abs(c - game.playerCol) > 1);

    if (isFogged) {
      return (
        <div className="flex h-full w-full items-center justify-center rounded-xl border-2 border-[#1F1829] bg-gradient-to-b from-[#3A304A] to-[#261F33] shadow-inner">
          <span className="game-outline-sm font-game text-lg text-[#9F92B8]">?</span>
        </div>
      );
    }

    switch (tile) {
      case "#":
        return (
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border-2 border-[#251D33] bg-gradient-to-b from-[#6B6182] via-[#544A69] to-[#3E3552] shadow-[inset_0_2px_0_rgba(218,210,240,0.35),inset_0_-3px_0_rgba(25,18,38,0.65)]">
            <div className="h-3/5 w-3/5 rounded-md border border-[#322945] bg-[#463D5B]/75" />
            {(r + c) % 3 === 0 && (
              <span className="absolute top-0.5 right-1 h-2 w-3 rounded-full bg-[#62C420] ring-1 ring-[#265606]" />
            )}
          </div>
        );
      case "P":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-[2.5px] border-[#093D6B] bg-gradient-to-b from-[#55D8FF] via-[#1FA3F2] to-[#0D75C4] shadow-[0_3px_0_#093D6B,inset_0_2px_0_rgba(218,247,255,0.75)]">
            <span className="game-outline-sm font-game text-lg leading-none text-white">
              P
            </span>
            <span className="font-sans text-[8px] font-extrabold tracking-wider text-[#E6F9FF]">
              HERO
            </span>
          </div>
        );
      case "*":
        return (
          <div className="flex h-full w-full items-center justify-center rounded-xl border-2 border-[#A67843] bg-gradient-to-b from-[#F5DDA9] to-[#E2BC7D] shadow-inner">
            <div className="animate-coin flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#6B3604] bg-gradient-to-b from-[#FFE66D] via-[#FFB91C] to-[#DF7C06] shadow-[0_3px_0_#6B3604]">
              <span className="font-game text-xs text-[#6B3304]">★</span>
            </div>
          </div>
        );
      case "@":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-[#255707] bg-gradient-to-b from-[#98EC38] via-[#62C11A] to-[#46960D] shadow-[0_3px_0_#255707,inset_0_2px_0_rgba(235,255,200,0.65)]">
            <span className="animate-portal game-outline-sm font-game text-base leading-none text-white">
              @
            </span>
            <span className="font-sans text-[8px] font-extrabold text-[#F1FFDE]">
              WARP
            </span>
          </div>
        );
      case "G":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-[2.5px] border-[#4A1330] bg-gradient-to-b from-[#D9468F] via-[#B0246B] to-[#83154E] shadow-[0_3px_0_#4A1330,inset_0_2px_0_rgba(255,196,227,0.5)]">
            <ShieldAlert className="h-4 w-4 text-white drop-shadow" />
            <span className="font-sans text-[8px] font-extrabold text-[#FFE3F2]">
              GUARD
            </span>
          </div>
        );
      case "X":
        return (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-[#660D09] bg-gradient-to-b from-[#FF6E61] via-[#E3372C] to-[#B01F18] shadow-[0_3px_0_#660D09,inset_0_2px_0_rgba(255,209,204,0.6)]">
            <span className="game-outline-sm font-game text-base leading-none text-white">
              X
            </span>
            <span className="font-sans text-[8px] font-extrabold text-[#FFE4E1]">
              TRAP
            </span>
          </div>
        );
      case "M":
        return (
          <div
            className={`flex h-full w-full flex-col items-center justify-center rounded-xl border-2 shadow-[0_3px_0_rgba(0,0,0,0.45)] ${
              game.mimicScanned
                ? game.mimicIsTrap
                  ? "border-[#660D09] bg-gradient-to-b from-[#FF6E61] to-[#BA221B]"
                  : "border-[#255707] bg-gradient-to-b from-[#98EC38] to-[#4E9F10]"
                : "border-[#3C1B66] bg-gradient-to-b from-[#B47BFF] via-[#8847DB] to-[#6328B0]"
            }`}
          >
            <Sparkles className="h-4 w-4 text-white drop-shadow" />
            <span className="font-sans text-[8px] font-extrabold text-white">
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
          <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-[2.5px] border-[#663103] bg-gradient-to-b from-[#FFF082] via-[#FFB91C] to-[#DE7704] shadow-[0_3px_0_#663103,0_0_16px_rgba(255,193,36,0.65),inset_0_2px_0_rgba(255,253,225,0.85)]">
            <Crown className="h-4 w-4 text-[#6B3203]" />
            <span className="font-game text-[9px] tracking-wide text-[#5C2902]">
              CHEST
            </span>
          </div>
        );
      default:
        return (
          <div className="flex h-full w-full items-center justify-center rounded-xl border border-[#C69C63] bg-gradient-to-b from-[#F5E0B7] to-[#E7C68E] shadow-inner">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C4965B]" />
          </div>
        );
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen w-full overflow-x-hidden px-3 pt-8 pb-16 sm:px-6 lg:px-8"
    >
      {/* Ambient floating firefly motes */}
      {fxOn &&
        FIREFLIES.map((f, i) => (
          <span
            key={i}
            className="firefly-dot"
            style={{
              left: f.left,
              top: f.top,
              width: f.size,
              height: f.size,
              animationDelay: f.delay,
            }}
          />
        ))}

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* TOP WOODEN GAME BANNER HEADER */}
        <header className="wood-board relative mb-9 flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-3.5">
          {/* Lush grass accents peeking from wooden board edges (Ref 1) */}
          <GrassAccent className="absolute -top-5 left-5 -rotate-6" />
          <GrassAccent className="absolute -top-5 right-8 rotate-6 hidden sm:block" />

          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#5E2A04] bg-gradient-to-b from-[#FFE66D] via-[#FFB91C] to-[#D97506] shadow-[0_4px_0_#5E2A04]">
              <Crown className="h-6 w-6 text-[#5E2A04]" />
            </div>
            <div>
              <div className="inline-block rounded-full border border-[#295B07] bg-[#64C219] px-2.5 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-wider text-white shadow-xs">
                CS226L · 8086 Adventure Edition
              </div>
              <h1 className="game-outline mt-0.5 font-game text-2xl tracking-wide text-[#FFE66D] sm:text-3xl">
                TREASURE HUNT <span className="text-white">8086</span>
              </h1>
            </div>
          </div>

          {/* Chunky Circular Wooden Icon Buttons (Refs 1, 6, 7) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => {
                const now =
                  typeof performance !== "undefined"
                    ? performance.now()
                    : Date.now();
                const justUnlockedByThisClick =
                  unlockedAtRef.current > 0 &&
                  now - unlockedAtRef.current < 300;

                // If SFX is ON and the browser had audio suspended until this click,
                // keep SFX ON and activate sound immediately (no mute -> unmute needed).
                if (sfxOn && (!isAudioRunning() || justUnlockedByThisClick)) {
                  unlockAudio().then(() => playSfx("hover", true));
                  return;
                }
                const nextSfx = !sfxOn;
                setSfxOn(nextSfx);
                if (nextSfx) {
                  unlockAudio().then(() => playSfx("hover", true));
                }
              }}
              onMouseEnter={handleToolbarHover}
              title={
                !sfxOn
                  ? "Enable Sound"
                  : audioUnlocked
                  ? "Mute Sound"
                  : "Click to Activate Sound (or click anywhere)"
              }
              className={`btn-toolbar-pop group inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-game text-xs text-white ${
                sfxOn ? "btn-game-green" : "btn-game-wood opacity-85"
              }`}
            >
              {sfxOn ? (
                <Volume2 className="h-4 w-4 transition-transform duration-200 group-hover:scale-115 group-hover:text-[#FFF3B0]" />
              ) : (
                <VolumeX className="h-4 w-4 transition-transform duration-200 group-hover:scale-115 group-hover:text-[#FFE66D]" />
              )}
              <span className="game-outline-sm transition-colors duration-200 group-hover:text-[#FFF3B0]">
                {sfxOn ? "SFX ON" : "MUTED"}
              </span>
            </button>
            <button
              onClick={() => {
                setFxOn((c) => !c);
                playSfx("hover", sfxOn);
              }}
              onMouseEnter={handleToolbarHover}
              title="Toggle Glow Motes"
              className={`btn-toolbar-pop group inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-game text-xs text-white ${
                fxOn ? "btn-game-gold" : "btn-game-wood opacity-85"
              }`}
            >
              <Sparkles className="h-4 w-4 transition-transform duration-200 group-hover:rotate-12 group-hover:scale-115 group-hover:text-[#FFF7C2]" />
              <span className="game-outline-sm transition-colors duration-200 group-hover:text-[#FFF7C2]">
                {fxOn ? "FX ON" : "FX OFF"}
              </span>
            </button>
            <button
              onClick={() => {
                if (game.phase !== "MENU") {
                  setPaused((p) => !p);
                  playSfx("hover", sfxOn);
                }
              }}
              onMouseEnter={handleToolbarHover}
              title="Pause (P)"
              className="btn-toolbar-pop btn-game-wood group flex h-10 w-10 items-center justify-center rounded-full text-[#FFF5D9] hover:text-[#FFE66D]"
            >
              <Pause className="h-4 w-4 transition-transform duration-200 group-hover:scale-115" />
            </button>
            <button
              onClick={() => startNewRun()}
              onMouseEnter={handleToolbarHover}
              title="Restart Run (R)"
              className="btn-toolbar-pop btn-game-wood group flex h-10 w-10 items-center justify-center rounded-full text-[#FFF5D9] hover:text-[#FFE66D]"
            >
              <RotateCcw className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-90 group-hover:scale-110" />
            </button>
            <button
              onClick={() => {
                playSfx("hover", sfxOn);
                toggleFullscreen();
              }}
              onMouseEnter={handleToolbarHover}
              title="Fullscreen"
              className="btn-toolbar-pop btn-game-wood group flex h-10 w-10 items-center justify-center rounded-full text-[#FFF5D9] hover:text-[#FFE66D]"
            >
              <Maximize2 className="h-4 w-4 transition-transform duration-200 group-hover:scale-120" />
            </button>
          </div>
        </header>

        {/* CHUNKY GAME HUD BAR (Coins, Level, Relics, Combo, Hearts) */}
        <div className="mb-12 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {/* Gold Coin Score Plaque */}
          <div
            onMouseEnter={() => playSfx("hoverHud", sfxOn)}
            className="wood-plaque hud-plaque-hover cursor-pointer flex items-center gap-2.5 rounded-2xl px-3 py-2"
          >
            <GameCoinIcon size={32} />
            <div>
              <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#FFE2B5]">
                SCORE
              </div>
              <div className="game-outline-sm font-game text-xl leading-none text-[#FFE66D]">
                {game.score}
              </div>
            </div>
          </div>

          {/* Stage / Mode Plaque */}
          <div
            onMouseEnter={() => playSfx("hoverHud", sfxOn)}
            className="wood-plaque hud-plaque-hover cursor-pointer flex flex-col justify-center rounded-2xl px-3.5 py-2"
          >
            <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#FFE2B5]">
              STAGE · MODE
            </div>
            <div className="game-outline-sm font-game text-base leading-tight text-white">
              LVL {game.level} ·{" "}
              <span className="text-[#98EC38]">
                {game.phase === "MENU" ? selectedMode : game.mode}
              </span>
            </div>
          </div>

          {/* Relics Bitmask Plaque */}
          <div
            onMouseEnter={() => playSfx("hoverHud", sfxOn)}
            className="wood-plaque hud-plaque-hover cursor-pointer flex flex-col justify-center rounded-2xl px-3.5 py-2"
          >
            <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#FFE2B5]">
              RELICS (BIN)
            </div>
            <div className="font-mono-code text-sm font-extrabold text-[#98EC38] drop-shadow-[0_1px_0_#3F1C07]">
              {toBin8(game.inventoryMask)}
            </div>
          </div>

          {/* Combo Streak Plaque */}
          <div
            onMouseEnter={() => playSfx("hoverHud", sfxOn)}
            className="wood-plaque hud-plaque-hover cursor-pointer flex flex-col justify-center rounded-2xl px-3.5 py-2"
          >
            <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#FFE2B5]">
              COMBO STREAK
            </div>
            <div className="game-outline-sm font-game text-base leading-tight text-[#FFE66D]">
              {game.comboStreak} {game.comboStreak >= 2 ? "· ×2 SHL!" : ""}
            </div>
          </div>

          {/* Glossy Red Hearts + Moves */}
          <div
            onMouseEnter={() => playSfx("hoverHud", sfxOn)}
            className="wood-plaque hud-plaque-hover cursor-pointer col-span-2 flex flex-col justify-center rounded-2xl px-3.5 py-2 sm:col-span-1"
          >
            <div className="flex items-center justify-between font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#FFE2B5]">
              <span>HEARTS</span>
              {game.phase === "LEVEL1" && (
                <span className="rounded-md bg-[#4A2008] px-1.5 py-0.5 font-game text-[11px] text-[#FFE66D]">
                  {game.movesLeft} MV
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <GameHeart key={i} filled={i < game.livesLeft} />
              ))}
            </div>
          </div>
        </div>

        {/* MAIN 2-COLUMN GAME ARENA */}
        <div className="grid grid-cols-1 gap-9 lg:grid-cols-12 lg:gap-10">
          {/* LEFT / MAIN WOODEN QUEST BOARD */}
          <main className="flex flex-col gap-8 lg:col-span-8">
            <div className="wood-board relative rounded-3xl px-4 pt-8 pb-5 sm:px-6 sm:pb-6">
              {/* Overlapping Glossy Ribbon Header */}
              <div
                className={`${boardRibbon.cls} absolute -top-5 left-1/2 -translate-x-1/2 rounded-2xl px-6 py-1 whitespace-nowrap`}
              >
                <span className="game-outline-sm font-ribbon text-xl uppercase text-white sm:text-2xl">
                  {boardRibbon.text}
                </span>
              </div>

              {/* IN-GAME QUEST BANNER TICKER */}
              <div
                className={`mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 rounded-2xl border-[2.5px] px-4 py-2.5 text-left font-sans text-xs font-bold shadow-inner sm:text-sm ${
                  game.statusTone === "good"
                    ? "border-[#285E08] bg-[#E5FAD2] text-[#235208]"
                    : game.statusTone === "danger"
                    ? "border-[#7A140F] bg-[#FFE0DD] text-[#7A140F]"
                    : game.statusTone === "warn"
                    ? "border-[#8C4D06] bg-[#FFF1C7] text-[#7A3F05]"
                    : "border-[#784214] bg-[#FFF4DC] text-[#4C230A]"
                }`}
              >
                {(() => {
                  const icon =
                    game.statusTone === "good"
                      ? "⭐"
                      : game.statusTone === "danger"
                      ? "⚠️"
                      : game.statusTone === "warn"
                      ? "🧭"
                      : "📜";
                  const mapMatch = game.statusMessage.match(
                    /^(MAP #\d+)\s*\(([^)]+)\)\s*[—-]\s*(.*)$/
                  );
                  if (!mapMatch) {
                    return (
                      <div className="flex w-full items-center gap-2.5">
                        <span className="shrink-0 text-base">{icon}</span>
                        <span>{game.statusMessage}</span>
                      </div>
                    );
                  }
                  const [, mapNum, mapTitle, rest] = mapMatch;
                  return (
                    <>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="shrink-0 text-base">{icon}</span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#6B3504] bg-gradient-to-b from-[#FFE270] via-[#F7AC1B] to-[#DE8207] px-2.5 py-0.5 text-xs font-extrabold text-[#3E1A04] shadow-[0_2px_0_#6B3504,inset_0_1px_0_rgba(255,253,228,0.85)]">
                          <span className="rounded-full bg-[#4A2008] px-1.5 py-0.5 font-mono-code text-[10px] leading-none font-extrabold text-[#FFE66D]">
                            {mapNum}
                          </span>
                          <span className="tracking-wide">{mapTitle}</span>
                        </span>
                      </div>
                      <span className="ml-auto text-right">{rest}</span>
                    </>
                  );
                })()}
              </div>

              {/* PHASE: MENU — Pinned Parchment Quest Board */}
              {game.phase === "MENU" && (
                <div className="parchment-scroll mx-auto max-w-xl rounded-2xl p-5 text-center sm:p-7">
                  <h2 className="game-outline mb-5 inline-block origin-center scale-y-[0.86] font-headline text-3xl uppercase leading-none tracking-[0.02em] text-[#FFB81C] sm:text-4xl">
                    READY, EXPLORER?
                  </h2>

                  {/* Player Name Wooden Input */}
                  <div className="mb-4 text-left">
                    <label
                      htmlFor="hero-name-input"
                      className={`mb-1 block font-game text-xs tracking-wider ${
                        nameError ? "text-[#C61D1D]" : "text-[#6E3710]"
                      }`}
                    >
                      ENTER YOUR NAME <span className="text-[#D92626]">*</span>
                    </label>
                    <input
                      id="hero-name-input"
                      ref={nameInputRef}
                      type="text"
                      maxLength={14}
                      value={playerName}
                      onChange={(e) => {
                        setPlayerName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          startNewRun();
                        }
                      }}
                      placeholder="ENTER YOUR NAME"
                      aria-invalid={Boolean(nameError)}
                      className={`w-full rounded-xl border-[3px] px-4 py-2.5 font-game text-lg uppercase tracking-wider shadow-inner outline-none transition ${
                        nameError
                          ? "border-[#DC2626] bg-[#FFE8E8] text-[#7F1212] placeholder:text-[#D46A6A] ring-4 ring-[#EF4444]/35 focus:border-[#B91C1C]"
                          : "border-[#6E3710] bg-[#FFF9EB] text-[#462008] placeholder:text-[#B5926B] focus:border-[#D9780A] focus:ring-4 focus:ring-[#FFB91C]/35"
                      }`}
                    />
                    {nameError && (
                      <p
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-[#F0A0A0] bg-[#FFE4E4] px-2.5 py-1 font-sans text-xs font-extrabold text-[#B91C1C]"
                      >
                        <span>⚠️</span>
                        <span>{nameError}</span>
                      </p>
                    )}
                  </div>

                  {/* Mode Selector Plaques */}
                  <div className="mb-6 text-left">
                    <div className="mb-1.5 font-game text-xs tracking-wider text-[#6E3710]">
                      SELECT GAME MODE
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {(
                        [
                          ["CLASSIC", "15 Moves · 3 Flashes"],
                          ["TORCH", "1 Flash · +50 Bonus"],
                          ["SPEEDRUN", "12 Moves · 2 Flashes · ×2"],
                        ] as const
                      ).map(([m, desc]) => (
                        <button
                          key={m}
                          data-mode={m}
                          onMouseEnter={() => playSfx("hoverMode", sfxOn)}
                          onClick={() => {
                            const maxFlashes = getMaxTorchUses(m);
                            setSelectedMode(m);
                            setGame((prev) =>
                              prev.phase === "MENU"
                                ? {
                                    ...prev,
                                    mode: m,
                                    torchMode: 1,
                                    flashLit: false,
                                    maxTorchUses: maxFlashes,
                                    torchUsesLeft: maxFlashes,
                                    movesLeft: m === "SPEEDRUN" ? 12 : 15,
                                    comboStreak: m === "SPEEDRUN" ? 2 : 0,
                                    statusMessage:
                                      m === "TORCH"
                                        ? `MAP #${prev.mapId} (${prev.mapName}) — HARDCORE DARK! Only 1 Flash — clear for +50 bonus!`
                                        : m === "SPEEDRUN"
                                        ? `MAP #${prev.mapId} (${prev.mapName}) — SPEEDRUN! Dark vault, 12 moves, 2 Flashes & ×2 Combo!`
                                        : `MAP #${prev.mapId} (${prev.mapName}) — Press [F] Flash (3 uses) to spot Chest T in the dark!`,
                                    statusTone: "info",
                                  }
                                : prev
                            );
                            playSfx("step", sfxOn);
                          }}
                          className={`btn-mode-card group rounded-2xl p-3 text-left ${
                            selectedMode === m
                              ? "btn-game-gold text-white"
                              : "stone-slab text-[#ECE6FA]"
                          }`}
                        >
                          <div className="game-outline-sm font-game text-sm tracking-wide transition-transform duration-200 group-hover:translate-x-0.5">
                            {m}
                          </div>
                          <div
                            className={`mt-0.5 font-sans text-[11px] font-bold transition-colors duration-200 ${
                              selectedMode === m
                                ? "text-[#4D2204]"
                                : "text-[#CFC6E8] group-hover:text-white"
                            }`}
                          >
                            {desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Giant Glossy Green PLAY Button */}
                  <button
                    onMouseEnter={() => playSfx("hoverPlay", sfxOn)}
                    onClick={() => startNewRun()}
                    className="btn-play-hero btn-game-green group inline-flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 font-game text-2xl tracking-wider text-white"
                  >
                    <Play className="h-6 w-6 fill-white drop-shadow transition-transform duration-200 group-hover:translate-x-1.5 group-hover:scale-115" />
                    <span className="game-outline transition-all duration-200 group-hover:tracking-[0.09em] group-hover:text-[#FFF9D6]">
                      PLAY NOW!
                    </span>
                  </button>
                </div>
              )}

              {/* PHASE: LEVEL 1 DUNGEON MAZE */}
              {game.phase === "LEVEL1" && (
                <div>
                  {/* Carved Wooden Moves Bar + Radar Badge (Refs 4 & 6) */}
                  <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#59260A] bg-[#6E3211]/85 px-3.5 py-2.5 shadow-inner">
                    <div className="flex min-w-[180px] flex-1 items-center gap-2.5">
                      <span className="game-outline-sm font-game text-xs text-[#FFE66D]">
                        MOVES
                      </span>
                      <div className="game-bar-track h-4 flex-1 overflow-hidden rounded-full p-0.5">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            movePct > 40 ? "game-bar-fill-green" : "game-bar-fill-gold"
                          }`}
                          style={{ width: `${movePct}%` }}
                        />
                      </div>
                      <span className="font-game text-sm text-white">
                        {game.movesLeft}/{maxMoves}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 font-game text-xs text-white ${
                          radar.label === "HOT!"
                            ? "border-[#630E0A] bg-[#E83A30]"
                            : radar.label === "WARM"
                            ? "border-[#6E3805] bg-[#F29C11]"
                            : "border-[#093D6B] bg-[#1E9FF0]"
                        }`}
                      >
                        <Compass className="h-3.5 w-3.5" />
                        {radar.label} ({radar.dist})
                      </span>
                      <span
                        className={`rounded-xl border-2 px-2.5 py-1 font-game text-xs ${
                          game.flashLit
                            ? "border-[#7A3B04] bg-[#FFD447] text-[#3E1A04] shadow-[0_0_12px_rgba(255,212,71,0.75)]"
                            : game.torchUsesLeft > 0
                            ? "border-[#6E3805] bg-[#D97A0C] text-white"
                            : "border-[#3B1F0F] bg-[#4A2715] text-[#B89278]"
                        }`}
                      >
                        FLASH: {game.torchUsesLeft}/{game.maxTorchUses}
                      </span>
                      <span
                        className={`rounded-xl border-2 px-2.5 py-1 font-game text-xs ${
                          game.undoUsesLeft > 0
                            ? "border-[#261F33] bg-[#4E4563] text-[#E8E2F7]"
                            : "border-[#261F33] bg-[#2D263B] text-[#8E84A6]"
                        }`}
                      >
                        UNDO: {game.undoUsesLeft}/{MAX_UNDO_USES}
                      </span>
                    </div>
                  </div>

                  {/* Flash Active or Vault Tremor Armed Banner */}
                  {(game.flashLit || game.pendingTorchShift) && (
                    <div
                      className={`mb-3 flex items-center justify-center gap-2 rounded-2xl border-2 px-3.5 py-2 text-center font-sans text-xs font-extrabold shadow-md ${
                        game.flashLit
                          ? "border-[#8C4D06] bg-gradient-to-r from-[#FFF099] via-[#FFD447] to-[#FFF099] text-[#451D03]"
                          : "border-[#753904] bg-gradient-to-r from-[#FFCE45] via-[#FFA91A] to-[#FFCE45] text-[#4A1E04]"
                      }`}
                    >
                      <span>{game.flashLit ? "🔦" : "⚡"}</span>
                      <span>
                        {game.flashLit
                          ? "TORCH FLASH LIT — Memorize the vault! Chest & items will shift 1 box on your next move!"
                          : "VAULT TREMOR ARMED — Chest, Trap & items will shift 1 box on your next move!"}
                      </span>
                    </div>
                  )}

                  {/* 5x7 Dungeon Treasure Map Grid */}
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
                    className={`mx-auto grid max-w-xl gap-1.5 rounded-2xl border-[3px] p-2.5 transition-all duration-200 sm:gap-2 sm:p-3 ${
                      game.flashLit
                        ? "border-[#FFD447] bg-[#7A3A12] shadow-[0_0_26px_rgba(255,212,71,0.55),inset_0_4px_12px_rgba(255,230,140,0.28)]"
                        : "border-[#421C07] bg-[#5E2A0D] shadow-[inset_0_4px_12px_rgba(0,0,0,0.5)]"
                    }`}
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

                  {/* Chunky Wooden Cross D-Pad + Glossy Game Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#59260A] bg-[#6E3211]/85 p-3.5 shadow-inner">
                    {/* Cross D-Pad */}
                    <div className="mx-auto grid grid-cols-3 gap-1.5 sm:mx-0">
                      <div />
                      <button
                        onClick={() => handleMove(-1, 0)}
                        className="btn-game-wood flex h-11 w-11 items-center justify-center rounded-full text-[#FFF8E7]"
                        aria-label="Move Up"
                      >
                        <ArrowUp className="h-5 w-5 stroke-[3]" />
                      </button>
                      <div />
                      <button
                        onClick={() => handleMove(0, -1)}
                        className="btn-game-wood flex h-11 w-11 items-center justify-center rounded-full text-[#FFF8E7]"
                        aria-label="Move Left"
                      >
                        <ArrowLeft className="h-5 w-5 stroke-[3]" />
                      </button>
                      <button
                        onClick={() => handleMove(1, 0)}
                        className="btn-game-wood flex h-11 w-11 items-center justify-center rounded-full text-[#FFF8E7]"
                        aria-label="Move Down"
                      >
                        <ArrowDown className="h-5 w-5 stroke-[3]" />
                      </button>
                      <button
                        onClick={() => handleMove(0, 1)}
                        className="btn-game-wood flex h-11 w-11 items-center justify-center rounded-full text-[#FFF8E7]"
                        aria-label="Move Right"
                      >
                        <ArrowRight className="h-5 w-5 stroke-[3]" />
                      </button>
                    </div>

                    {/* Glossy Power-Up Action Buttons */}
                    <div className="mx-auto flex flex-wrap justify-center gap-2.5 sm:mx-0">
                      <button
                        onClick={handleTorch}
                        disabled={game.torchUsesLeft <= 0 || game.flashLit}
                        className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-game text-sm text-white ${
                          game.torchUsesLeft > 0 && !game.flashLit
                            ? "btn-game-gold"
                            : "btn-game-wood cursor-not-allowed opacity-55"
                        }`}
                      >
                        <Flame className="h-4 w-4 drop-shadow" />
                        <span className="game-outline-sm">
                          {game.flashLit
                            ? "FLASH LIT!"
                            : `[F] FLASH (${game.torchUsesLeft}/${game.maxTorchUses})`}
                        </span>
                      </button>
                      <button
                        onClick={handleUndo}
                        disabled={game.undoUsesLeft <= 0}
                        className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-game text-sm text-white ${
                          game.undoUsesLeft > 0
                            ? "btn-game-blue"
                            : "btn-game-wood cursor-not-allowed opacity-55"
                        }`}
                      >
                        <Undo2 className="h-4 w-4 drop-shadow" />
                        <span className="game-outline-sm">
                          [U] UNDO ({game.undoUsesLeft}/{MAX_UNDO_USES})
                        </span>
                      </button>
                      <button
                        onClick={handleScan}
                        className="stone-slab inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 font-game text-sm text-[#FFE66D] transition hover:brightness-110 active:translate-y-0.5"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span className="game-outline-sm">[E] SCAN M</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* PHASE: LEVEL 1 CLEAR (3-Star Sunburst Complete Screen, Ref 7) */}
              {game.phase === "LEVEL1_CLEAR" && (
                <div className="parchment-scroll sunburst-bg rounded-2xl py-9 px-5 text-center">
                  <div className="mb-3 flex items-end justify-center gap-2">
                    <GameStar filled size={48} />
                    <GameStar filled size={64} />
                    <GameStar filled={game.livesLeft === 3} size={48} />
                  </div>
                  <div className="mb-2 inline-block rounded-full border-2 border-[#275A07] bg-[#64C219] px-3 py-0.5 font-mono-code text-xs font-bold text-white">
                    RELIC BIT 0 UNLOCKED · 0000_0001b
                  </div>
                  <h2 className="game-outline mb-2 font-game text-3xl text-[#FFB81C]">
                    LEVEL 1 CLEARED!
                  </h2>
                  <p className="mx-auto mb-6 max-w-md font-sans text-sm font-semibold text-[#5E3011]">
                    Vault Key secured! Step up to Level 2 to crack the Ancient
                    Bitwise Cipher Lockbox.
                  </p>
                  <button
                    onClick={() => {
                      setGame((prev) => enterLevel2(prev));
                      playSfx("step", sfxOn);
                    }}
                    className="btn-game-green rounded-2xl px-8 py-3.5 font-game text-xl text-white"
                  >
                    <span className="game-outline-sm">NEXT LEVEL →</span>
                  </button>
                </div>
              )}

              {/* PHASE: LEVEL 2 BITWISE PUZZLES */}
              {game.phase === "LEVEL2" && (() => {
                const activeQ = game.l2Questions[game.l2Stage - 1];
                return (
                  <div className="parchment-scroll mx-auto max-w-lg rounded-2xl p-5 text-center">
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#093D6B] bg-[#1DA1F2] px-3.5 py-1 font-game text-xs text-white">
                      <Lock className="h-3.5 w-3.5" />
                      PUZZLE {game.l2Stage} OF 2 · {activeQ.id}
                    </div>

                    <div className="steel-plate my-3 rounded-2xl p-4 font-mono-code">
                      <div className="mb-2 text-xs font-bold text-[#FFD147]">
                        [{activeQ.badge}]
                      </div>
                      <div className="space-y-1 text-lg text-white">
                        <div>
                          {activeQ.operandALabel} ={" "}
                          <span className="text-[#6EE0FF]">
                            {activeQ.operandAValue}
                          </span>
                        </div>
                        {activeQ.operandBLabel && activeQ.operandBValue && (
                          <div>
                            {activeQ.operandBLabel} ={" "}
                            <span className="text-[#E6A8FF]">
                              {activeQ.operandBValue}
                            </span>
                          </div>
                        )}
                        <div className="mt-2 border-t border-[#55637A] pt-2 text-sm font-bold text-[#98EC38]">
                          {activeQ.prompt}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-5 gap-2">
                      {["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                        <button
                          key={d}
                          onClick={() => handleDigitInput(d)}
                          className="btn-game-wood rounded-2xl py-3 font-game text-xl text-white"
                        >
                          <span className="game-outline-sm">{d}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* PHASE: LEVEL 2 CLEAR */}
              {game.phase === "LEVEL2_CLEAR" && (
                <div className="parchment-scroll sunburst-bg rounded-2xl py-9 px-5 text-center">
                  <div className="mb-3 flex items-end justify-center gap-2">
                    <GameStar filled size={48} />
                    <GameStar filled size={64} />
                    <GameStar filled={game.livesLeft >= 2} size={48} />
                  </div>
                  <div className="mb-2 inline-block rounded-full border-2 border-[#275A07] bg-[#64C219] px-3 py-0.5 font-mono-code text-xs font-bold text-white">
                    RELIC BITS UNLOCKED · 0000_0011b
                  </div>
                  <h2 className="game-outline mb-2 font-game text-3xl text-[#FFB81C]">
                    LEVEL 2 CLEARED!
                  </h2>
                  <p className="mx-auto mb-6 max-w-md font-sans text-sm font-semibold text-[#5E3011]">
                    Cipher Gem claimed! Enter the Guardian&apos;s Vault to find
                    the clock-randomized Master Key chest.
                  </p>
                  <button
                    onClick={() => {
                      setGame((prev) => enterLevel3(prev));
                      playSfx("step", sfxOn);
                    }}
                    className="btn-game-green rounded-2xl px-8 py-3.5 font-game text-xl text-white"
                  >
                    <span className="game-outline-sm">ENTER LEVEL 3 →</span>
                  </button>
                </div>
              )}

              {/* PHASE: LEVEL 3 STAGE A (CHEST LINEAR SEARCH) */}
              {game.phase === "LEVEL3_A" && (
                <div className="parchment-scroll mx-auto max-w-2xl rounded-2xl p-5 text-center">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#6B3504] bg-[#F59F14] px-3.5 py-1 font-game text-xs text-white">
                    <KeyRound className="h-3.5 w-3.5" />
                    STAGE A — {game.l3StageA.title}
                  </div>
                  <p className="mb-4 font-sans text-sm font-semibold text-[#5E3011]">
                    {game.l3StageA.instruction}{" "}
                    <span className="font-mono-code text-xs text-[#855124]">
                      (Click chest or press index 0–5)
                    </span>
                  </p>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {game.l3StageA.chests.map((chest) => (
                      <button
                        key={chest.index}
                        onClick={() => handleDigitInput(String(chest.index))}
                        className="btn-game-gold group flex flex-col items-center rounded-2xl p-3 text-white"
                      >
                        <div className="flex w-full items-center justify-between text-[10px] font-bold">
                          <span className="rounded bg-[#5E2B04]/55 px-1.5 font-mono-code text-[#FFF2C7]">
                            SI={chest.index}
                          </span>
                          <span className="rounded bg-[#5E2B04]/40 px-1.5 font-mono-code text-[#FFE08A]">
                            {chest.base}
                          </span>
                        </div>
                        <span className="game-outline my-1.5 font-mono-code text-2xl font-extrabold text-white transition group-hover:scale-110">
                          {chest.display}
                        </span>
                        <span className="font-sans text-[10px] font-extrabold text-[#4E2204]">
                          CHEST #{chest.index + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PHASE: LEVEL 3 STAGE B (FINAL 3-DIGIT VAULT) */}
              {game.phase === "LEVEL3_B" && (
                <div className="parchment-scroll mx-auto max-w-2xl rounded-2xl p-5 text-center">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#275A07] bg-[#64C219] px-3.5 py-1 font-game text-xs text-white">
                    <Lock className="h-3.5 w-3.5" />
                    STAGE B — 8086 TRACE VAULT CODE
                  </div>

                  <div className="my-3 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
                    {game.l3StageB.clues.map((clue) => (
                      <div
                        key={clue.slot}
                        className="steel-plate rounded-xl p-3 font-mono-code text-xs text-white"
                      >
                        <div className="mb-1.5 flex items-center justify-between border-b border-[#55637A] pb-1">
                          <span className="font-game text-sm text-[#FFD147]">
                            {clue.slot}
                          </span>
                          <span className="text-[10px] font-bold text-[#98EC38]">
                            {clue.topic}
                          </span>
                        </div>
                        <div className="space-y-0.5 text-[11px] leading-relaxed text-[#E2E8F0]">
                          {clue.lines.map((line, i) => (
                            <div key={i}>{line}</div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 3 Carved Vault Code Slots */}
                  <div className="my-4 flex justify-center gap-3">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-[#4C2108] bg-[#FFF8E6] font-game text-3xl text-[#C96B08] shadow-inner"
                      >
                        {game.vaultInput[i] ?? "_"}
                      </div>
                    ))}
                  </div>

                  <div className="mx-auto grid max-w-md grid-cols-5 gap-2">
                    {["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                      <button
                        key={d}
                        onClick={() => handleDigitInput(d)}
                        className="btn-game-green rounded-2xl py-3 font-game text-xl text-white"
                      >
                        <span className="game-outline-sm">{d}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PHASE: VICTORY OR GAME OVER (3-Star Sunburst Card, Ref 7) */}
              {(game.phase === "VICTORY" || game.phase === "GAMEOVER") && (
                <div className="parchment-scroll sunburst-bg rounded-2xl py-7 px-5 text-center">
                  <div className="mb-3 flex items-end justify-center gap-2">
                    <GameStar filled={starsEarned >= 1} size={50} />
                    <GameStar filled={starsEarned >= 2} size={68} />
                    <GameStar filled={starsEarned >= 3} size={50} />
                  </div>

                  <h2
                    className={`game-outline mb-4 font-game text-3xl sm:text-4xl ${
                      game.phase === "VICTORY" ? "text-[#FFB81C]" : "text-[#FF5547]"
                    }`}
                  >
                    {game.phase === "VICTORY" ? "GRAND VICTORY!" : "GAME OVER!"}
                  </h2>

                  <div className="mx-auto mb-6 grid max-w-md grid-cols-2 gap-2.5 rounded-2xl border-2 border-[#B88346] bg-[#FFF7E6] p-4 font-sans text-sm shadow-inner">
                    <div className="text-left font-bold text-[#855124]">HERO</div>
                    <div className="text-right font-game text-base text-[#4A2208]">
                      {game.playerName}
                    </div>
                    <div className="text-left font-bold text-[#855124]">FINAL SCORE</div>
                    <div className="text-right font-game text-lg text-[#C96B08]">
                      {game.score}
                    </div>
                    <div className="text-left font-bold text-[#855124]">HUNTER RANK</div>
                    <div className={`text-right font-game text-base ${rankInfo.color}`}>
                      {rankInfo.title} ({rankInfo.grade})
                    </div>
                    <div className="text-left font-bold text-[#855124]">RELIC MASK</div>
                    <div className="text-right font-mono-code font-extrabold text-[#387A10]">
                      {toBin8(game.inventoryMask)}
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={() => startNewRun()}
                      className="btn-game-green rounded-2xl px-7 py-3 font-game text-lg text-white"
                    >
                      <span className="game-outline-sm">PLAY AGAIN (R)</span>
                    </button>
                    <button
                      onClick={() =>
                        setGame((prev) => ({ ...prev, phase: "MENU" }))
                      }
                      className="btn-game-wood rounded-2xl px-6 py-3 font-game text-lg text-white"
                    >
                      <span className="game-outline-sm">MAIN MENU</span>
                    </button>
                  </div>
                </div>
              )}

              {/* PAUSE OVERLAY */}
              {paused && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-3xl bg-[#24130A]/80 backdrop-blur-xs">
                  <div className="wood-board rounded-3xl px-8 py-6 text-center">
                    <div className="game-outline mb-5 font-game text-3xl text-[#FFE66D]">
                      PAUSED
                    </div>
                    <div className="flex flex-col gap-2.5">
                      <button
                        onClick={() => setPaused(false)}
                        className="btn-game-green rounded-2xl px-8 py-3 font-game text-lg text-white"
                      >
                        <span className="game-outline-sm">RESUME (P)</span>
                      </button>
                      <button
                        onClick={() => startNewRun()}
                        className="btn-game-wood rounded-2xl px-8 py-2.5 font-game text-base text-white"
                      >
                        <span className="game-outline-sm">RESTART</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* WOODEN CONTROLS BAR */}
            <div className="wood-plaque controls-nav-bar flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-3 font-sans text-xs font-bold text-[#FFF1D6]">
              <span className="game-outline-sm mr-1 font-game text-sm tracking-wide text-[#FFE66D]">
                CONTROLS:
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md border border-[#2F1304] bg-[#4A2008] px-2 py-0.5 font-mono-code text-[#6EE0FF] shadow-inner">
                  W/A/S/D
                </span>
                <span>Move</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md border border-[#2F1304] bg-[#4A2008] px-2 py-0.5 font-mono-code text-[#FFE66D] shadow-inner">
                  F
                </span>
                <span>Flash</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md border border-[#2F1304] bg-[#4A2008] px-2 py-0.5 font-mono-code text-[#6EE0FF] shadow-inner">
                  U
                </span>
                <span>Undo</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md border border-[#2F1304] bg-[#4A2008] px-2 py-0.5 font-mono-code text-[#D8A8FF] shadow-inner">
                  E
                </span>
                <span>Scan M</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md border border-[#2F1304] bg-[#4A2008] px-2 py-0.5 font-mono-code text-[#98EC38] shadow-inner">
                  P
                </span>
                <span>Pause</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md border border-[#2F1304] bg-[#4A2008] px-2 py-0.5 font-mono-code text-[#FF9D8E] shadow-inner">
                  R
                </span>
                <span>Reset</span>
              </span>
              <span className="inline-flex items-center gap-1.5 border-l border-[#FFD79E]/35 pl-3.5 text-[#FFE5BE]">
                Swipe on Mobile
              </span>
            </div>

            {/* LOOT & SCORING GUIDE — Wide Wooden Board on Left Column */}
            <div className="wood-board relative mt-6 rounded-3xl px-4 pt-7 pb-4">
              <div className="ribbon-green absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl px-5 py-1.5 whitespace-nowrap">
                <Award className="h-4 w-4 text-white drop-shadow" />
                <span className="game-outline-sm font-game text-sm tracking-wider text-white">
                  LOOT GUIDE
                </span>
              </div>

              <div className="parchment-scroll grid grid-cols-2 gap-2 rounded-2xl p-3 font-sans text-xs sm:grid-cols-4">
                {[
                  ["Gold Coin (*)", "+25"],
                  ["Mystery Gold (M)", "+75"],
                  ["L1 Chest + Mv", "+100 +5/mv"],
                  ["1-Flash Mode", "+50"],
                  ["L2 Bit Locks", "+50 / +100"],
                  ["L3 Key & Vault", "+100 / +200"],
                  ["Combo ≥ 2", "×2 SHL"],
                  ["Rank S Master", "≥ 700 pts"],
                ].map(([item, pts]) => (
                  <div
                    key={item}
                    onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
                    className="section-hover-item cursor-pointer flex flex-col justify-between rounded-xl border border-[#CFA66E] bg-[#FFF6E3] px-2.5 py-2 shadow-xs"
                  >
                    <span className="text-[11px] font-bold text-[#663918]">
                      {item}
                    </span>
                    <span className="mt-0.5 font-game text-sm text-[#C45B0A]">
                      {pts}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </main>

          {/* RIGHT SIDEBAR — WOODEN 8086 ENGINE + HIGH SCORES + LOOT GUIDE */}
          <div className="lg:col-span-4">
            <EngineInspector
              game={game}
              leaderboard={leaderboard}
              filterMode={filterMode}
              onFilterMode={setFilterMode}
              onOpenAsmModal={() => setAsmModalOpen(true)}
              sfxOn={sfxOn}
            />
          </div>
        </div>
      </div>

      {/* FULL 8086 .ASM SOURCE VIEWER MODAL */}
      {asmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0D06]/80 p-4 backdrop-blur-xs">
          <div className="wood-board flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl p-3">
            <div className="mb-2 flex items-center justify-between px-2 pt-1">
              <div className="game-outline-sm font-game text-base text-[#FFE66D]">
                treasure_hunt.asm — 16-bit 8086 EMU8086 Source
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="/treasure_hunt.asm"
                  download="treasure_hunt.asm"
                  className="btn-game-green inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-game text-xs text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="game-outline-sm">DOWNLOAD .ASM</span>
                </a>
                <button
                  onClick={() => setAsmModalOpen(false)}
                  className="btn-game-wood flex h-8 w-8 items-center justify-center rounded-full text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre className="steel-plate flex-1 overflow-auto rounded-2xl p-4 font-mono-code text-xs leading-relaxed text-[#98EE54]">
              {asmSource}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
