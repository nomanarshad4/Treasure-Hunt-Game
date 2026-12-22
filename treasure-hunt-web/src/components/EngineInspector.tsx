"use client";

import React from "react";
import { Cpu, Trophy, Award, Code2 } from "lucide-react";
import {
  type GameMode,
  type GameState,
  toBin8,
  toHex16,
  toHex8,
} from "@/lib/gameEngine";

export interface LeaderboardEntry {
  id: string;
  player: string;
  mode: GameMode;
  score: number;
  rank: string;
}

interface EngineInspectorProps {
  game: GameState;
  leaderboard: LeaderboardEntry[];
  filterMode: "ALL" | GameMode;
  onFilterMode: (m: "ALL" | GameMode) => void;
  onOpenAsmModal: () => void;
}

export function EngineInspector({
  game,
  leaderboard,
  filterMode,
  onFilterMode,
  onOpenAsmModal,
}: EngineInspectorProps) {
  const { cpu } = game;
  const filteredBoard = leaderboard
    .filter((e) => filterMode === "ALL" || e.mode === filterMode)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  // Bit flags reflecting live 8086 state
  const bitFlags = [
    { bit: "B0", label: "L1_KEY", active: (game.inventoryMask & 0b001) !== 0 },
    { bit: "B1", label: "L2_GEM", active: (game.inventoryMask & 0b010) !== 0 },
    { bit: "B2", label: "L3_KEY", active: (game.inventoryMask & 0b100) !== 0 },
    { bit: "B3", label: "TORCH", active: game.torchMode === 1 },
    { bit: "B4", label: "MIMIC", active: game.mimicScanned && game.mimicIsTrap === 1 },
    { bit: "B5", label: "SHL_x2", active: game.comboStreak >= 2 },
  ];

  return (
    <aside className="flex flex-col gap-4">
      {/* 8086 ENGINE INSPECTOR (Mirrors Pac-Man reference + Virtual Port 199 LED) */}
      <div className="rounded-xl border border-cyan-500/30 bg-[#0b1024]/90 p-4 shadow-[0_0_24px_rgba(6,182,212,0.12)]">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span className="font-arcade text-[10px] tracking-wider text-cyan-300">
              8086 ENGINE INSPECTOR
            </span>
          </div>
          <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono-code text-[11px] text-cyan-300">
            {cpu.execUs} µs
          </span>
        </div>

        {/* Virtual 7-Segment LED Display (OUT 199, AX) */}
        <div className="mb-3 flex items-center justify-between rounded-lg border border-rose-500/30 bg-[#05060f] px-3 py-2">
          <div>
            <div className="font-mono-code text-[10px] uppercase tracking-wider text-slate-400">
              VIRTUAL LED · PORT 199
            </div>
            <div className="font-mono-code text-[10px] text-rose-400/80">
              OUT 199, AX
            </div>
          </div>
          <div className="led-glow font-mono-code text-2xl font-bold tracking-[0.2em] text-rose-400">
            {String(game.score).padStart(5, "0")}
          </div>
        </div>

        {/* Key CPU Telemetry */}
        <div className="space-y-1.5 font-mono-code text-xs">
          <div className="flex items-center justify-between rounded bg-slate-900/80 px-2.5 py-1.5">
            <span className="text-slate-400">LAST CALL</span>
            <span className="truncate pl-2 font-semibold text-amber-300">
              {cpu.lastCall}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {[
              ["AX", toHex16(cpu.ax)],
              ["BX", toHex16(cpu.bx)],
              ["CX", toHex16(cpu.cx)],
              ["DX", toHex16(cpu.dx)],
              ["SI", toHex16(cpu.si)],
              ["SP", toHex16(cpu.sp)],
            ].map(([reg, val]) => (
              <div
                key={reg}
                className="flex items-center justify-between rounded bg-slate-900/70 px-2 py-1"
              >
                <span className="text-slate-500">{reg}</span>
                <span className="text-cyan-200">{val}</span>
              </div>
            ))}
          </div>

          {/* 8086 Flags Strip */}
          <div className="flex items-center justify-between rounded bg-slate-900/70 px-2.5 py-1.5 text-[11px]">
            <span className="text-slate-400">FLAGS</span>
            <div className="flex gap-1.5">
              {[
                ["ZF", cpu.zf],
                ["CF", cpu.cf],
                ["SF", cpu.sf],
                ["OF", cpu.of],
              ].map(([flag, on]) => (
                <span
                  key={flag as string}
                  className={`rounded px-1.5 py-0.5 font-bold ${
                    on
                      ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/50"
                      : "bg-slate-800 text-slate-500"
                  }`}
                >
                  {flag as string}={on ? "1" : "0"}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="flex items-center justify-between rounded bg-slate-900/70 px-2 py-1">
              <span className="text-slate-400">COORD</span>
              <span className="text-emerald-300">
                ({game.playerRow}, {game.playerCol})
              </span>
            </div>
            <div className="flex items-center justify-between rounded bg-slate-900/70 px-2 py-1">
              <span className="text-slate-400">OFFSET</span>
              <span className="text-emerald-300">+{cpu.offset}</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded bg-slate-900/70 px-2.5 py-1.5 text-[11px]">
            <span className="text-slate-400">RELIC MASK</span>
            <span className="text-amber-300">
              {toHex8(game.inventoryMask)} · {toBin8(game.inventoryMask)}
            </span>
          </div>
        </div>

        {/* Bit Flag Pills (B0..B5) */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {bitFlags.map((f) => (
            <div
              key={f.bit}
              className={`rounded border px-2 py-1 text-center font-mono-code text-[10px] transition-all ${
                f.active
                  ? "border-amber-400/60 bg-amber-400/15 text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.2)]"
                  : "border-slate-800 bg-slate-950/60 text-slate-500"
              }`}
            >
              <span className="font-bold">{f.bit}</span> {f.label}
            </div>
          ))}
        </div>

        {/* Live Assembly Trace */}
        <div className="mt-3 rounded-lg border border-slate-800 bg-[#050712] p-2.5">
          <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
            <span className="font-mono-code uppercase">Live 8086 Trace</span>
            <button
              onClick={onOpenAsmModal}
              className="inline-flex items-center gap-1 rounded bg-cyan-500/15 px-2 py-0.5 font-mono-code text-[10px] text-cyan-300 transition hover:bg-cyan-500/30"
            >
              <Code2 className="h-3 w-3" />
              View .ASM
            </button>
          </div>
          <pre className="overflow-x-auto font-mono-code text-[11px] leading-relaxed text-emerald-300">
            {cpu.asmTrace.join("\n")}
          </pre>
        </div>
      </div>

      {/* LEADERBOARD CARD */}
      <div className="rounded-xl border border-amber-500/25 bg-[#0b1024]/90 p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span className="font-arcade text-[10px] tracking-wider text-amber-300">
              LEADERBOARD
            </span>
          </div>
          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-code text-[10px] text-emerald-300">
            LOCAL LIVE
          </span>
        </div>

        <div className="mb-2.5 grid grid-cols-4 gap-1 font-mono-code text-[10px]">
          {(["ALL", "CLASSIC", "TORCH", "SPEEDRUN"] as const).map((m) => (
            <button
              key={m}
              onClick={() => onFilterMode(m)}
              className={`rounded py-1 font-semibold transition ${
                filterMode === m
                  ? "bg-amber-400 text-slate-950"
                  : "bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="space-y-1 font-mono-code text-xs">
          {filteredBoard.map((row, idx) => (
            <div
              key={row.id}
              className="flex items-center justify-between rounded bg-slate-900/75 px-2.5 py-1.5"
            >
              <div className="flex items-center gap-2 truncate">
                <span
                  className={`font-bold ${
                    idx === 0
                      ? "text-amber-300"
                      : idx === 1
                      ? "text-slate-300"
                      : idx === 2
                      ? "text-orange-400"
                      : "text-slate-500"
                  }`}
                >
                  #{idx + 1}
                </span>
                <span className="truncate text-slate-100">{row.player}</span>
                <span className="rounded bg-slate-800 px-1 text-[9px] text-cyan-300">
                  {row.mode}
                </span>
              </div>
              <span className="font-bold text-amber-300">
                {String(row.score).padStart(5, "0")}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* SCORING GUIDE CARD */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1024]/90 p-4">
        <div className="mb-2 flex items-center gap-2">
          <Award className="h-4 w-4 text-purple-400" />
          <span className="font-arcade text-[10px] tracking-wider text-purple-300">
            SCORING GUIDE
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 font-mono-code text-[11px]">
          {[
            ["Gold Coin (*)", "+25"],
            ["Mystery Gold (M)", "+75"],
            ["L1 Chest + Moves", "+100 + 5/mv"],
            ["Torch Fog Bonus", "+50"],
            ["L2 Bitwise Locks", "+50 / +100"],
            ["L3 Key & Vault", "+100 / +200"],
            ["Combo Streak ≥2", "×2 (SHL AX,1)"],
            ["Master Rank (S)", "≥ 700 pts"],
          ].map(([item, pts]) => (
            <div
              key={item}
              className="flex items-center justify-between rounded bg-slate-900/70 px-2 py-1"
            >
              <span className="text-slate-400">{item}</span>
              <span className="font-bold text-amber-300">{pts}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
