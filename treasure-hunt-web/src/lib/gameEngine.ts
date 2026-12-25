// 1:1 Mirror of treasure_hunt.asm (CS226L 8086 Assembly Engine)
import type { SoundKind } from "./sfx";
import { type GateQuestion, pickLevel2Questions } from "./gateQuestions";
import {
  type Level3StageAChallenge,
  type Level3StageBChallenge,
  generateLevel3StageA,
  generateLevel3StageB,
} from "./level3Challenges";

export type GameMode = "CLASSIC" | "TORCH" | "SPEEDRUN";
export type ScreenPhase =
  | "MENU"
  | "LEVEL1"
  | "LEVEL1_CLEAR"
  | "LEVEL2"
  | "LEVEL2_CLEAR"
  | "LEVEL3_A"
  | "LEVEL3_B"
  | "VICTORY"
  | "GAMEOVER";

export interface CpuState {
  lastCall: string;
  execUs: number;
  ax: number;
  bx: number;
  cx: number;
  dx: number;
  si: number;
  sp: number;
  zf: boolean;
  cf: boolean;
  sf: boolean;
  of: boolean;
  offset: number;
  tileByte: number;
  asmTrace: string[];
}

export interface GameState {
  phase: ScreenPhase;
  mode: GameMode;
  playerName: string;
  mapId: number;
  mapName: string;
  map: string[]; // 35 bytes (5 rows x 7 cols)
  playerRow: number;
  playerCol: number;
  guardRow: number;
  guardCol: number;
  guardDir: 0 | 1;
  guardAxis: "V" | "H";
  guardLaneIndices: number[];
  movesLeft: number;
  livesLeft: number;
  level: 1 | 2 | 3;
  treasuresFound: number;
  comboStreak: number;
  score: number;
  highScore: number;
  inventoryMask: number; // bit0=L1 Key, bit1=L2 Gem, bit2=L3 Master Key
  torchMode: 0 | 1; // 1 = dark fog-of-war active (core loop in all 3 modes)
  flashLit: boolean; // true during brief Torch Flash full-map reveal
  maxTorchUses: number; // CLASSIC: 3, SPEEDRUN: 2, TORCH: 1
  torchUsesLeft: number;
  undoUsesLeft: number; // max 1 use per run
  pendingTorchShift: boolean; // triggers 1-tile entity shift on very next move
  lastShiftCount: number;
  mimicIsTrap: 0 | 1;
  mimicScanned: boolean;
  undoStack: Array<{ row: number; col: number }>;
  // Level 2 state
  l2Stage: 1 | 2;
  l2Questions: [GateQuestion, GateQuestion];
  // Level 3 state
  vaultChests: string[]; // 6 rotated chest digits
  maxChestDigit: string;
  l3StageA: Level3StageAChallenge;
  l3StageB: Level3StageBChallenge;
  lastSearchIdx: number; // 0..5 or 0xFF
  vaultInput: string;
  statusMessage: string;
  statusTone: "info" | "good" | "warn" | "danger";
  cpu: CpuState;
}

export const MAP_ROWS = 5;
export const MAP_COLS = 7;
export const MAX_TORCH_USES = 3;
export const MAX_UNDO_USES = 1;

export function getMaxTorchUses(mode: GameMode): number {
  if (mode === "TORCH") return 1;
  if (mode === "SPEEDRUN") return 2;
  return 3;
}

export const MAP_TEMPLATE: string[] = [
  "#", "#", "#", "#", "#", "#", "#",
  "#", "P", "@", "*", ".", ".", "G", // Note: Wait -> match treasure_hunt.asm exact 5x7!
];

export interface VaultMapDef {
  id: number;
  name: string;
  template: string[];
  guardAxis: "V" | "H";
  guardDir: 0 | 1; // 0 = +1 (down/right), 1 = -1 (up/left)
}

// 5 distinct, guaranteed-solvable 5x7 Dungeon Vault Maps
export const VAULT_MAPS: VaultMapDef[] = [
  {
    id: 1,
    name: "Classic Catacomb",
    template: (
      "#######" +
      "#P@M.G#" +
      "#.#X#.#" +
      "#*.*@T#" +
      "#######"
    ).split(""),
    guardAxis: "V",
    guardDir: 0, // (1,5) <-> (2,5)
  },
  {
    id: 2,
    name: "Mirror Crypt",
    template: (
      "#######" +
      "#T.@M@#" +
      "#*G#X.#" +
      "#..*.P#" +
      "#######"
    ).split(""),
    guardAxis: "V",
    guardDir: 1, // (2,2) <-> (1,2)
  },
  {
    id: 3,
    name: "Twin Bridges",
    template: (
      "#######" +
      "#*@..T#" +
      "#.#G#X#" +
      "#P*.M@#" +
      "#######"
    ).split(""),
    guardAxis: "V",
    guardDir: 0, // (2,3) <-> (3,3)
  },
  {
    id: 4,
    name: "Crossroads Sanctum",
    template: (
      "#######" +
      "#@M*.P#" +
      "#G.#X.#" +
      "#T..*@#"+
      "#######"
    ).split(""),
    guardAxis: "H",
    guardDir: 0, // (2,1) <-> (2,2)
  },
  {
    id: 5,
    name: "Guardian's Gauntlet",
    template: (
      "#######" +
      "#*...@#" +
      "#P#G..#" +
      "#@X#MT#" +
      "#######"
    ).split(""),
    guardAxis: "H",
    guardDir: 0, // (2,3) <-> (2,4)
  },
];

export const EXACT_MAP_TEMPLATE: string[] = VAULT_MAPS[0].template;

export const CHEST_TEMPLATE = ["3", "7", "2", "9", "5", "1"];

export function toHex16(n: number): string {
  return ((n & 0xffff) >>> 0).toString(16).toUpperCase().padStart(4, "0") + "h";
}

export function toHex8(n: number): string {
  return ((n & 0xff) >>> 0).toString(16).toUpperCase().padStart(2, "0") + "h";
}

export function toBin8(n: number): string {
  const raw = ((n & 0xff) >>> 0).toString(2).padStart(8, "0");
  return `${raw.slice(0, 4)}_${raw.slice(4)}b`;
}

