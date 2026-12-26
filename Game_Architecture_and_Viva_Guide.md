# Treasure Hunt 8086 — Complete Architecture, New Features & Viva Guide

- **16-bit 8086 Assembly Source (EMU8086):** [`Code.asm`](./Code.asm) *(33 modular procedures, 992 instructions, 0 verification errors)*
- **Interactive Next.js Web Arcade GUI:** [`treasure-hunt-web/`](./treasure-hunt-web) *(8086 engine mirror with live CPU Register/Flag Inspector, Virtual Port 199 LED Display, 100 mode-specific Level 2 logic gates, and dynamic mixed-base / 8086-trace Level 3 vault)*

---

## 1. All 11 Standout Features Mapped to CS226 / CS226L Teachings

| # | Feature | Implementation in `Code.asm` | Exact Course Teaching |
| :-: | :--- | :--- | :--- |
| **1** | **Colorized 5×7 Maze Tiles** | `PRINT_COLOR_CHAR`, `TILE_CHARS`/`TILE_COLORS` table lookup | **Week 2** 8-bit attribute nibbles (`bg\|fg`) + **BIOS `INT 10h`** + **Lab 09** Linear Search + **Week 7** `[BX+SI]` |
| **2** | **Torch Fog-of-War (`F`)** | `TORCH_MODE`, `XOR TORCH_MODE, 1`, `DRAW_MAP` (`+50` bonus) | **Lab 07** Bitwise `XOR` toggle + unsigned `JA`/`JBE` |
| **3** | **Hot / Warm / Cold Radar** | `SHOW_RADAR`, `ABS_DIFF` (`\|r-3\| + \|c-5\|`) | **Week 2 & 7** Unsigned subtraction via `JAE`/`XCHG`/`SUB` |
| **4** | **LIFO Undo Move (`U`)** | `UNDO_STACK DW 16 DUP(0)`, `PUSH_UNDO`, `DO_UNDO` | **Lab 07** Stack LIFO + **Week 7** `[BX+SI]` + **Lab 09** WORD stride (`±2`) |
| **5** | **Live 8-Bit Binary Relics** | `PRINT_BIN8`, `INVENTORY_MASK` (`00000111b`) | **Week 2** Binary + **Week 6–7** Carry Flag (`CF`) + **Lab 05** `JC` + **Lab 06** `CX=8, LOOP` |
| **6** | **Retro Hardware Beeps** | `PLAY_BEEP` (`DL=07h`, `INT 21h, AH=02h`) | **Week 2 & Irvine** ASCII `07h` (`BEL`) |
| **7** | **Patrolling Maze Guard (`G`)** | `MOVE_GUARD`, `XOR GUARD_DIR, 1` patrolling `(1,5) ↔ (2,5)` | **Lab 07** Bitwise `XOR` direction flip + **Lab 09** `GET_MAP_PTR` |
| **8** | **Paired Teleport Portals (`@`)** | `L1_PORTAL_WARP` (`(1,2) → (3,4)` & `(3,3) → (1,1)`) | **Week 4 & 7** Direct memory updates + Register Indirect `[SI]` |
| **9** | **Randomized Runs (`INT 1Ah`)** | `INIT_RANDOM` reads BIOS clock ticks (`DX`) to set Mimic bit & rotate Level 3 `VAULT_CHESTS` | **Irvine Ch. 16 / App. D** (`INT 1Ah, AH=00h`) + **Labs 09–10** dynamic `FIND_MAX_BYTE` & `LINEAR_SEARCH_BYTE` |
| **10** | **Mystery / Mimic Chest (`M`) + Echo Scan (`E`)** | `L1_MYSTERY`, `L1_SCAN_MIMIC`, `AND AL, 00000001b` → `ZF` | **Week 6–7** Bit testing & Zero Flag (`ZF`) |
| **11** | **Combo Streak (`SHL ×2`) & Hunter Rank** | `ADD_SCORE_STACK` (`SHL AX, 1` when `COMBO_STREAK ≥ 2`), `PRINT_RANK` (`S/A/B/C`) | **CS226 Shift Arithmetic** (`SHL`) + **Labs 10–11** Unsigned `JAE`/`JB` + **Stack Frame `[BP+4]`** + **`OUT 199, AX`** |

---

## 2. Web Arcade Expansions (`Level 1`, `Level 2` & `Level 3`)

The Next.js web edition (`treasure-hunt-web/`) mirrors the 8086 register/flag model while expanding replayability across all three levels:

### Level 1 — 5 Balanced Rotating 5×7 Vault Maps (`gameEngine.ts`)
- Rotates across **5 guaranteed-solvable dungeon layouts**: *Classic Catacomb*, *Mirror Crypt*, *Twin Bridges*, *Crossroads Sanctum*, and *Guardian's Gauntlet* with vertical/horizontal patrolling guards (`G`), paired teleport portals (`@`), traps (`X`), Mystery/Mimic chest (`M`), and Torch Flash (`F`) 1-tile entity shifts.

