"use client";

import React from "react";
import { Cpu, Trophy, Code2 } from "lucide-react";
import {
  type GameMode,
  type GameState,
  toBin8,
  toHex16,
  toHex8,
} from "@/lib/gameEngine";
import { playSfx } from "@/lib/sfx";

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
  sfxOn: boolean;
}

function SteelRivets() {
  return (
    <>
      <span className="pointer-events-none absolute top-2 left-2 h-2 w-2 rounded-full border border-[#1B2230] bg-[#8E9CB2] shadow-inner" />
      <span className="pointer-events-none absolute top-2 right-2 h-2 w-2 rounded-full border border-[#1B2230] bg-[#8E9CB2] shadow-inner" />
      <span className="pointer-events-none absolute bottom-2 left-2 h-2 w-2 rounded-full border border-[#1B2230] bg-[#69778C]" />
      <span className="pointer-events-none absolute bottom-2 right-2 h-2 w-2 rounded-full border border-[#1B2230] bg-[#69778C]" />
    </>
  );
}

export function EngineInspector({
  game,
  leaderboard,
  filterMode,
  onFilterMode,
  onOpenAsmModal,
  sfxOn,
}: EngineInspectorProps) {
  const { cpu } = game;
  const filteredBoard = leaderboard
    .filter((e) => filterMode === "ALL" || e.mode === filterMode)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const bitFlags = [
    { bit: "B0", label: "L1_KEY", active: (game.inventoryMask & 0b001) !== 0 },
    { bit: "B1", label: "L2_GEM", active: (game.inventoryMask & 0b010) !== 0 },
    { bit: "B2", label: "L3_KEY", active: (game.inventoryMask & 0b100) !== 0 },
    { bit: "B3", label: "FLASH", active: game.flashLit || game.pendingTorchShift },
    { bit: "B4", label: "MIMIC", active: game.mimicScanned && game.mimicIsTrap === 1 },
    { bit: "B5", label: "SHL_x2", active: game.comboStreak >= 2 },
  ];

  return (
    <aside className="flex flex-col gap-12 pt-2 lg:pt-0">
      {/* 8086 ENGINE INSPECTOR — Wooden Board + Cyan Ribbon + Riveted Steel Plate */}
      <div className="wood-board relative rounded-3xl px-3.5 pt-7 pb-4">

        {/* Overlapping Glossy Blue Top Ribbon */}
        <div className="ribbon-blue absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-1.5 whitespace-nowrap">
          <Cpu className="h-4 w-4 text-white drop-shadow" />
          <span className="game-outline-sm font-game text-sm tracking-wider text-white">
            8086 ENGINE
          </span>
          <span className="rounded-lg bg-[#083B66]/70 px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-[#B8EBFF]">
            {cpu.execUs} µs
          </span>
        </div>

        {/* Bolted Riveted Steel Plate (Ref 3 Credits Plate) */}
        <div className="steel-plate relative rounded-2xl p-3.5">
          <SteelRivets />

          {/* Virtual Port 199 LED Counter */}
          <div
            onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
            className="steel-hover-item cursor-pointer mb-3 flex items-center justify-between rounded-xl border-2 border-[#1A1F2B] bg-[#161B26] px-3 py-2 shadow-inner"
          >
            <div>
              <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#9FB0C9]">
                PORT 199 LED
              </div>
              <div className="font-mono-code text-[10px] font-semibold text-[#FFB948]">
                OUT 199, AX
              </div>
            </div>
            <div className="led-glow font-game text-2xl tracking-[0.14em] text-[#FFD147]">
              {String(game.score).padStart(5, "0")}
            </div>
          </div>

          {/* Last Call & Registers */}
          <div className="space-y-1.5 font-mono-code text-xs">
            <div
              onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
              className="steel-hover-item cursor-pointer flex items-center justify-between rounded-xl border border-[#1E2433] bg-[#232A3A] px-2.5 py-1.5"
            >
              <span className="text-[10px] font-bold text-[#95A6BF]">CALL</span>
              <span className="truncate pl-2 text-[11px] font-bold text-[#FFD147]">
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
                  onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
                  className="steel-hover-item cursor-pointer flex items-center justify-between rounded-lg border border-[#1D2331] bg-[#212838] px-2 py-1"
                >
                  <span className="font-bold text-[#8B9BB4]">{reg}</span>
                  <span className="font-bold text-[#74D9FF]">{val}</span>
                </div>
              ))}
            </div>

            {/* Flags */}
            <div
              onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
              className="steel-hover-item cursor-pointer flex items-center justify-between rounded-xl border border-[#1D2331] bg-[#212838] px-2.5 py-1.5 text-[11px]"
            >
              <span className="font-bold text-[#95A6BF]">FLAGS</span>
              <div className="flex gap-1">
                {[
                  ["ZF", cpu.zf],
                  ["CF", cpu.cf],
                  ["SF", cpu.sf],
                  ["OF", cpu.of],
                ].map(([flag, on]) => (
                  <span
                    key={flag as string}
                    className={`rounded-md px-1.5 py-0.5 font-bold ${
                      on
                        ? "bg-[#5CC41C] text-[#173B03] shadow-xs"
                        : "bg-[#151A25] text-[#66768F]"
                    }`}
                  >
                    {flag as string}={on ? "1" : "0"}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div
                onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
                className="steel-hover-item cursor-pointer flex items-center justify-between rounded-lg border border-[#1D2331] bg-[#212838] px-2.5 py-1"
              >
                <span className="text-[#8B9BB4]">POS</span>
                <span className="font-bold text-[#96EE48]">
                  ({game.playerRow}, {game.playerCol})
                </span>
              </div>
              <div
                onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
                className="steel-hover-item cursor-pointer flex items-center justify-between rounded-lg border border-[#1D2331] bg-[#212838] px-2.5 py-1"
              >
                <span className="text-[#8B9BB4]">OFF</span>
                <span className="font-bold text-[#96EE48]">+{cpu.offset}</span>
              </div>
            </div>

            <div
              onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
              className="steel-hover-item cursor-pointer flex items-center justify-between rounded-lg border border-[#1D2331] bg-[#212838] px-2.5 py-1 text-[11px]"
            >
              <span className="text-[#8B9BB4]">MASK</span>
              <span className="font-bold text-[#FFD147]">
                {toHex8(game.inventoryMask)} · {toBin8(game.inventoryMask)}
              </span>
            </div>
          </div>

          {/* Bit Flag Gem Chips */}
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {bitFlags.map((f) => (
              <div
                key={f.bit}
                onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
                className={`steel-hover-item cursor-pointer rounded-lg border px-1.5 py-1 text-center font-mono-code text-[10px] font-bold ${
                  f.active
                    ? "border-[#7E4306] bg-gradient-to-b from-[#FFD74D] to-[#E6930E] text-[#3F1C05] shadow-xs"
                    : "border-[#1D2331] bg-[#1A202D] text-[#687891]"
                }`}
              >
                {f.bit} {f.label}
              </div>
            ))}
          </div>

          {/* Live Assembly Trace Console */}
          <div
            onMouseEnter={() => playSfx("hoverLoot", sfxOn)}
            className="steel-hover-item cursor-pointer mt-3 rounded-xl border-2 border-[#161B26] bg-[#141923] p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#90A2BD]">
                Live 8086 Trace
              </span>
              <button
                onMouseEnter={() => playSfx("hoverAsm", sfxOn)}
                onClick={() => {
                  playSfx("scan", sfxOn);
                  onOpenAsmModal();
                }}
                className="btn-asm-cyber btn-game-blue inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-sans text-[10px] font-bold text-white"
              >
                <Code2 className="asm-icon-wiggle h-3 w-3" />
                VIEW .ASM
              </button>
            </div>
            <pre className="overflow-x-auto font-mono-code text-[11px] leading-relaxed text-[#98EE54]">
              {cpu.asmTrace.join("\n")}
            </pre>
          </div>
        </div>
      </div>

      {/* LEADERBOARD — Wooden Board + Gold Ribbon + Pinned Parchment Scroll */}
      <div className="wood-board relative rounded-3xl px-3.5 pt-7 pb-4">

        <div className="ribbon-gold absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl px-4 py-1.5 whitespace-nowrap">
          <Trophy className="h-4 w-4 text-white drop-shadow" />
          <span className="game-outline-sm font-game text-sm tracking-wider text-white">
            HIGH SCORES
          </span>
        </div>

        <div className="parchment-scroll rounded-2xl p-3">
          {/* Mode Filter Tabs */}
          <div className="mb-2.5 grid grid-cols-4 gap-1 rounded-xl border-2 border-[#A46B33] bg-[#D9B682] p-1 font-sans text-[10px] font-bold">
            {(["ALL", "CLASSIC", "TORCH", "SPEEDRUN"] as const).map((m) => (
              <button
                key={m}
                onMouseEnter={() => playSfx("hoverTab", sfxOn)}
                onClick={() => {
                  onFilterMode(m);
                  playSfx("hoverTab", sfxOn);
                }}
                className={`btn-filter-tab rounded-lg py-1 ${
                  filterMode === m
                    ? "btn-game-green text-white"
                    : "text-[#572B0E]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 font-sans text-xs">
            {filteredBoard.map((row, idx) => (
              <div
                key={row.id}
                onMouseEnter={() => playSfx("hoverRank", sfxOn)}
                className="section-hover-item cursor-pointer flex items-center justify-between rounded-xl border-2 border-[#C89D64] bg-[#FFF5DF] px-2.5 py-1.5 shadow-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-game text-[11px] text-white ${
                      idx === 0
                        ? "bg-[#F09B12] ring-2 ring-[#7D4204]"
                        : idx === 1
                        ? "bg-[#7A8BA3] ring-2 ring-[#3B4657]"
                        : idx === 2
                        ? "bg-[#C96B2B] ring-2 ring-[#6B310B]"
                        : "bg-[#9E7853]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate font-bold text-[#46230D]">
                    {row.player}
                  </span>
                  <span className="rounded-md bg-[#E8CDA0] px-1.5 py-0.5 font-mono-code text-[9px] font-bold text-[#6B3B16]">
                    {row.mode}
                  </span>
                </div>
                <span className="font-game text-sm text-[#C46608]">
                  {String(row.score).padStart(5, "0")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