export function getHunterRank(score: number): {
  title: string;
  grade: "S" | "A" | "B" | "C";
  color: string;
} {
  if (score >= 700) {
    return { title: "MASTER HUNTER", grade: "S", color: "text-[#C66B00]" };
  }
  if (score >= 450) {
    return { title: "GOLD EXPLORER", grade: "A", color: "text-[#B54E08]" };
  }
  if (score >= 200) {
    return { title: "SILVER SCOUT", grade: "B", color: "text-[#166BA8]" };
  }
  return { title: "BRONZE ROOKIE", grade: "C", color: "text-[#7A441F]" };
}

export function getManhattanRadar(
  row: number,
  col: number,
  map?: string[]
): {
  dist: number;
  label: "HOT!" | "WARM" | "COLD";
  detail: string;
} {
  let chestRow = 3;
  let chestCol = 5;
  if (map) {
    const tIdx = map.indexOf("T");
    if (tIdx !== -1) {
      chestRow = Math.floor(tIdx / MAP_COLS);
      chestCol = tIdx % MAP_COLS;
    }
  }
  const dist = Math.abs(row - chestRow) + Math.abs(col - chestCol);
  if (dist <= 2) {
    return { dist, label: "HOT!", detail: `${dist} step${dist === 1 ? "" : "s"} from Chest` };
  }
  if (dist <= 4) {
    return { dist, label: "WARM", detail: `${dist} steps from Chest` };
  }
  return { dist, label: "COLD", detail: `${dist} steps from Chest` };
}

function addScoreWithCombo(
  currentScore: number,
  pts: number,
  streak: number
): { newScore: number; applied: number; doubled: boolean } {
  const doubled = streak >= 2;
  const applied = doubled ? pts << 1 : pts;
  return { newScore: currentScore + applied, applied, doubled };
}

export function createInitialGame(
  playerName: string,
  mode: GameMode,
  highScore = 0,
  excludeMapId?: number
): GameState {
  // Simulate INT 1Ah clock tick (DX)
  const clockTick = Date.now() & 0xffff;
  const mimicIsTrap = (clockTick & 1) as 0 | 1;
  const rotCount = (clockTick >> 1) & 0x03;

  const vaultChests = [...CHEST_TEMPLATE];
  for (let r = 0; r < rotCount; r++) {
    const first = vaultChests.shift()!;
    vaultChests.push(first);
  }
  const maxChestDigit = vaultChests.reduce((m, c) => (c > m ? c : m), vaultChests[0]);

  // Pick a random dungeon layout (never repeating the immediately previous map)
  const pool =
    excludeMapId !== undefined
      ? VAULT_MAPS.filter((m) => m.id !== excludeMapId)
      : VAULT_MAPS;
  const chosenMap = pool[Math.floor(Math.random() * pool.length)] ?? VAULT_MAPS[0];

  const map = [...chosenMap.template];
  const pIdx = map.indexOf("P");
  const playerRow = pIdx !== -1 ? Math.floor(pIdx / MAP_COLS) : 1;
  const playerCol = pIdx !== -1 ? pIdx % MAP_COLS : 1;

  const gIdx = map.indexOf("G");
  const guardRow = gIdx !== -1 ? Math.floor(gIdx / MAP_COLS) : 1;
  const guardCol = gIdx !== -1 ? gIdx % MAP_COLS : 5;
  const gStep = chosenMap.guardDir === 0 ? 1 : -1;
  const gNextRow = chosenMap.guardAxis === "V" ? guardRow + gStep : guardRow;
  const gNextCol = chosenMap.guardAxis === "H" ? guardCol + gStep : guardCol;
  const guardLaneIndices = [
    guardRow * MAP_COLS + guardCol,
    gNextRow * MAP_COLS + gNextCol,
  ];

  // All 3 modes start in the dark (?) — Flash reveals the vault briefly!
  const torchMode: 0 | 1 = 1;
  const maxTorchUses = getMaxTorchUses(mode);
  const movesLeft = mode === "SPEEDRUN" ? 12 : 15;
  const comboStreak = mode === "SPEEDRUN" ? 2 : 0;

  return {
    phase: "LEVEL1",
    mode,
    playerName: playerName.trim() || "PLAYER",
    mapId: chosenMap.id,
    mapName: chosenMap.name,
    map,
    playerRow,
    playerCol,
    guardRow,
    guardCol,
    guardDir: chosenMap.guardDir,
    guardAxis: chosenMap.guardAxis,
    guardLaneIndices,
    movesLeft,
    livesLeft: 3,
    level: 1,
    treasuresFound: 0,
    comboStreak,
    score: 0,
    highScore,
    inventoryMask: 0,
    torchMode,
    flashLit: false,
    maxTorchUses,
    torchUsesLeft: maxTorchUses,
    undoUsesLeft: MAX_UNDO_USES,
    pendingTorchShift: false,
    lastShiftCount: 0,
    mimicIsTrap,
    mimicScanned: false,
    undoStack: [],
    l2Stage: 1,
    l2Questions: pickLevel2Questions(mode),
    vaultChests,
    maxChestDigit,
    l3StageA: generateLevel3StageA(mode),
    l3StageB: generateLevel3StageB(7, mode),
    lastSearchIdx: 0xff,
    vaultInput: "",
    statusMessage:
      mode === "TORCH"
        ? `MAP #${chosenMap.id} (${chosenMap.name}) — HARDCORE DARK! Only 1 Flash — clear for +50 bonus!`
        : mode === "SPEEDRUN"
        ? `MAP #${chosenMap.id} (${chosenMap.name}) — SPEEDRUN! Dark vault, 12 moves, 2 Flashes & ×2 Combo!`
        : `MAP #${chosenMap.id} (${chosenMap.name}) — Press [F] Flash (3 uses) to spot Chest T in the dark!`,
    statusTone: "info",
    cpu: {
      lastCall: `INIT_GAME → MAP_${chosenMap.id}`,
      execUs: 14,
      ax: chosenMap.id,
      bx: (playerRow << 8) | playerCol,
      cx: 35,
      dx: clockTick,
      si: pIdx !== -1 ? pIdx : 8,
      sp: 0x0100,
      zf: mimicIsTrap === 0,
      cf: false,
      sf: false,
      of: false,
      offset: pIdx !== -1 ? pIdx : 8,
      tileByte: "P".charCodeAt(0),
      asmTrace: [
        `MOV AL, ${chosenMap.id}             ; Map: ${chosenMap.name}`,
        "CALL COPY_ARRAY_BYTES ; 35B map",
        "INT 1Ah               ; clock seed",
        `AND AL, 01h           ; MIMIC=${mimicIsTrap}`,
        "OUT 199, AX           ; LED = 0",
      ],
    },
  };
}

