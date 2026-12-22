// 1:1 Mirror of treasure_hunt.asm (CS226L 8086 Assembly Engine)
import type { SoundKind } from "./sfx";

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
  map: string[]; // 35 bytes (5 rows x 7 cols)
  playerRow: number;
  playerCol: number;
  guardRow: number;
  guardCol: number;
  guardDir: 0 | 1;
  movesLeft: number;
  livesLeft: number;
  level: 1 | 2 | 3;
  treasuresFound: number;
  comboStreak: number;
  score: number;
  highScore: number;
  inventoryMask: number; // bit0=L1 Key, bit1=L2 Gem, bit2=L3 Master Key
  torchMode: 0 | 1;
  mimicIsTrap: 0 | 1;
  mimicScanned: boolean;
  undoStack: Array<{ row: number; col: number }>;
  // Level 2 state
  l2Stage: 1 | 2;
  // Level 3 state
  vaultChests: string[]; // 6 rotated chest digits
  maxChestDigit: string;
  lastSearchIdx: number; // 0..5 or 0xFF
  vaultInput: string;
  statusMessage: string;
  statusTone: "info" | "good" | "warn" | "danger";
  cpu: CpuState;
}

export const MAP_ROWS = 5;
export const MAP_COLS = 7;

export const MAP_TEMPLATE: string[] = [
  "#", "#", "#", "#", "#", "#", "#",
  "#", "P", "@", "*", ".", ".", "G", // Note: Wait -> match treasure_hunt.asm exact 5x7!
];

// Exact 5x7 MAP_TEMPLATE from treasure_hunt.asm:
// Row 0: #######
// Row 1: #P@*.G#
// Row 2: #.#X#.#
// Row 3: #*M@.T#
// Row 4: #######
export const EXACT_MAP_TEMPLATE: string[] = (
  "#######" +
  "#P@*.G#" +
  "#.#X#.#" +
  "#*M@.T#" +
  "#######"
).split("");

export const CHEST_TEMPLATE = ["3", "7", "2", "9", "5", "1"];
export const SECRET_CODE = ["4", "2", "7"];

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
    return { title: "MASTER HUNTER", grade: "S", color: "text-amber-300" };
  }
  if (score >= 450) {
    return { title: "GOLD EXPLORER", grade: "A", color: "text-yellow-300" };
  }
  if (score >= 200) {
    return { title: "SILVER SCOUT", grade: "B", color: "text-cyan-300" };
  }
  return { title: "BRONZE ROOKIE", grade: "C", color: "text-orange-300" };
}

