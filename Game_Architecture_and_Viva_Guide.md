# Treasure Hunt 8086 — Complete Architecture, New Features & Viva Guide

- **16-bit 8086 Assembly Source (EMU8086):** [treasure_hunt.asm](file:///c:/Users/Laptop/Documents/lab-assignment/Coal_Theory_CCP/CS226L_Lab_Muhammad_Waleed/Assignments/Semester_Project_CCP/Treasure_Hunt_Project/treasure_hunt.asm) *(33 modular procedures, 992 instructions, 0 verification errors)*
- **Interactive Next.js Web Arcade GUI:** [treasure-hunt-web/](file:///c:/Users/Laptop/Documents/lab-assignment/Coal_Theory_CCP/CS226L_Lab_Muhammad_Waleed/Assignments/Semester_Project_CCP/Treasure_Hunt_Project/treasure-hunt-web) *(1:1 mirror of `treasure_hunt.asm` with live 8086 Engine Inspector & Virtual Port 199 LED Display)*

---

## 1. All 11 Standout Features Mapped to CS226 / CS226L Teachings

| # | Feature | Implementation in `treasure_hunt.asm` | Exact Course Teaching |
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

## 2. Quick Demo Playthrough (Works Identically in EMU8086 & Web GUI)
- **Level 1 Maze (`#P@*.G# / #.#X#.# / #*M@.T#`):**
  - Press **`E`** to scan Mystery Chest `M` safely (reveals Safe Gold `+75` or Mimic Trap!).
  - Press **`F`** to toggle Torch Fog-of-War (`+50` bonus on clear!).
  - Press **`D`** onto Portal `@` at `(1,2)` → **WARPS** straight to `(3,4)` right next to Chest `T`!
  - Press **`U`** to demonstrate LIFO Undo, then step right onto `T` → **Level 1 Cleared (`00000001b`)**!
- **Level 2 Cipher Lockbox:** Enter **`8`** (`1010b AND 1100b`), then **`5`** (`0111b XOR 0010b`) → **Level 2 Cleared (`00000011b`)**!
- **Level 3 Guardian Vault:**
  - Stage A: Enter **`9`** (located dynamically wherever `INT 1Ah` rotated it via `FIND_MAX_BYTE` + `LINEAR_SEARCH_BYTE`!) → **`00000111b`**!
  - Stage B: Enter **`427`** → **Grand Victory + S/A/B/C Hunter Rank + Virtual Port 199 LED Display**!