function advanceGuard(state: GameState): {
  map: string[];
  guardRow: number;
  guardCol: number;
  guardDir: 0 | 1;
  caughtPlayer: boolean;
} {
  const map = [...state.map];
  const oldIdx = state.guardRow * MAP_COLS + state.guardCol;

  const step = state.guardDir === 0 ? 1 : -1;
  const nextRow = state.guardAxis === "V" ? state.guardRow + step : state.guardRow;
  const nextCol = state.guardAxis === "H" ? state.guardCol + step : state.guardCol;
  const nextDir: 0 | 1 = (state.guardDir ^ 1) as 0 | 1;
  const newIdx = nextRow * MAP_COLS + nextCol;

  if (map[newIdx] === "P") {
    if (map[oldIdx] === "G") map[oldIdx] = ".";
    return {
      map,
      guardRow: nextRow,
      guardCol: nextCol,
      guardDir: nextDir,
      caughtPlayer: true,
    };
  }

  // Never overwrite shifted Chest/Trap/Coin/Portal/Mystery/Wall tiles
  if (map[newIdx] !== ".") {
    return {
      map,
      guardRow: state.guardRow,
      guardCol: state.guardCol,
      guardDir: nextDir,
      caughtPlayer: false,
    };
  }

  if (map[oldIdx] === "G") map[oldIdx] = ".";
  map[newIdx] = "G";
  return {
    map,
    guardRow: nextRow,
    guardCol: nextCol,
    guardDir: nextDir,
    caughtPlayer: false,
  };
}

const SHIFTABLE_TILES = new Set(["T", "X", "*", "M", "@"]);
const ORTHO_DIRS: ReadonlyArray<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Shifts Chest (T), Trap (X), Coins (*), Mystery Chest (M), and Portals (@)
 * by exactly 1 adjacent empty gap box ('.'). Each entity moves at most 1 tile.
 */
function shiftEntitiesOneStep(
  sourceMap: string[],
  playerRow: number,
  playerCol: number,
  guardLaneIndices: number[]
): { map: string[]; movedCount: number } {
  const map = [...sourceMap];
  const playerIdx = playerRow * MAP_COLS + playerCol;
  const guardLane = new Set(guardLaneIndices);
  const movedEntityDest = new Set<number>();
  let movedCount = 0;

  // Deterministic-feeling shuffle seeded by current time + tile layout
  const shuffle = <T,>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  // Two passes so entities initially boxed in by other items (like Trap 'X')
  // can step 1 box into a gap opened by an adjacent item moving first.
  // Always prioritize Chest 'T' first so it reliably shifts 1 box on every Flash!
  for (let pass = 0; pass < 2; pass++) {
    const chestIndices: number[] = [];
    const otherIndices: number[] = [];
    for (let idx = 0; idx < map.length; idx++) {
      if (SHIFTABLE_TILES.has(map[idx]) && !movedEntityDest.has(idx)) {
        if (map[idx] === "T") {
          chestIndices.push(idx);
        } else {
          otherIndices.push(idx);
        }
      }
    }

    const orderedCandidates = [...chestIndices, ...shuffle(otherIndices)];

    for (const idx of orderedCandidates) {
      const symbol = map[idx];
      if (!SHIFTABLE_TILES.has(symbol) || movedEntityDest.has(idx)) continue;

      const r = Math.floor(idx / MAP_COLS);
      const c = idx % MAP_COLS;
      const openNeighbors: number[] = [];

      for (const [dr, dc] of shuffle([...ORTHO_DIRS])) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr <= 0 || nr >= MAP_ROWS - 1 || nc <= 0 || nc >= MAP_COLS - 1) {
          continue;
        }
        const nIdx = nr * MAP_COLS + nc;
        if (nIdx !== playerIdx && map[nIdx] === ".") {
          openNeighbors.push(nIdx);
        }
      }

      if (openNeighbors.length === 0) continue;

      // Prefer keeping Chest 'T' outside the Guard's patrol lane if another open box exists
      let chosen = openNeighbors[0];
      if (symbol === "T") {
        const safeOption = openNeighbors.find((nIdx) => !guardLane.has(nIdx));
        if (safeOption !== undefined) chosen = safeOption;
      }

      map[chosen] = symbol;
      map[idx] = ".";
      movedEntityDest.add(chosen);
      movedCount += 1;
    }
  }

  return { map, movedCount };
}

export function expireTorchFlash(state: GameState): GameState {
  if (!state.flashLit) return state;
  return {
    ...state,
    flashLit: false,
    statusMessage: state.pendingTorchShift
      ? "Darkness returned! Take your next step — Chest & items will shift 1 box!"
      : "Darkness returned! Follow your Compass Radar.",
    statusTone: "info",
  };
}

