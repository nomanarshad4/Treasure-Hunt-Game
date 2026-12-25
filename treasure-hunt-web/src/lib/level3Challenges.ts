import type { GameMode } from "./gameEngine";

export type StageAObjective =
  | "SECOND_MAX"
  | "LARGEST_EVEN"
  | "SMALLEST_ODD"
  | "MAX_VALUE";

export interface VaultChestItem {
  index: number;
  value: number;
  display: string;
  base: "HEX" | "BIN" | "DEC";
}

export interface Level3StageAChallenge {
  objective: StageAObjective;
  title: string;
  instruction: string;
  chests: VaultChestItem[];
  targetIndex: number;
  targetValue: number;
  asmTrace: string[];
}

export interface StageBDigitClue {
  slot: "D1" | "D2" | "D3";
  topic: string;
  lines: string[];
  answer: string; // "0".."9"
}

export interface Level3StageBChallenge {
  clues: [StageBDigitClue, StageBDigitClue, StageBDigitClue];
  secretCode: string; // 3 digits e.g. "758"
}

function formatChestValue(val: number, base: "HEX" | "BIN" | "DEC"): string {
  if (base === "HEX") {
    return val.toString(16).toUpperCase().padStart(2, "0") + "h";
  }
  if (base === "BIN") {
    return val.toString(2).padStart(4, "0") + "b";
  }
  return String(val);
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function generateLevel3StageA(mode: GameMode): Level3StageAChallenge {
  // Pick 6 distinct values from 2..15 ensuring at least 2 evens and 2 odds
  const evens = shuffle([2, 4, 6, 8, 10, 12, 14]).slice(0, 3);
  const odds = shuffle([3, 5, 7, 9, 11, 13, 15]).slice(0, 3);
  const values = shuffle([...evens, ...odds]);

  // Mix bases (HEX, BIN, DEC) so player must convert bases (Week 2)
  const bases = shuffle<"HEX" | "BIN" | "DEC">([
    "HEX",
    "BIN",
    "DEC",
    "HEX",
    "BIN",
    "DEC",
  ]);

  const chests: VaultChestItem[] = values.map((v, i) => ({
    index: i,
    value: v,
    display: formatChestValue(v, bases[i]),
    base: bases[i],
  }));

  const objectives: StageAObjective[] =
    mode === "CLASSIC"
      ? ["SECOND_MAX", "LARGEST_EVEN", "SMALLEST_ODD", "MAX_VALUE"]
      : ["SECOND_MAX", "LARGEST_EVEN", "SMALLEST_ODD"];

  const objective = objectives[Math.floor(Math.random() * objectives.length)];

  let targetIndex = 0;
  let targetValue = chests[0].value;
  let title = "";
  let instruction = "";
  let asmTrace: string[] = [];

  if (objective === "SECOND_MAX") {
    const sorted = [...chests].sort((a, b) => b.value - a.value);
    const target = sorted[1];
    targetIndex = target.index;
    targetValue = target.value;
    title = "2ND LARGEST VALUE (LAB 10)";
    instruction =
      "Convert Hex/Bin/Dec & select the chest with the 2ND LARGEST value:";
    asmTrace = [
      "MOV SI, OFFSET VAULT_CHESTS",
      "CALL FIND_MAX2_BYTE   ; track MAX1 & MAX2",
      `CMP AL, ${formatChestValue(targetValue, "HEX")}           ; target=${targetValue}`,
    ];
  } else if (objective === "LARGEST_EVEN") {
    const evenChests = chests.filter((c) => c.value % 2 === 0);
    const target = evenChests.sort((a, b) => b.value - a.value)[0];
    targetIndex = target.index;
    targetValue = target.value;
    title = "LARGEST EVEN VALUE (TEST AL, 1)";
    instruction =
      "Filter even values (LSB = 0) & select the LARGEST EVEN chest:";
    asmTrace = [
      "TEST AL, 00000001b    ; JNZ SKIP (odd)",
      "CMP AL, BL / JBE NEXT ; track max even",
      `MOV TARGET_VAL, ${formatChestValue(targetValue, "HEX")}   ; val=${targetValue}`,
    ];
  } else if (objective === "SMALLEST_ODD") {
    const oddChests = chests.filter((c) => c.value % 2 === 1);
    const target = oddChests.sort((a, b) => a.value - b.value)[0];
    targetIndex = target.index;
    targetValue = target.value;
    title = "SMALLEST ODD VALUE (TEST AL, 1)";
    instruction =
      "Filter odd values (LSB = 1) & select the SMALLEST ODD chest:";
    asmTrace = [
      "TEST AL, 00000001b    ; JZ SKIP (even)",
      "CMP AL, BL / JAE NEXT ; track min odd",
      `MOV TARGET_VAL, ${formatChestValue(targetValue, "HEX")}   ; val=${targetValue}`,
    ];
  } else {
    const target = [...chests].sort((a, b) => b.value - a.value)[0];
    targetIndex = target.index;
    targetValue = target.value;
    title = "LARGEST VALUE (FIND_MAX_BYTE)";
    instruction =
      "Convert Hex/Bin/Dec & select the chest with the LARGEST value:";
    asmTrace = [
      "MOV SI, OFFSET VAULT_CHESTS",
      "CALL FIND_MAX_BYTE    ; Lab 10 unsigned max",
      `MOV MAX_VAL, ${formatChestValue(targetValue, "HEX")}      ; val=${targetValue}`,
    ];
  }

  return {
    objective,
    title,
    instruction,
    chests,
    targetIndex,
    targetValue,
    asmTrace,
  };
}

export function generateLevel3StageB(
  stageATargetValue: number,
  mode: GameMode
): Level3StageBChallenge {
  // D1: Chained directly to Stage A's targetValue (guaranteed 0..9)
  const d1Variants: Array<() => StageBDigitClue> = [
    () => {
      const mask = 0b0111;
      const xorVal = mode === "TORCH" ? 0b0011 : 0b0010;
      const ans = (stageATargetValue & mask) ^ xorVal;
      return {
        slot: "D1",
        topic: "CHAINED BITWISE (STAGE A)",
        lines: [
          `MOV AL, ${stageATargetValue}  ; Stage A chest val`,
          `AND AL, 0111b`,
          `XOR AL, ${xorVal.toString(2).padStart(4, "0")}b`,
        ],
        answer: String(ans),
      };
    },
    () => {
      const shifted = stageATargetValue >> 1; // 1..7
      const addVal = mode === "SPEEDRUN" ? 2 : 1; // 2..9
      const ans = shifted + addVal;
      return {
        slot: "D1",
        topic: "CHAINED SHR + ADD (STAGE A)",
        lines: [
          `MOV AL, ${stageATargetValue}  ; Stage A chest val`,
          "SHR AL, 1",
          `ADD AL, ${addVal}`,
        ],
        answer: String(ans),
      };
    },
  ];
  const d1 = d1Variants[Math.floor(Math.random() * d1Variants.length)]();

  // D2: LIFO Stack / XCHG / SUB (Lab 07 & Week 2), guaranteed 0..9
  const d2Pool: StageBDigitClue[] = [
    {
      slot: "D2",
      topic: "LIFO STACK (LAB 07)",
      lines: ["PUSH 9", "PUSH 4", "POP AX / POP BX", "SUB BX, AX  ; BL=?"],
      answer: "5",
    },
    {
      slot: "D2",
      topic: "LIFO STACK (LAB 07)",
      lines: ["PUSH 8", "PUSH 2", "POP AX / POP BX", "SUB BX, AX  ; BL=?"],
      answer: "6",
    },
    {
      slot: "D2",
      topic: "LIFO STACK (LAB 07)",
      lines: ["PUSH 3", "PUSH 7", "POP AX / POP BX", "SUB AX, BX  ; AL=?"],
      answer: "4",
    },
    {
      slot: "D2",
      topic: "XCHG + SUB (WEEK 2)",
      lines: ["MOV AX, 9", "MOV BX, 2", "XCHG AX, BX", "SUB BX, AX  ; BL=?"],
      answer: "7",
    },
    {
      slot: "D2",
      topic: "XCHG + SUB (WEEK 2)",
      lines: ["MOV AX, 8", "MOV BX, 5", "XCHG AX, BX", "SUB BX, AX  ; BL=?"],
      answer: "3",
    },
    {
      slot: "D2",
      topic: "3-ITEM STACK (LAB 07)",
      lines: ["PUSH 7 / PUSH 5 / PUSH 1", "POP CX / POP AX / POP BX", "SUB BX, AX  ; BL=?"],
      answer: "2",
    },
  ];
  const d2 = d2Pool[Math.floor(Math.random() * d2Pool.length)];

  // D3: LOOP / SHL / SHR (Labs 05-06 & Shifts), guaranteed 0..9
  const d3Pool: StageBDigitClue[] = [
    {
      slot: "D3",
      topic: "LOOP COUNTER (LAB 06)",
      lines: ["MOV CX, 3", "MOV AL, 1", "L1: ADD AL, 2", "LOOP L1     ; AL=?"],
      answer: "7",
    },
    {
      slot: "D3",
      topic: "LOOP COUNTER (LAB 06)",
      lines: ["MOV CX, 4", "MOV AL, 0", "L1: ADD AL, 2", "LOOP L1     ; AL=?"],
      answer: "8",
    },
    {
      slot: "D3",
      topic: "LOOP SUB (LAB 06)",
      lines: ["MOV CX, 3", "MOV AL, 9", "L1: SUB AL, 2", "LOOP L1     ; AL=?"],
      answer: "3",
    },
    {
      slot: "D3",
      topic: "SHIFT LEFT (SHL)",
      lines: ["MOV AL, 3", "SHL AL, 1", "ADD AL, 2   ; AL=?"],
      answer: "8",
    },
    {
      slot: "D3",
      topic: "SHIFT RIGHT (SHR)",
      lines: ["MOV AL, 14", "SHR AL, 1", "ADD AL, 2   ; AL=?"],
      answer: "9",
    },
    {
      slot: "D3",
      topic: "SHIFT + SUB (SHL)",
      lines: ["MOV AL, 2", "SHL AL, 2", "SUB AL, 3   ; AL=?"],
      answer: "5",
    },
  ];
  const d3 = d3Pool[Math.floor(Math.random() * d3Pool.length)];

  return {
    clues: [d1, d2, d3],
    secretCode: `${d1.answer}${d2.answer}${d3.answer}`,
  };
}