export function getManhattanRadar(row: number, col: number): {
  dist: number;
  label: "HOT!" | "WARM" | "COLD";
  detail: string;
} {
  const dist = Math.abs(row - 3) + Math.abs(col - 5);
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
  highScore = 0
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

  const map = [...EXACT_MAP_TEMPLATE];
  const torchMode: 0 | 1 = mode === "TORCH" ? 1 : 0;
  const movesLeft = mode === "SPEEDRUN" ? 12 : 15;
  const comboStreak = mode === "SPEEDRUN" ? 2 : 0;

  return {
    phase: "LEVEL1",
    mode,
    playerName: playerName.trim() || "PLAYER",
    map,
    playerRow: 1,
    playerCol: 1,
    guardRow: 1,
    guardCol: 5,
    guardDir: 0,
    movesLeft,
    livesLeft: 3,
    level: 1,
    treasuresFound: 0,
    comboStreak,
    score: 0,
    highScore,
    inventoryMask: 0,
    torchMode,
    mimicIsTrap,
    mimicScanned: false,
    undoStack: [],
    l2Stage: 1,
    vaultChests,
    maxChestDigit,
    lastSearchIdx: 0xff,
    vaultInput: "",
    statusMessage:
      mode === "TORCH"
        ? "TORCH MODE ACTIVE! Reach Chest T with Fog-of-War ON for +50 bonus."
        : mode === "SPEEDRUN"
        ? "SPEEDRUN MODE! 12 moves & Combo ×2 (SHL AX, 1) pre-charged!"
        : "LEVEL 1 STARTED — Navigate to Chest T. Watch the Guard & Portals!",
    statusTone: "info",
    cpu: {
      lastCall: "INIT_GAME → INIT_RANDOM",
      execUs: 14,
      ax: 0,
      bx: (1 << 8) | 1,
      cx: 35,
      dx: clockTick,
      si: 8,
      sp: 0x0100,
      zf: mimicIsTrap === 0,
      cf: false,
      sf: false,
      of: false,
      offset: 8,
      tileByte: "P".charCodeAt(0),
      asmTrace: [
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
  if (map[oldIdx] === "G") map[oldIdx] = ".";

  const nextRow = state.guardDir === 0 ? state.guardRow + 1 : state.guardRow - 1;
  const nextDir: 0 | 1 = (state.guardDir ^ 1) as 0 | 1;
  const newIdx = nextRow * MAP_COLS + state.guardCol;

  if (map[newIdx] === "P") {
    return {
      map,
      guardRow: nextRow,
      guardCol: state.guardCol,
      guardDir: nextDir,
      caughtPlayer: true,
    };
  }
  map[newIdx] = "G";
  return {
    map,
    guardRow: nextRow,
    guardCol: state.guardCol,
    guardDir: nextDir,
    caughtPlayer: false,
  };
}

export function toggleTorch(state: GameState): GameState {
  if (state.phase !== "LEVEL1") return state;
  const nextTorch: 0 | 1 = (state.torchMode ^ 1) as 0 | 1;
  return {
    ...state,
    torchMode: nextTorch,
    statusMessage: nextTorch
      ? "TORCH FOG ON! Distant tiles hidden as '?' (+50 clear bonus)."
      : "TORCH FOG OFF — Full vault visibility restored.",
    statusTone: "info",
    cpu: {
      ...state.cpu,
      lastCall: "L1_TOGGLE_TORCH",
      execUs: 6,
      ax: nextTorch,
      zf: nextTorch === 0,
      asmTrace: [
        "XOR TORCH_MODE, 1     ; bitwise toggle",
        "CALL PLAY_BEEP        ; ASCII 07h BEL",
      ],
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
  map[curIdx] = ".";
  const prevIdx = prev.row * MAP_COLS + prev.col;
  map[prevIdx] = "P";

  return {
    didUndo: true,
    next: {
      ...state,
      map,
      playerRow: prev.row,
      playerCol: prev.col,
      undoStack: stack,
      statusMessage: `LIFO Undo! Stepped back to (${prev.row}, ${prev.col}).`,
      statusTone: "info",
      cpu: {
        ...state.cpu,
        lastCall: "DO_UNDO",
        execUs: 11,
        ax: (prev.row << 8) | prev.col,
        bx: stack.length * 2,
        si: prevIdx,
        offset: prevIdx,
        tileByte: "P".charCodeAt(0),
        zf: false,
        asmTrace: [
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

  // Portal Warp ('@') without overwriting '@'
  if (tile === "@") {
    const warpRow = targetRow === 1 ? 3 : 1;
    const warpCol = targetRow === 1 ? 4 : 1;
    const warpIdx = warpRow * MAP_COLS + warpCol;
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

    return {
      sfx: guard.caughtPlayer ? "trap" : "portal",
      next: {
        ...baseState,
        map: guard.map,
        guardRow: guard.guardRow,
        guardCol: guard.guardCol,
        guardDir: guard.guardDir,
        livesLeft: livesAfter,
        comboStreak: streakAfter,
        phase: lost ? "GAMEOVER" : "LEVEL1",
        highScore: Math.max(state.highScore, state.score),
        statusMessage: guard.caughtPlayer
          ? "PORTAL WARP — but the Guard ambushed you (-1 life)!"
          : `PORTAL WARP! Teleported (${targetRow},${targetCol}) → (${warpRow},${warpCol})!`,
        statusTone: guard.caughtPlayer ? "danger" : "good",
        cpu: {
          ...state.cpu,
          lastCall: "L1_PORTAL_WARP → MOVE_GUARD",
          execUs: 13,
          bx: (warpRow << 8) | warpCol,
          si: warpIdx,
          offset: warpIdx,
          tileByte: "@".charCodeAt(0),
          zf: false,
          asmTrace: [
            "CMP DL, '@'           ; portal detected",
            `MOV PLAYER_ROW, ${warpRow}     ; warp coords`,
            "CALL MOVE_GUARD       ; XOR GUARD_DIR, 1",
          ],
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
    const baseBonus = 100 + movesLeft * 5 + (state.torchMode === 1 ? 50 : 0);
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

  return {
    sfx,
    next: {
      ...state,
      phase,
      map: finalMap,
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
  return {
    ...state,
    phase: "LEVEL2",
    level: 2,
    livesLeft: 3,
    l2Stage: 1,
    statusMessage: "LEVEL 2 — Solve the AND Bitmask Lock (1010b AND 1100b)!",
    statusTone: "info",
    cpu: {
      ...state.cpu,
      lastCall: "PLAY_LEVEL2 (PUZZLE 1)",
      execUs: 9,
      ax: 0,
      bx: 0b00001010 & 0b00001100,
      cx: 3,
      zf: false,
      asmTrace: [
        "MOV BL, 00001010b     ; Key A = 10",
        "AND BL, 00001100b     ; Mask B = 12",
        "ADD BL, '0'           ; ASCII result",
      ],
    },
  };
}

export function submitLevel2Digit(
  state: GameState,
  digit: string
): { next: GameState; sfx: SoundKind } {
  if (state.phase !== "LEVEL2") return { next: state, sfx: "step" };
  const expected =
    state.l2Stage === 1
      ? String(0b1010 & 0b1100) // "8"
      : String(0b0111 ^ 0b0010); // "5"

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
          statusMessage: `Puzzle 1 UNLOCKED! +${res.applied} pts. Now solve the XOR Cipher!`,
          statusTone: "good",
          cpu: {
            ...state.cpu,
            lastCall: "ASK_BIT_PUZZLE (AND OK)",
            execUs: 10,
            ax: res.newScore,
            bx: 0b0111 ^ 0b0010,
            zf: true,
            asmTrace: [
              "CMP AL, BL            ; '8' == '8' ZF=1",
              "PUSH 50 / CALL ADD_SCORE_STACK",
              "XOR BL, 00000010b     ; next puzzle",
            ],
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
          lastCall: "L2_P2_OK → ADD_SCORE_STACK",
          execUs: 12,
          ax: res.newScore,
          bx: inventoryMask,
          zf: true,
          asmTrace: [
            "CMP AL, BL            ; '5' == '5' ZF=1",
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
  return {
    ...state,
    phase: "LEVEL3_A",
    level: 3,
    livesLeft: 3,
    lastSearchIdx: 0xff,
    vaultInput: "",
    statusMessage:
      "LEVEL 3 (Stage A) — Select the chest holding the LARGEST digit! (Clock-rotated array)",
    statusTone: "info",
    cpu: {
      ...state.cpu,
      lastCall: "FIND_MAX_BYTE",
      execUs: 11,
      ax: state.maxChestDigit.charCodeAt(0),
      cx: 6,
      si: 0,
      zf: false,
      asmTrace: [
        "MOV SI, OFFSET VAULT_CHESTS",
        "CALL FIND_MAX_BYTE    ; Lab 10 max",
        `MOV MAX_CHEST_DIGIT, '${state.maxChestDigit}'`,
      ],
    },
  };
}

export function submitLevel3Chest(
  state: GameState,
  digit: string
): { next: GameState; sfx: SoundKind } {
  if (state.phase !== "LEVEL3_A") return { next: state, sfx: "step" };

  // Linear search mirroring LINEAR_SEARCH_BYTE with BH = 0xFF sentinel
  let bh = 0xff;
  for (let i = 0; i < state.vaultChests.length; i++) {
    if (state.vaultChests[i] === digit && bh === 0xff) {
      bh = i;
    }
  }

  if (bh !== 0xff && digit === state.maxChestDigit) {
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
        statusMessage: `Master Key found at Chest #${bh + 1} (BH=0${bh}h)! +${res.applied} pts. Crack the 3-digit Vault!`,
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
            "OR INVENTORY_MASK, 00000100b ; L3 Key",
            "OUT 199, AX             ; LED update",
          ],
        },
      },
    };
  }

  const livesLeft = state.livesLeft - 1;
  const lost = livesLeft <= 0;
  const notFound = bh === 0xff;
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
        ? `Digit '${digit}' not in any chest (Sentinel BH=FFh)! Attempts left: ${livesLeft}`
        : `Chest #${bh + 1} ('${digit}') is a DECOY! Attempts left: ${livesLeft}`,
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
          notFound ? "CMP BH, 0FFh ; sentinel miss" : "CMP AL, MAX_CHEST_DIGIT ; decoy",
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

  // Compare 3 bytes against SECRET_CODE ('4','2','7')
  const matched = nextInput === SECRET_CODE.join("");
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