export function toggleTorch(state: GameState): { next: GameState; used: boolean } {
  if (state.phase !== "LEVEL1") return { next: state, used: false };
  if (state.flashLit) {
    return {
      used: false,
      next: {
        ...state,
        statusMessage: "Torch Flash is already lighting the dungeon! Memorize & move!",
        statusTone: "info",
      },
    };
  }
  if (state.torchUsesLeft <= 0) {
    return {
      used: false,
      next: {
        ...state,
        statusMessage: `NO FLASHES LEFT (0/${state.maxTorchUses})! Rely on your 3×3 lantern & Compass Radar.`,
        statusTone: "warn",
        cpu: {
          ...state.cpu,
          lastCall: "L1_TORCH_FLASH (EMPTY)",
          execUs: 5,
          ax: 0,
          zf: true,
          asmTrace: [
            "CMP FLASH_USES_LEFT, 0 ; ZF=1 empty",
            "JE L1_FLASH_DENIED",
          ],
        },
      },
    };
  }

  const torchUsesLeft = state.torchUsesLeft - 1;
  return {
    used: true,
    next: {
      ...state,
      flashLit: true,
      torchUsesLeft,
      pendingTorchShift: true,
      statusMessage: `TORCH FLASH! (${torchUsesLeft}/${state.maxTorchUses} left) — Memorize fast! Chest & items shift 1 box on your next move!`,
      statusTone: "warn",
      cpu: {
        ...state.cpu,
        lastCall: "L1_TORCH_FLASH",
        execUs: 7,
        ax: 1,
        cx: torchUsesLeft,
        zf: torchUsesLeft === 0,
        asmTrace: [
          `DEC FLASH_USES_LEFT   ; ${torchUsesLeft}/${state.maxTorchUses} left`,
          "MOV FLASH_LIT, 1      ; brief reveal",
          "MOV SHIFT_ARMED, 1    ; shift 1 box next step!",
        ],
      },
    },
  };
}

export function scanMimic(state: GameState): GameState {
  if (state.phase !== "LEVEL1") return state;
  if (state.movesLeft <= 0) return state;

  const movesLeft = state.movesLeft - 1;
  const isTrap = state.mimicIsTrap === 1;
  const outOfMoves = movesLeft === 0;

  return {
    ...state,
    movesLeft,
    mimicScanned: true,
    phase: outOfMoves ? "GAMEOVER" : state.phase,
    highScore: Math.max(state.highScore, state.score),
    statusMessage: outOfMoves
      ? "Out of moves after scanning! The vault door sealed shut."
      : isTrap
      ? "SCANNER: DANGER! Mystery Chest M is a MIMIC TRAP (-1 life)!"
      : "SCANNER: SAFE! Mystery Chest M holds +75 JACKPOT GOLD!",
    statusTone: isTrap ? "danger" : "good",
    cpu: {
      ...state.cpu,
      lastCall: "L1_SCAN_MIMIC",
      execUs: 9,
      ax: state.mimicIsTrap,
      zf: !isTrap,
      asmTrace: [
        "DEC MOVES_LEFT        ; scan costs 1 move",
        "MOV AL, MIMIC_IS_TRAP",
        `AND AL, 00000001b     ; ZF=${!isTrap ? 1 : 0}`,
      ],
    },
  };
}

export function undoLastMove(state: GameState): { next: GameState; didUndo: boolean } {
  if (state.phase !== "LEVEL1") return { next: state, didUndo: false };
  if (state.undoUsesLeft <= 0) {
    return {
      didUndo: false,
      next: {
        ...state,
        statusMessage: `UNDO LIMIT REACHED! You can only undo ${MAX_UNDO_USES} time per run (0/${MAX_UNDO_USES} left).`,
        statusTone: "warn",
        cpu: {
          ...state.cpu,
          lastCall: "DO_UNDO (LIMIT)",
          execUs: 5,
          ax: 0,
          zf: true,
          asmTrace: [
            "CMP UNDO_USES_LEFT, 0 ; ZF=1 max 1 undo",
            "JE DO_UNDO_DENIED",
          ],
        },
      },
    };
  }
  if (state.undoStack.length === 0) {
    return {
      didUndo: false,
      next: {
        ...state,
        statusMessage: "Undo stack is empty (UNDO_SP = 0000h)!",
        statusTone: "warn",
        cpu: {
          ...state.cpu,
          lastCall: "DO_UNDO",
          execUs: 5,
          ax: 0,
          sp: 0x0100,
          zf: true,
          asmTrace: [
            "CMP UNDO_SP, 0        ; ZF=1 empty guard",
            "XOR AL, AL            ; return 0",
          ],
        },
      },
    };
  }

  const stack = [...state.undoStack];
  const prev = stack.pop()!;
  const map = [...state.map];
  const curIdx = state.playerRow * MAP_COLS + state.playerCol;
  const prevIdx = prev.row * MAP_COLS + prev.col;

  // If a shifted entity moved onto the player's previous tile, nudge it to curIdx
  const displacedTile = map[prevIdx];
  map[curIdx] = SHIFTABLE_TILES.has(displacedTile) ? displacedTile : ".";
  map[prevIdx] = "P";

  const undoUsesLeft = state.undoUsesLeft - 1;

  return {
    didUndo: true,
    next: {
      ...state,
      map,
      playerRow: prev.row,
      playerCol: prev.col,
      undoStack: stack,
      undoUsesLeft,
      statusMessage: `LIFO Undo used! Stepped back to (${prev.row}, ${prev.col}). (${undoUsesLeft}/${MAX_UNDO_USES} undo left)`,
      statusTone: "info",
      cpu: {
        ...state.cpu,
        lastCall: "DO_UNDO",
        execUs: 11,
        ax: (prev.row << 8) | prev.col,
        bx: stack.length * 2,
        cx: undoUsesLeft,
        si: prevIdx,
        offset: prevIdx,
        tileByte: "P".charCodeAt(0),
        zf: undoUsesLeft === 0,
        asmTrace: [
          "DEC UNDO_USES_LEFT    ; 1 undo max",
          "SUB UNDO_SP, 2        ; WORD stride -2",
          "MOV AX, [BX+SI]       ; pop (row,col)",
          "MOV BYTE PTR [SI], 'P'",
        ],
      },
    },
  };
}