### Level 2 — 100 Mode-Specific 8086 Logic-Gate Questions (`gateQuestions.ts`)
- Replaces static bitmask prompts with a **100-question mode-specific question bank** drawn from per-mode shuffle bags (non-repeating until a mode's pool is exhausted, 2 locks per run, 3 attempts):
  - **CLASSIC (34 questions):** `AND` (12), `OR` (11), `XOR` (11)
  - **TORCH (33 questions):** `NAND` (9), `NOR` (8), `XNOR` (8), 3-bit & 4-bit `NOT` inverters (8)
  - **SPEEDRUN (33 questions):** `SHL` (8), `SHR` (8), 4-bit `ROL`/`ROR` rotates (8), and 2-stage chained combo gates (`AND`/`OR`/`XOR`, 9)
- Every question computes a single decimal answer (`0–9`) and streams live 8086 assembly instructions into the Engine Inspector.

### Level 3 — Mixed-Base Chest Search & Chained 8086 Trace Vault (`level3Challenges.ts`)
- **Stage A — Mixed-Base Dynamic Search (`SI = 0–5`):**
  - 6 sealed chests contain distinct values (`2–15`, 3 evens + 3 odds) formatted across **Hex** (`0Ch`), **Binary** (`1010b`), and **Decimal** (`9`) to test **Week 2** base conversion.
  - Dynamic objective per run: **2nd Largest** (`FIND_MAX2_BYTE`), **Largest Even** (`TEST AL, 1`, LSB = 0), **Smallest Odd** (`TEST AL, 1`, LSB = 1), or **Largest** (`FIND_MAX_BYTE`, Classic).
  - Selecting the matching chest (click or press `0–5`) validates via `LINEAR_SEARCH_BYTE` (`BH = FFh` sentinel miss) and awards the Master Key (`00000100b`).
- **Stage B — Dynamic 3-Digit 8086 Trace Vault (`D1`, `D2`, `D3`):**
  - **D1 (Chained to Stage A):** Feeds Stage A's winning chest value into `AND 0111b` + `XOR` or `SHR AL, 1` + `ADD`.
  - **D2 (LIFO Stack / `XCHG` + `SUB`):** Traces `PUSH`/`POP` stack pops or `XCHG AX, BX` + `SUB` (**Lab 07 & Week 2**).
  - **D3 (`LOOP` / Bit Shifts):** Traces `CX`-driven `LOOP` counters or `SHL`/`SHR` arithmetic (**Labs 05–06**).

---

## 3. Quick Demo Playthrough

### EMU8086 Console (`Code.asm`)
- **Level 1 Maze (`#P@*.G# / #.#X#.# / #*M@.T#`):**
  - Press **`E`** to scan Mystery Chest `M` safely (reveals Safe Gold `+75` or Mimic Trap!).
  - Press **`F`** to toggle Torch Fog-of-War (`+50` bonus on clear!).
  - Press **`D`** onto Portal `@` at `(1,2)` → **WARPS** straight to `(3,4)` right next to Chest `T`!
  - Press **`U`** to demonstrate LIFO Undo, then step right onto `T` → **Level 1 Cleared (`00000001b`)**!
- **Level 2 Cipher Lockbox:** Enter **`8`** (`1010b AND 1100b`), then **`5`** (`0111b XOR 0010b`) → **Level 2 Cleared (`00000011b`)**!
- **Level 3 Guardian Vault:**
  - Stage A: Enter **`9`** (located dynamically wherever `INT 1Ah` rotated it via `FIND_MAX_BYTE` + `LINEAR_SEARCH_BYTE`!) → **`00000111b`**!
  - Stage B: Enter **`427`** → **Grand Victory + S/A/B/C Hunter Rank + Virtual Port 199 LED Display**!

### Web Arcade (`treasure-hunt-web/`)
- **Level 1:** Pick `CLASSIC`, `TORCH`, or `SPEEDRUN` and clear any of the 5 rotating 5×7 maps using `W/A/S/D`, Flash (`F`), Undo (`U`), and Scan (`E`).
- **Level 2:** Solve 2 randomized mode-specific logic-gate locks (drawn from the 100-question bank) by entering the decimal output (`0–9`).
- **Level 3:** Convert the 6 Hex/Bin/Dec chests to satisfy Stage A's dynamic search objective (click or press `0–5`), then trace `D1` (chained from Stage A), `D2` (Stack/`XCHG`), and `D3` (`LOOP`/Shift) to unlock the 3-digit Grand Vault!
