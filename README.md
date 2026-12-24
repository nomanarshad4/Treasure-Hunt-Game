# Treasure Hunt 8086

Interactive 3-level dungeon puzzle & treasure-hunting game for **[Treasure Hunt 8086](https://treasure-hunt-web-mu.vercel.app/)**—pairing a 16-bit 8086 Assembly engine (EMU8086) with a 2D wooden-and-stone adventure web GUI, live register/flag inspector, and virtual Port `199` LED display.

Built with **16-bit 8086 Assembly**, **Next.js 15 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS 4**, deployed on **Vercel**.

<p align="center">
  <img src="docs/screenshots/menu.png" alt="Treasure Hunt 8086 start screen and 8086 Engine Inspector" width="100%" />
</p>

---

## Preview

### Dark Maze & Torch Flash (`Level 1`)

| Fog-of-War Start (`?`) | Torch Flash Reveal (`[F]`) |
| :---: | :---: |
| <img src="docs/screenshots/level1-dark.png" alt="Dark maze with 3x3 hero lantern" width="100%" /> | <img src="docs/screenshots/level1-flash.png" alt="Torch Flash illuminating the 5x7 dungeon" width="100%" /> |

### In-App 8086 Assembly Viewer

<p align="center">
  <img src="docs/screenshots/asm-viewer.png" alt="Built-in 16-bit 8086 .ASM source viewer" width="100%" />
</p>

---

## Game Modes & Levels

### 3 Difficulty Modes
- **CLASSIC** — `15` moves · `3` Torch Flashes · standard scoring
- **TORCH** — `15` moves · `1` Torch Flash · `+50` bonus on clear
- **SPEEDRUN** — `12` moves · `2` Torch Flashes · `×2` combo (`SHL AX, 1`) active from move 1

### 3 Playable Levels

| Level | Objective |
| :--- | :--- |
| **Level 1 · Dungeon Maze** | Navigate 5 rotating 5×7 maps (`W/A/S/D`, D-Pad, or swipe) in the dark. Use **Flash (`F`)** to briefly reveal the vault (shifting Chest `T` & items 1 box on your next step), **Undo (`U`)** once via LIFO stack, **Scan (`E`)** the Mystery/Mimic Chest `M`, warp through Portals `@`, and dodge Guard `G` & Traps `X`. |
| **Level 2 · Cipher Lock** | Solve two 8086 bitwise puzzles (`AND` bitmask & `XOR` cipher) within 3 attempts. |
| **Level 3 · Guardian Vault** | Locate the max-value chest across 6 clock-rotated chests (`INT 1Ah`), then enter the 3-digit vault code to earn an **S / A / B / C Hunter Rank**. |

---

## Stack

- **Assembly Core:** 16-bit x86 / 8086 (`Code.asm`) for **EMU8086** — `INT 10h` color text mode, `INT 1Ah` clock entropy, `INT 21h` I/O & `07h` audio beep, and `OUT 199, AX` virtual 7-segment LED
- **Web Framework:** Next.js 15 App Router, React 19, TypeScript (strict)
- **Styling & Icons:** Tailwind CSS 4, custom wooden/parchment/steel CSS tokens (`globals.css`), `lucide-react`, custom inline SVGs
- **Typography:** `Lilita One`, `Fredoka`, `Anton`, `Barlow Condensed`, and `JetBrains Mono` via `next/font/google`
- **Audio & Storage:** Zero-dependency Web Audio API chiptune & UI sound synthesizer (`sfx.ts`) + `localStorage` leaderboard
- **Deployment:** Vercel ([treasure-hunt-web-mu.vercel.app](https://treasure-hunt-web-mu.vercel.app/))

---

## Local Development

### Web App (`treasure-hunt-web/`)

```bash
cd treasure-hunt-web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script | Action |
| :--- | :--- |
| `npm run dev` | Starts Next.js development server on port `3000` |
| `npm run build` | Builds and statically prerenders the production bundle |
| `npm run start` | Serves the production build locally |
| `npm run lint` | Runs Next.js ESLint checks |

### 8086 Assembly (`Code.asm`)

1. Open **EMU8086** (or **EMU8086 Lab Studio**).
2. Load [`Code.asm`](./Code.asm) and click **Emulate → Run** to launch the console game and virtual Port `199` LED display.

---

## Project Structure

```text
.
├── Code.asm                               # 16-bit 8086 Assembly game (EMU8086 EXE)
├── Game_Architecture_and_Viva_Guide.md    # Architecture notes and Viva Q&A
├── docs/screenshots/                      # Live site screenshots used in README.md
└── treasure-hunt-web/                     # Next.js 15 web app
    ├── public/treasure_hunt.asm           # Bundled .ASM source for in-app viewer
    └── src/
        ├── app/                           # Layout, page entry, and game CSS theme
        ├── components/                    # Playable board + live 8086 Engine Inspector
        └── lib/                           # 8086 state mirror (gameEngine.ts) & Web Audio (sfx.ts)
```

---

## Deployment

Live on **Vercel** at **[treasure-hunt-web-mu.vercel.app](https://treasure-hunt-web-mu.vercel.app/)**.

- **Root Directory:** `treasure-hunt-web`
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`

---

## Context

Built for **CS226 / CS226L — Computer Organization & Assembly Language (Semester Project CCP)**, BSCS Fall 2026, **NASTP Institute of Information Technology (NIIT)**.