export function movePlayerLevel1(
  state: GameState,
  dr: number,
  dc: number
): { next: GameState; sfx: SoundKind } {
  if (state.phase !== "LEVEL1") return { next: state, sfx: "step" };

  const targetRow = state.playerRow + dr;
  const targetCol = state.playerCol + dc;
  const targetIdx = targetRow * MAP_COLS + targetCol;
  const tile = state.map[targetIdx];

  if (tile === "#") {
    return {
      sfx: "wall",
      next: {
        ...state,
        statusMessage: "Blocked by a stone dungeon wall (#)! Try another way.",
        statusTone: "warn",
        cpu: {
          ...state.cpu,
          lastCall: "GET_MAP_PTR",
          execUs: 8,
          bx: (targetRow << 8) | targetCol,
          dx: "#".charCodeAt(0),
          si: targetIdx,
          offset: targetIdx,
          tileByte: "#".charCodeAt(0),
          zf: true,
          asmTrace: [
            "CALL GET_MAP_PTR      ; row*7 + col",
            "CMP DL, '#'           ; ZF=1 wall hit",
            "CALL PLAY_BEEP",
          ],
        },
      },
    };
  }

  const undoStack =
    state.undoStack.length < 16
      ? [...state.undoStack, { row: state.playerRow, col: state.playerCol }]
      : state.undoStack;
  const movesLeft = state.movesLeft - 1;
  const map = [...state.map];
  const oldIdx = state.playerRow * MAP_COLS + state.playerCol;
  map[oldIdx] = ".";

  // Portal Warp ('@') without overwriting '@' or any shifted item
  if (tile === "@") {
    // Dynamically find the paired portal '@' and pick an open adjacent gap cell
    let warpIdx = -1;
    const otherPortalIdx = map.findIndex((t, i) => t === "@" && i !== targetIdx);
    if (otherPortalIdx !== -1) {
      const pr = Math.floor(otherPortalIdx / MAP_COLS);
      const pc = otherPortalIdx % MAP_COLS;
      for (const [dr2, dc2] of ORTHO_DIRS) {
        const nr = pr + dr2;
        const nc = pc + dc2;
        const cand = nr * MAP_COLS + nc;
        if (nr > 0 && nr < MAP_ROWS - 1 && nc > 0 && nc < MAP_COLS - 1 && map[cand] === ".") {
          warpIdx = cand;
          break;
        }
      }
    }
    if (warpIdx === -1) {
      const fallbackIdx = (targetRow === 1 ? 3 : 1) * MAP_COLS + (targetRow === 1 ? 4 : 1);
      warpIdx = map[fallbackIdx] === "." ? fallbackIdx : map.indexOf(".");
      if (warpIdx === -1) warpIdx = oldIdx;
    }

    const warpRow = Math.floor(warpIdx / MAP_COLS);
    const warpCol = warpIdx % MAP_COLS;
    map[warpIdx] = "P";
    const baseState: GameState = {
      ...state,
      map,
      playerRow: warpRow,
      playerCol: warpCol,
      movesLeft,
      undoStack,
    };
    const guard = advanceGuard(baseState);
    const livesAfter = guard.caughtPlayer ? state.livesLeft - 1 : state.livesLeft;
    const streakAfter = guard.caughtPlayer ? 0 : state.comboStreak;
    const lost = livesAfter <= 0 || movesLeft <= 0;

    let finalMap = guard.map;
    let shiftedCount = 0;
    let pendingTorchShift = state.pendingTorchShift;
    const trace = [
      "CMP DL, '@'           ; portal detected",
      `MOV PLAYER_ROW, ${warpRow}     ; warp coords`,
      "CALL MOVE_GUARD       ; XOR GUARD_DIR, 1",
    ];
    if (pendingTorchShift && !lost) {
      const shifted = shiftEntitiesOneStep(
        finalMap,
        warpRow,
        warpCol,
        state.guardLaneIndices
      );
      finalMap = shifted.map;
      shiftedCount = shifted.movedCount;
      pendingTorchShift = false;
      trace.push(`CALL SHIFT_VAULT_1STEP ; ${shiftedCount} moved`);
    }

    const baseMsg = guard.caughtPlayer
      ? "PORTAL WARP — but the Guard ambushed you (-1 life)!"
      : `PORTAL WARP! Teleported (${targetRow},${targetCol}) → (${warpRow},${warpCol})!`;

    return {
      sfx: guard.caughtPlayer ? "trap" : "portal",
      next: {
        ...baseState,
        map: finalMap,
        flashLit: false,
        guardRow: guard.guardRow,
        guardCol: guard.guardCol,
        guardDir: guard.guardDir,
        livesLeft: livesAfter,
        comboStreak: streakAfter,
        pendingTorchShift,
        lastShiftCount: shiftedCount,
        phase: lost ? "GAMEOVER" : "LEVEL1",
        highScore: Math.max(state.highScore, state.score),
        statusMessage:
          shiftedCount > 0
            ? `${baseMsg} ⚡ Torch tremor shifted ${shiftedCount} vault items 1 box!`
            : baseMsg,
        statusTone: guard.caughtPlayer ? "danger" : "good",
        cpu: {
          ...state.cpu,
          lastCall:
            shiftedCount > 0
              ? "L1_PORTAL_WARP → SHIFT_VAULT_1STEP"
              : "L1_PORTAL_WARP → MOVE_GUARD",
          execUs: 13,
          bx: (warpRow << 8) | warpCol,
          si: warpIdx,
          offset: warpIdx,
          tileByte: "@".charCodeAt(0),
          zf: false,
          asmTrace: trace,
        },
      },
    };
  }

  // Standard tile placement
  map[targetIdx] = "P";
  let score = state.score;
  let highScore = state.highScore;
  let livesLeft = state.livesLeft;
  let treasuresFound = state.treasuresFound;
  let comboStreak = state.comboStreak;
  let inventoryMask = state.inventoryMask;
  let statusMessage = `Moved to (${targetRow}, ${targetCol}).`;
  let statusTone: GameState["statusTone"] = "info";
  let sfx: SoundKind = "step";
  let lastCall = "PLAY_LEVEL1 → MOVE_GUARD";
  let asmTrace = [
    "CALL PUSH_UNDO        ; save (row,col)",
    "DEC MOVES_LEFT",
    "CALL MOVE_GUARD       ; patrol G",
  ];
  let phase: ScreenPhase = "LEVEL1";

  if (tile === "*") {
    treasuresFound += 1;
    comboStreak += 1;
    const res = addScoreWithCombo(score, 25, comboStreak);
    score = res.newScore;
    sfx = "coin";
    statusMessage = `Gold Coin found! +${res.applied} pts${res.doubled ? " (COMBO ×2!)" : ""}`;
    statusTone = "good";
    lastCall = "ADD_SCORE_STACK (+25)";
    asmTrace = [
      "PUSH 25               ; stack param",
      "CALL ADD_SCORE_STACK  ; [BP+4]",
      res.doubled ? "SHL AX, 1             ; x2 combo!" : "ADD SCORE, AX",
      "ADD SP, 2             ; caller cleanup",
      "OUT 199, AX           ; update LED",
    ];
  } else if (tile === "X") {
    livesLeft -= 1;
    comboStreak = 0;
    sfx = "trap";
    statusMessage = "TRAP HIT! Lost 1 life & combo streak reset.";
    statusTone = "danger";
    lastCall = "L1_TRAP";
    asmTrace = [
      "CMP DL, 'X'           ; trap triggered",
      "DEC LIVES_LEFT",
      "MOV COMBO_STREAK, 0",
    ];
  } else if (tile === "G") {
    livesLeft -= 1;
    comboStreak = 0;
    sfx = "trap";
    statusMessage = "GUARD CAUGHT YOU! Lost 1 life & combo streak reset.";
    statusTone = "danger";
    lastCall = "L1_HIT_GUARD";
    asmTrace = [
      "CMP DL, 'G'           ; guard collision",
      "DEC LIVES_LEFT",
      "MOV COMBO_STREAK, 0",
    ];
  } else if (tile === "M") {
    if (state.mimicIsTrap === 0) {
      treasuresFound += 1;
      comboStreak += 1;
      const res = addScoreWithCombo(score, 75, comboStreak);
      score = res.newScore;
      sfx = "coin";
      statusMessage = `MYSTERY JACKPOT! Safe gold +${res.applied} pts${res.doubled ? " (COMBO ×2!)" : ""}!`;
      statusTone = "good";
      lastCall = "L1_MYSTERY → ADD_SCORE_STACK";
      asmTrace = [
        "CMP MIMIC_IS_TRAP, 0  ; ZF=1 safe gold",
        "PUSH 75 / CALL ADD_SCORE_STACK",
        "OUT 199, AX",
      ];
    } else {
      livesLeft -= 1;
      comboStreak = 0;
      sfx = "trap";
      statusMessage = "MIMIC AMBUSH! Chest M was a trap (-1 life)!";
      statusTone = "danger";
      lastCall = "L1_MIMIC_TRAP";
      asmTrace = [
        "CMP MIMIC_IS_TRAP, 0  ; ZF=0 MIMIC!",
        "DEC LIVES_LEFT",
        "MOV COMBO_STREAK, 0",
      ];
    }
  } else if (tile === "T") {
    inventoryMask |= 0b00000001;
    treasuresFound += 1;
    comboStreak += 1;
    const baseBonus = 100 + movesLeft * 5 + (state.mode === "TORCH" ? 50 : 0);
    const res = addScoreWithCombo(score, baseBonus, comboStreak);
    score = res.newScore;
    highScore = Math.max(highScore, score);
    sfx = "levelWin";
    phase = "LEVEL1_CLEAR";
    statusMessage = `LEVEL 1 CLEARED! Vault Key obtained (+${res.applied} pts)!`;
    statusTone = "good";
    lastCall = "L1_WIN → ADD_SCORE_STACK";
    asmTrace = [
      "OR INVENTORY_MASK, 00000001b ; L1 Key",
      "SHL AL, 1 / SHL AL, 1 / ADD  ; moves*5",
      `PUSH ${baseBonus} / CALL ADD_SCORE_STACK`,
      "OUT 199, AX                  ; LED update",
    ];

    return {
      sfx,
      next: {
        ...state,
        phase,
        map,
        flashLit: false,
        playerRow: targetRow,
        playerCol: targetCol,
        movesLeft,
        livesLeft,
        treasuresFound,
        comboStreak,
        score,
        highScore,
        inventoryMask,
        undoStack,
        statusMessage,
        statusTone,
        cpu: {
          ...state.cpu,
          lastCall,
          execUs: 16,
          ax: score,
          bx: (targetRow << 8) | targetCol,
          si: targetIdx,
          offset: targetIdx,
          tileByte: "T".charCodeAt(0),
          zf: false,
          cf: false,
          asmTrace,
        },
      },
    };
  }

  // Advance guard unless player walked straight into guard
  let finalMap = map;
  let guardRow = state.guardRow;
  let guardCol = state.guardCol;
  let guardDir = state.guardDir;
  if (tile !== "G" && livesLeft > 0) {
    const g = advanceGuard({
      ...state,
      map,
      playerRow: targetRow,
      playerCol: targetCol,
    });
    finalMap = g.map;
    guardRow = g.guardRow;
    guardCol = g.guardCol;
    guardDir = g.guardDir;
    if (g.caughtPlayer) {
      livesLeft -= 1;
      comboStreak = 0;
      sfx = "trap";
      statusMessage = "GUARD PATROL CAUGHT YOU! (-1 life, streak reset)";
      statusTone = "danger";
      lastCall = "MOVE_GUARD (COLLISION)";
    }
  }

  if (livesLeft <= 0 || movesLeft <= 0) {
    phase = "GAMEOVER";
    highScore = Math.max(highScore, score);
    sfx = "gameover";
    statusMessage =
      livesLeft <= 0
        ? "GAME OVER — You lost all lives in the Vault Maze!"
        : "GAME OVER — Out of moves before reaching Chest T!";
    statusTone = "danger";
  }

  // Trigger 1-box shift of Chest, Trap & items on the very next step after Torch use
  let shiftedCount = 0;
  let pendingTorchShift = state.pendingTorchShift;
  if (pendingTorchShift && phase === "LEVEL1") {
    const shifted = shiftEntitiesOneStep(
      finalMap,
      targetRow,
      targetCol,
      state.guardLaneIndices
    );
    finalMap = shifted.map;
    shiftedCount = shifted.movedCount;
    pendingTorchShift = false;
    if (shiftedCount > 0) {
      statusMessage = `${statusMessage} ⚡ Torch shift moved ${shiftedCount} vault items 1 box!`;
      lastCall = `${lastCall} → SHIFT_VAULT_1STEP`;
      asmTrace = [
        ...asmTrace,
        `CALL SHIFT_VAULT_1STEP ; ${shiftedCount} shifted 1 box`,
      ];
    }
  }

  return {
    sfx,
    next: {
      ...state,
      phase,
      map: finalMap,
      flashLit: false,
      playerRow: targetRow,
      playerCol: targetCol,
      guardRow,
      guardCol,
      guardDir,
      movesLeft,
      livesLeft,
      treasuresFound,
      comboStreak,
      score,
      highScore,
      inventoryMask,
      undoStack,
      pendingTorchShift,
      lastShiftCount: shiftedCount,
      statusMessage,
      statusTone,
      cpu: {
        ...state.cpu,
        lastCall,
        execUs: 12,
        ax: score,
        bx: (targetRow << 8) | targetCol,
        cx: movesLeft,
        dx: tile.charCodeAt(0),
        si: targetIdx,
        offset: targetIdx,
        tileByte: tile.charCodeAt(0),
        zf: livesLeft === 0 || movesLeft === 0,
        cf: comboStreak >= 2,
        asmTrace,
      },
    },
  };
}

