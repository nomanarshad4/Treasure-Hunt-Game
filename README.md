# Treasure Hunt 8086 — Interactive Assembly Arcade Game

Interactive 3-level treasure-hunting game and live 8086 CPU telemetry studio for **[Treasure Hunt 8086](https://treasure-hunt-web-mu.vercel.app/)**—pairing a complete 16-bit 8086 Assembly implementation (EMU8086) with a retro arcade web GUI, real-time register/flag inspector, and virtual Port `199` 7-segment LED display.

Built with **16-bit 8086 Assembly (EMU8086)**, **Next.js 15 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS 4**, deployed to **Vercel**.

---

## Live Demo

- **Web Arcade GUI:** [https://treasure-hunt-web-mu.vercel.app/](https://treasure-hunt-web-mu.vercel.app/)
- **16-bit 8086 Assembly Source:** [`treasure_hunt.asm`](./treasure_hunt.asm) *(also viewable and downloadable directly inside the web app)*

---

## Gameplay & Levels

| Stage | Module | Gameplay Mechanics |
| :--- | :--- | :--- |
| **Level 1** | **The Hidden Vault Maze** (`PLAY_LEVEL1`) | Navigate a 5×7 dungeon grid (`W/A/S/D` or D-Pad/swipe) within 15 moves and 3 lives. Collect Gold Coins (`*`), warp across paired Portals (`@`), dodge the patrolling Guard (`G`) and Traps (`X`), scan or gamble on the Mystery/Mimic Chest (`M`), toggle Torch Fog-of-War (`F`), undo steps via LIFO stack (`U`), and reach Chest `T`. |
| **Level 2** | **Ancient Cipher Lockbox** (`PLAY_LEVEL2`) | Unlock the vault gate by solving 2 live bitwise logic puzzles computed dynamically in 8086 registers: an `AND` bitmask lock (`1010b AND 1100b`) and an `XOR` cipher lock (`0111b XOR 0010b`) within 3 attempts. |
| **Level 3** | **The Guardian's Vault** (`PLAY_LEVEL3`) | **Stage A:** Locate the Master Key inside 6 clock-rotated chests (`INT 1Ah`) using dynamic max-finding and linear search (`FFh` sentinel). **Stage B:** Crack the final 3-digit vault combination (`427`) within 3 attempts to claim the Grand Treasure and earn an **S / A / B / C Hunter Rank**. |

---

## Core & Niche 8086 Features

Every mechanic strictly implements CS226 Theory & CS226L Lab teachings—no external assembly libraries, no signed `JG`/`JL` jumps, and 100% balanced stack frames:

| Feature | 8086 Implementation | COAL Concept Demonstrated |
| :--- | :--- | :--- |
| **Live 8086 Engine Inspector** | Web GUI mirrors `AX–SP`, `ZF/CF/SF/OF`, `OFFSET`, `RELIC MASK` & `.ASM` trace | Registers, Status Flags, Memory Addressing |
| **Virtual 7-Segment LED** | `OUT 199, AX` + `#start=led_display.exe#` | Hardware I/O Port Interfacing |
| **Colorized 5×7 Maze** | `PRINT_COLOR_CHAR` (`INT 10h`) + `TILE_CHARS`/`TILE_COLORS` table | 8-bit Attribute Nibbles & `[BX+SI]` Lookup |
| **Torch Fog-of-War (`F`)** | `XOR TORCH_MODE, 1` (`+50` clear bonus) | Bitwise Toggle & Unsigned `JA`/`JBE` Bounds |
| **Hot / Warm / Cold Radar** | `SHOW_RADAR` + `ABS_DIFF` (`\|r-3\| + \|c-5\|`) | Unsigned Subtraction via `JAE`/`XCHG`/`SUB` |
| **LIFO Undo Stack (`U`)** | `UNDO_STACK DW 16 DUP(0)` (`PUSH_UNDO` / `DO_UNDO`) | Software LIFO Stack & WORD Stride (`±2`) |
| **8-Bit Binary Relics** | `PRINT_BIN8` (`SHL BL, 1` + `JC` + `CX=8, LOOP`) | Carry Flag (`CF`) Bit Shifting & Binary Output |
| **Patrolling Guard (`G`)** | `MOVE_GUARD` (`XOR GUARD_DIR, 1` between `(1,5) ↔ (2,5)`) | Bitwise Direction Flip & Collision Detection |
| **Paired Portals (`@`)** | `L1_PORTAL_WARP` (`(1,2) → (3,4)` and `(3,3) → (1,1)`) | Direct Memory & Register Indirect `[SI]` Updates |
| **Randomized Runs** | `INIT_RANDOM` via BIOS `INT 1Ah` clock tick (`DX`) | Runtime Entropy & Non-Hardcoded Array Search |
| **Mystery / Mimic (`M`) + Scan (`E`)** | `AND AL, 00000001b` (`ZF` flag test) | Bit Masking & Risk-Reward Resource Tradeoff |
| **Combo Multiplier & Rank** | `ADD_SCORE_STACK` (`[BP+4]`, `SHL AX, 1`, `ADD SP, 2`), `PRINT_RANK` | Stack Parameter Passing & Shift Multiplication |

---

## Stack

- **Assembly Core:** 16-bit x86 / 8086 Multi-Segment EXE (`data`, `stack`, `code` segments) for **EMU8086** & **EMU8086 Lab Studio** — 33 modular procedures, 992 instructions, 0 static errors
- **Web Framework:** Next.js 15 (`15.5.31` App Router, static prerendered output)
- **UI & Styling:** React 19, TypeScript (strict), Tailwind CSS 4, Lucide icons, custom CRT scanlines & LED glow tokens in `treasure-hunt-web/src/app/globals.css`
- **Typography:** Press Start 2P (`--font-arcade`), JetBrains Mono (`--font-mono`), and Inter (`--font-sans`) via `next/font/google`
- **Audio & Persistence:** Zero-dependency Web Audio API 8-bit chiptune synthesizer (`sfx.ts`) + `localStorage` mode-filtered leaderboard
- **Deployment:** Vercel ([treasure-hunt-web-mu.vercel.app](https://treasure-hunt-web-mu.vercel.app/))

---

## Architecture & Modules

| Module / File | Purpose |
| :--- | :--- |
| `treasure_hunt.asm` | Complete 16-bit 8086 Assembly game (Menu, Levels 1–3, Guard, Portals, Mimic/Scan, Torch Fog, Radar, LIFO Undo, Binary Relics, Port `199` LED) |
| `Game_Architecture_and_Viva_Guide.md` | Viva Q&A, demo playthrough cheat sheet, and CS226/CS226L concept-to-procedure mapping |
| `treasure-hunt-web/src/lib/gameEngine.ts` | 1:1 TypeScript state engine mirroring every 8086 procedure, register, flag, and memory offset |
| `treasure-hunt-web/src/components/TreasureHuntArcade.tsx` | Interactive arcade cabinet UI (Start screen, 3 modes, 5×7 animated grid, D-Pad + mobile swipe, Bitwise & Vault keypads, `.ASM` modal) |
| `treasure-hunt-web/src/components/EngineInspector.tsx` | Live 8086 Engine Inspector sidebar (Port `199` LED, `AX–SP`, `ZF/CF/SF/OF`, `B0..B5` bit flags, live assembly trace, Leaderboard, Scoring Guide) |
| `treasure-hunt-web/src/lib/sfx.ts` | Web Audio API 8-bit synthesizer mirroring EMU8086 ASCII `07h` (`BEL`) audio cues |

---

## Running Locally

### Option A — 16-bit 8086 Assembly (EMU8086)

1. Open **EMU8086** or **EMU8086 Lab Studio**.
2. Open [`treasure_hunt.asm`](./treasure_hunt.asm) directly (or clear the editor with `Ctrl+A` → `Delete` before pasting so no `org 100h` COM header remains).
3. Click **Emulate → Run** — both the console window and the **Virtual LED Display (Port 199)** launch automatically.

### Option B — Next.js Arcade Web GUI

#### Prerequisites
- Node.js 20+
- npm 10+

#### 1. Install dependencies
```bash
cd treasure-hunt-web
npm install
```

#### 2. Run the dev server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

#### Scripts (`treasure-hunt-web/`)

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts Next.js development server on port `3000` |
| `npm run build` | Builds and statically prerenders the production bundle |
| `npm run start` | Serves the compiled production build locally |
| `npm run lint` | Runs Next.js ESLint checks |

---

## Project Structure

```text
.
├── README.md                                  # Project overview, feature map, and setup guide
├── treasure_hunt.asm                          # Complete 16-bit 8086 Assembly game (EMU8086 EXE)
├── Game_Architecture_and_Viva_Guide.md        # Architecture breakdown, demo guide, and Viva Q&A
└── treasure-hunt-web/                         # Next.js 15 Retro Arcade Web GUI
    ├── public/
    │   └── treasure_hunt.asm                  # Bundled 8086 source for in-app viewer & download
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx                     # Root layout, Press Start 2P / JetBrains Mono fonts
    │   │   ├── page.tsx                       # Main arcade entry point
    │   │   └── globals.css                    # Tailwind 4 theme, CRT scanlines, LED & tile effects
    │   ├── components/
    │   │   ├── TreasureHuntArcade.tsx         # Full 3-level playable arcade cabinet + controls
    │   │   └── EngineInspector.tsx            # Live 8086 CPU/Flag/Port 199 Inspector + Leaderboard
    │   └── lib/
    │       ├── gameEngine.ts                  # Exact 8086 logic & register telemetry mirror
    │       └── sfx.ts                         # Retro 8-bit Web Audio sound synthesizer
    ├── deploy-to-vercel.bat                   # One-click Windows Vercel production deploy helper
    ├── next.config.ts                         # Next.js configuration
    ├── postcss.config.mjs                     # Tailwind CSS 4 PostCSS plugin
    ├── tsconfig.json                          # Strict TypeScript config
    └── package.json                           # Dependencies and npm scripts
```

---

## Where to Edit Content

- **8086 Assembly Gameplay & Maps:** `treasure_hunt.asm` *(copy updated file to `treasure-hunt-web/public/treasure_hunt.asm` to keep the in-app viewer synced)*
- **Web Game Logic & CPU Trace:** `treasure-hunt-web/src/lib/gameEngine.ts`
- **Arcade Cabinet UI & Controls:** `treasure-hunt-web/src/components/TreasureHuntArcade.tsx`
- **8086 Inspector, Leaderboard & Scoring:** `treasure-hunt-web/src/components/EngineInspector.tsx`
- **Sound Effects:** `treasure-hunt-web/src/lib/sfx.ts`
- **CRT Scanlines, Colors & Animations:** `treasure-hunt-web/src/app/globals.css`

---

## Deployment

Deployed live on **Vercel** at **[treasure-hunt-web-mu.vercel.app](https://treasure-hunt-web-mu.vercel.app/)**.

- **Root Directory:** `treasure-hunt-web`
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`

---

## Academic Context

Developed for **CS226 / CS226L — Computer Organization & Assembly Language (Semester Project CCP)**, BSCS Fall 2026, **NASTP Institute of Information Technology (NIIT)**.