export function enterLevel2(state: GameState): GameState {
  const l2Questions = pickLevel2Questions(state.mode);
  const q1 = l2Questions[0];
  return {
    ...state,
    phase: "LEVEL2",
    level: 2,
    livesLeft: 3,
    l2Stage: 1,
    l2Questions,
    statusMessage: `LEVEL 2 (${state.mode}) — Solve ${q1.gateType} Gate [${q1.id}]!`,
    statusTone: "info",
    cpu: {
      ...state.cpu,
      lastCall: `PLAY_LEVEL2 (${q1.id})`,
      execUs: 9,
      ax: 0,
      bx: Number(q1.answer),
      cx: 3,
      zf: false,
      asmTrace: q1.asmTrace,
    },
  };
}

export function submitLevel2Digit(
  state: GameState,
  digit: string
): { next: GameState; sfx: SoundKind } {
  if (state.phase !== "LEVEL2") return { next: state, sfx: "step" };
  const currentQ = state.l2Questions[state.l2Stage - 1];
  const nextQ = state.l2Questions[1];
  const expected = currentQ.answer;

  if (digit === expected) {
    const comboStreak = state.comboStreak + 1;
    if (state.l2Stage === 1) {
      const res = addScoreWithCombo(state.score, 50, comboStreak);
      return {
        sfx: "correct",
        next: {
          ...state,
          l2Stage: 2,
          comboStreak,
          score: res.newScore,
          highScore: Math.max(state.highScore, res.newScore),
          statusMessage: `Gate 1 UNLOCKED! +${res.applied} pts. Now solve ${nextQ.gateType} Gate [${nextQ.id}]!`,
          statusTone: "good",
          cpu: {
            ...state.cpu,
            lastCall: `ASK_BIT_PUZZLE (${currentQ.id} OK)`,
            execUs: 10,
            ax: res.newScore,
            bx: Number(nextQ.answer),
            zf: true,
            asmTrace: nextQ.asmTrace,
          },
        },
      };
    }

    const res = addScoreWithCombo(state.score, 100, comboStreak);
    const inventoryMask = state.inventoryMask | 0b00000010;
    return {
      sfx: "levelWin",
      next: {
        ...state,
        phase: "LEVEL2_CLEAR",
        comboStreak,
        score: res.newScore,
        highScore: Math.max(state.highScore, res.newScore),
        inventoryMask,
        treasuresFound: state.treasuresFound + 1,
        statusMessage: `LEVEL 2 CLEARED! Cipher Gem obtained (+${res.applied} pts)!`,
        statusTone: "good",
        cpu: {
          ...state.cpu,
          lastCall: `L2_P2_OK (${currentQ.id}) → ADD_SCORE_STACK`,
          execUs: 12,
          ax: res.newScore,
          bx: inventoryMask,
          zf: true,
          asmTrace: [
            `CMP AL, BL            ; '${expected}' == '${expected}' ZF=1`,
            "OR INVENTORY_MASK, 00000010b ; L2 Gem",
            "OUT 199, AX           ; update LED",
          ],
        },
      },
    };
  }

  // Wrong answer
  const livesLeft = state.livesLeft - 1;
  const lost = livesLeft <= 0;
  return {
    sfx: lost ? "gameover" : "wrong",
    next: {
      ...state,
      livesLeft,
      comboStreak: 0,
      phase: lost ? "GAMEOVER" : "LEVEL2",
      highScore: Math.max(state.highScore, state.score),
      statusMessage: lost
        ? "GAME OVER — Cipher Lock jammed (0 attempts left)!"
        : `Wrong digit '${digit}'! Streak reset. Attempts left: ${livesLeft}`,
      statusTone: "danger",
      cpu: {
        ...state.cpu,
        lastCall: "CONSUME_ATTEMPT",
        execUs: 8,
        ax: livesLeft,
        zf: lost,
        asmTrace: [
          "CMP AL, BL            ; ZF=0 mismatch",
          "MOV COMBO_STREAK, 0",
          `DEC LIVES_LEFT        ; tries=${livesLeft}`,
        ],
      },
    },
  };
}

export function enterLevel3(state: GameState): GameState {
  const l3StageA = generateLevel3StageA(state.mode);
  const l3StageB = generateLevel3StageB(l3StageA.targetValue, state.mode);
  return {
    ...state,
    phase: "LEVEL3_A",
    level: 3,
    livesLeft: 3,
    l3StageA,
    l3StageB,
    lastSearchIdx: 0xff,
    vaultInput: "",
    statusMessage: `LEVEL 3 (Stage A) — ${l3StageA.title}!`,
    statusTone: "info",
    cpu: {
      ...state.cpu,
      lastCall: `L3_STAGE_A (${l3StageA.objective})`,
      execUs: 11,
      ax: l3StageA.targetValue,
      cx: 6,
      si: 0,
      zf: false,
      asmTrace: l3StageA.asmTrace,
    },
  };
}

export function submitLevel3Chest(
  state: GameState,
  indexDigit: string
): { next: GameState; sfx: SoundKind } {
  if (state.phase !== "LEVEL3_A") return { next: state, sfx: "step" };

  const idx = Number(indexDigit);
  const validIdx =
    Number.isInteger(idx) && idx >= 0 && idx < state.l3StageA.chests.length;
  const bh = validIdx ? idx : 0xff;

  if (bh !== 0xff && bh === state.l3StageA.targetIndex) {
    const comboStreak = state.comboStreak + 1;
    const res = addScoreWithCombo(state.score, 100, comboStreak);
    const inventoryMask = state.inventoryMask | 0b00000100;
    return {
      sfx: "levelWin",
      next: {
        ...state,
        phase: "LEVEL3_B",
        comboStreak,
        score: res.newScore,
        highScore: Math.max(state.highScore, res.newScore),
        inventoryMask,
        treasuresFound: state.treasuresFound + 1,
        lastSearchIdx: bh,
        vaultInput: "",
        statusMessage: `Master Key found at Chest #${bh + 1} (val=${state.l3StageA.targetValue})! +${res.applied} pts. Trace the 3-digit Vault!`,
        statusTone: "good",
        cpu: {
          ...state.cpu,
          lastCall: "LINEAR_SEARCH_BYTE (MATCH)",
          execUs: 12,
          ax: res.newScore,
          bx: bh << 8,
          si: bh,
          zf: true,
          asmTrace: [
            `CALL LINEAR_SEARCH_BYTE ; BH=0${bh}h`,
            `MOV STAGE_A_VAL, ${state.l3StageA.targetValue}     ; chained to D1`,
            "OR INVENTORY_MASK, 00000100b ; L3 Key",
          ],
        },
      },
    };
  }

  const livesLeft = state.livesLeft - 1;
  const lost = livesLeft <= 0;
  const notFound = bh === 0xff;
  const chosenChest = validIdx ? state.l3StageA.chests[bh] : null;
  return {
    sfx: lost ? "gameover" : "wrong",
    next: {
      ...state,
      livesLeft,
      comboStreak: 0,
      lastSearchIdx: bh,
      phase: lost ? "GAMEOVER" : "LEVEL3_A",
      highScore: Math.max(state.highScore, state.score),
      statusMessage: lost
        ? "GAME OVER — The Guardian sealed the Vault!"
        : notFound
        ? `Invalid chest index '${indexDigit}' (Sentinel BH=FFh)! Use 0–5. Attempts left: ${livesLeft}`
        : `Chest #${bh + 1} (${chosenChest?.display}) is a DECOY! Attempts left: ${livesLeft}`,
      statusTone: "danger",
      cpu: {
        ...state.cpu,
        lastCall: "LINEAR_SEARCH_BYTE (MISS)",
        execUs: 10,
        ax: livesLeft,
        bx: bh << 8,
        zf: notFound,
        asmTrace: [
          `CALL LINEAR_SEARCH_BYTE ; BH=${toHex8(bh)}`,
          notFound ? "CMP BH, 0FFh ; sentinel miss" : "CMP AL, TARGET_VAL ; decoy",
          `DEC LIVES_LEFT          ; tries=${livesLeft}`,
        ],
      },
    },
  };
}

export function submitLevel3VaultDigit(
  state: GameState,
  digit: string
): { next: GameState; sfx: SoundKind } {
  if (state.phase !== "LEVEL3_B") return { next: state, sfx: "step" };
  const nextInput = (state.vaultInput + digit).slice(0, 3);

  if (nextInput.length < 3) {
    return {
      sfx: "step",
      next: {
        ...state,
        vaultInput: nextInput,
        statusMessage: `Entered digit ${nextInput.length}/3 into USER_CODE[${nextInput.length - 1}]...`,
        statusTone: "info",
        cpu: {
          ...state.cpu,
          lastCall: "L3_READ (USER_CODE)",
          execUs: 6,
          ax: digit.charCodeAt(0),
          cx: 3 - nextInput.length,
          asmTrace: [
            `MOV [DI], '${digit}'          ; store digit`,
            "INC DI / LOOP L3_READ",
          ],
        },
      },
    };
  }

  // Compare 3 bytes against dynamic Level 3 Stage B secret code
  const matched = nextInput === state.l3StageB.secretCode;
  if (matched) {
    const comboStreak = state.comboStreak + 1;
    const res = addScoreWithCombo(state.score, 200, comboStreak);
    const highScore = Math.max(state.highScore, res.newScore);
    return {
      sfx: "victory",
      next: {
        ...state,
        phase: "VICTORY",
        vaultInput: nextInput,
        comboStreak,
        score: res.newScore,
        highScore,
        treasuresFound: state.treasuresFound + 1,
        statusMessage: `GRAND TREASURE UNLOCKED! +${res.applied} pts — ${getHunterRank(res.newScore).title}!`,
        statusTone: "good",
        cpu: {
          ...state.cpu,
          lastCall: "SHOW_END_SCREEN → PRINT_RANK",
          execUs: 15,
          ax: res.newScore,
          bx: state.inventoryMask,
          cx: 0,
          zf: true,
          asmTrace: [
            "LOOP L3_CMP           ; 3/3 match ZF=1",
            "PUSH 200 / CALL ADD_SCORE_STACK",
            "AND AL, 00000111b     ; all 3 relics!",
            "CALL PRINT_RANK       ; S/A/B/C rank",
          ],
        },
      },
    };
  }

  const livesLeft = state.livesLeft - 1;
  const lost = livesLeft <= 0;
  return {
    sfx: lost ? "gameover" : "wrong",
    next: {
      ...state,
      vaultInput: "",
      livesLeft,
      comboStreak: 0,
      phase: lost ? "GAMEOVER" : "LEVEL3_B",
      highScore: Math.max(state.highScore, state.score),
      statusMessage: lost
        ? "GAME OVER — Vault lockdown triggered!"
        : `Code '${nextInput}' rejected! Attempts left: ${livesLeft}`,
      statusTone: "danger",
      cpu: {
        ...state.cpu,
        lastCall: "L3_CMP → CONSUME_ATTEMPT",
        execUs: 9,
        ax: livesLeft,
        zf: lost,
        asmTrace: [
          "CMP AL, [DI]          ; ZF=0 mismatch",
          "MOV COMBO_STREAK, 0",
          `DEC LIVES_LEFT        ; tries=${livesLeft}`,
        ],
      },
    },
  };
}
