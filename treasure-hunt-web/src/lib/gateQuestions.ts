import type { GameMode } from "./gameEngine";

export interface GateQuestion {
  id: string;
  mode: GameMode;
  gateType: string;
  badge: string;
  operandALabel: string;
  operandAValue: string;
  operandBLabel?: string;
  operandBValue?: string;
  prompt: string;
  answer: string; // "0".."9"
  asmTrace: string[];
}

const fmt4 = (n: number) => n.toString(2).padStart(4, "0") + "b";
const fmt3 = (n: number) => n.toString(2).padStart(3, "0") + "b";

function makeBinaryGate(
  id: string,
  mode: GameMode,
  op: "AND" | "OR" | "XOR" | "NAND" | "NOR" | "XNOR",
  a: number,
  b: number,
  bits: 3 | 4 = 4
): GateQuestion {
  const mask = bits === 4 ? 0b1111 : 0b0111;
  const f = bits === 4 ? fmt4 : fmt3;
  let val = 0;
  let asmOp = "";
  if (op === "AND") {
    val = a & b;
    asmOp = `AND BL, ${f(b)}`;
  } else if (op === "OR") {
    val = a | b;
    asmOp = `OR BL, ${f(b)}`;
  } else if (op === "XOR") {
    val = a ^ b;
    asmOp = `XOR BL, ${f(b)}`;
  } else if (op === "NAND") {
    val = ~(a & b) & mask;
    asmOp = `AND BL, ${f(b)} / NOT BL`;
  } else if (op === "NOR") {
    val = ~(a | b) & mask;
    asmOp = `OR BL, ${f(b)} / NOT BL`;
  } else if (op === "XNOR") {
    val = ~(a ^ b) & mask;
    asmOp = `XOR BL, ${f(b)} / NOT BL`;
  }

  return {
    id,
    mode,
    gateType: op,
    badge: `${op} GATE LOCK · ${mode}`,
    operandALabel: "Input A",
    operandAValue: `${f(a)} (${a})`,
    operandBLabel: "Input B",
    operandBValue: `${f(b)} (${b})`,
    prompt:
      op === "NAND" || op === "NOR" || op === "XNOR"
        ? `Compute ${bits}-bit (A ${op} B) in decimal:`
        : `Compute (A ${op} B) in decimal:`,
    answer: String(val),
    asmTrace: [
      `MOV BL, ${f(a)}      ; Input A = ${a}`,
      `${asmOp}  ; ${op} with ${b}`,
      `ADD BL, '0'           ; Result = ${val}`,
    ],
  };
}

function makeShiftGate(
  id: string,
  mode: GameMode,
  op: "SHL" | "SHR" | "ROL4" | "ROR4",
  a: number,
  count: number
): GateQuestion {
  let val = 0;
  let label: string = op;
  let asmLine = "";
  if (op === "SHL") {
    val = (a << count) & 0b1111;
    asmLine = `SHL BL, ${count}          ; 4-bit shift left`;
  } else if (op === "SHR") {
    val = (a & 0b1111) >> count;
    asmLine = `SHR BL, ${count}          ; 4-bit shift right`;
  } else if (op === "ROL4") {
    val = ((a << count) | (a >> (4 - count))) & 0b1111;
    label = "ROL (4-bit)";
    asmLine = `ROL BL, ${count}          ; 4-bit rotate left`;
  } else {
    val = ((a >> count) | (a << (4 - count))) & 0b1111;
    label = "ROR (4-bit)";
    asmLine = `ROR BL, ${count}          ; 4-bit rotate right`;
  }

  return {
    id,
    mode,
    gateType: op,
    badge: `${label} GATE · ${mode}`,
    operandALabel: "Input A",
    operandAValue: `${fmt4(a)} (${a})`,
    operandBLabel: "Shift Count",
    operandBValue: `${count} bit${count > 1 ? "s" : ""}`,
    prompt: `Compute 4-bit (${label} A by ${count}) in decimal:`,
    answer: String(val),
    asmTrace: [
      `MOV BL, ${fmt4(a)}      ; Input A = ${a}`,
      asmLine,
      `ADD BL, '0'           ; Result = ${val}`,
    ],
  };
}

function makeNotGate(
  id: string,
  mode: GameMode,
  a: number,
  bits: 3 | 4
): GateQuestion {
  const mask = bits === 4 ? 0b1111 : 0b0111;
  const f = bits === 4 ? fmt4 : fmt3;
  const val = ~a & mask;
  return {
    id,
    mode,
    gateType: "NOT",
    badge: `NOT INVERTER (${bits}-BIT) · ${mode}`,
    operandALabel: "Input A",
    operandAValue: `${f(a)} (${a})`,
    operandBLabel: "Bit Width",
    operandBValue: `${bits}-bit mask (${f(mask)})`,
    prompt: `Compute ${bits}-bit (NOT A) in decimal:`,
    answer: String(val),
    asmTrace: [
      `MOV BL, ${f(a)}      ; Input A = ${a}`,
      `NOT BL                ; Invert bits`,
      `AND BL, ${f(mask)}    ; Result = ${val}`,
    ],
  };
}

function makeComboGate(
  id: string,
  mode: GameMode,
  op1: "AND" | "OR" | "XOR",
  op2: "AND" | "OR" | "XOR",
  a: number,
  b: number,
  c: number
): GateQuestion {
  const step1 = op1 === "AND" ? a & b : op1 === "OR" ? a | b : a ^ b;
  const val = op2 === "AND" ? step1 & c : op2 === "OR" ? step1 | c : step1 ^ c;
  return {
    id,
    mode,
    gateType: `${op1}-${op2}`,
    badge: `COMBO (${op1} → ${op2}) · ${mode}`,
    operandALabel: "Inputs A, B",
    operandAValue: `${fmt4(a)} ${op1} ${fmt4(b)}`,
    operandBLabel: "Input C",
    operandBValue: `${fmt4(c)} (${c})`,
    prompt: `Compute ((A ${op1} B) ${op2} C) in decimal:`,
    answer: String(val),
    asmTrace: [
      `MOV BL, ${fmt4(a)}      ; A = ${a}`,
      `${op1} BL, ${fmt4(b)}     ; mid = ${step1}`,
      `${op2} BL, ${fmt4(c)}     ; Result = ${val}`,
    ],
  };
}

// ============================================================================
// 1. CLASSIC MODE POOL — 34 Questions (AND / OR / XOR / Basic Shifts)
// ============================================================================
export const CLASSIC_GATE_QUESTIONS: GateQuestion[] = [
  // AND gates (12)
  makeBinaryGate("C01", "CLASSIC", "AND", 0b1010, 0b1100), // 8
  makeBinaryGate("C02", "CLASSIC", "AND", 0b1111, 0b0101), // 5
  makeBinaryGate("C03", "CLASSIC", "AND", 0b1101, 0b1011), // 9
  makeBinaryGate("C04", "CLASSIC", "AND", 0b0111, 0b0110), // 6
  makeBinaryGate("C05", "CLASSIC", "AND", 0b1001, 0b0011), // 1
  makeBinaryGate("C06", "CLASSIC", "AND", 0b1110, 0b0100), // 4
  makeBinaryGate("C07", "CLASSIC", "AND", 0b1011, 0b0111), // 3
  makeBinaryGate("C08", "CLASSIC", "AND", 0b1100, 0b0011), // 0
  makeBinaryGate("C09", "CLASSIC", "AND", 0b1111, 0b0111), // 7
  makeBinaryGate("C10", "CLASSIC", "AND", 0b1010, 0b0110), // 2
  makeBinaryGate("C11", "CLASSIC", "AND", 0b1001, 0b1101), // 9
  makeBinaryGate("C12", "CLASSIC", "AND", 0b1110, 0b1001), // 8

  // OR gates (11)
  makeBinaryGate("C13", "CLASSIC", "OR", 0b0100, 0b0011), // 7
  makeBinaryGate("C14", "CLASSIC", "OR", 0b1000, 0b0001), // 9
  makeBinaryGate("C15", "CLASSIC", "OR", 0b0101, 0b0001), // 5
  makeBinaryGate("C16", "CLASSIC", "OR", 0b0010, 0b0100), // 6
  makeBinaryGate("C17", "CLASSIC", "OR", 0b0001, 0b0010), // 3
  makeBinaryGate("C18", "CLASSIC", "OR", 0b1000, 0b0000), // 8
  makeBinaryGate("C19", "CLASSIC", "OR", 0b0100, 0b0000), // 4
  makeBinaryGate("C20", "CLASSIC", "OR", 0b0010, 0b0000), // 2
  makeBinaryGate("C21", "CLASSIC", "OR", 0b0001, 0b0000), // 1
  makeBinaryGate("C22", "CLASSIC", "OR", 0b0000, 0b0000), // 0
  makeBinaryGate("C23", "CLASSIC", "OR", 0b0110, 0b0011), // 7

  // XOR gates (11)
  makeBinaryGate("C24", "CLASSIC", "XOR", 0b0111, 0b0010), // 5
  makeBinaryGate("C25", "CLASSIC", "XOR", 0b1100, 0b0101), // 9
  makeBinaryGate("C26", "CLASSIC", "XOR", 0b1010, 0b0010), // 8
  makeBinaryGate("C27", "CLASSIC", "XOR", 0b1111, 0b1001), // 6
  makeBinaryGate("C28", "CLASSIC", "XOR", 0b0101, 0b0010), // 7
  makeBinaryGate("C29", "CLASSIC", "XOR", 0b1001, 0b1101), // 4
  makeBinaryGate("C30", "CLASSIC", "XOR", 0b1011, 0b1000), // 3
  makeBinaryGate("C31", "CLASSIC", "XOR", 0b0110, 0b0100), // 2
  makeBinaryGate("C32", "CLASSIC", "XOR", 0b1110, 0b1111), // 1
  makeBinaryGate("C33", "CLASSIC", "XOR", 0b1010, 0b1010), // 0
  makeBinaryGate("C34", "CLASSIC", "XOR", 0b1101, 0b0100), // 9
];

// ============================================================================
// 2. TORCH MODE POOL — 33 Questions (NAND / NOR / XNOR / NOT Inverters)
// ============================================================================
export const TORCH_GATE_QUESTIONS: GateQuestion[] = [
  // NAND gates (9)
  makeBinaryGate("T01", "TORCH", "NAND", 0b1111, 0b0110), // ~6 & 15 = 9
  makeBinaryGate("T02", "TORCH", "NAND", 0b1101, 0b0111), // ~5 & 15 = 10 -> wait! Let's keep <=9!
  // Note: T02 above would be 10! Let's use 3-bit or 4-bit pairs whose result is 0..9:
  makeBinaryGate("T03", "TORCH", "NAND", 0b1110, 0b1011), // ~(10) & 15 = 5
  makeBinaryGate("T04", "TORCH", "NAND", 0b1111, 0b1000), // ~8 & 15 = 7
  makeBinaryGate("T05", "TORCH", "NAND", 0b1100, 0b1110), // ~12 & 15 = 3
  makeBinaryGate("T06", "TORCH", "NAND", 0b1111, 0b1111), // ~15 & 15 = 0
  makeBinaryGate("T07", "TORCH", "NAND", 0b1111, 0b0111), // ~7 & 15 = 8
  makeBinaryGate("T08", "TORCH", "NAND", 0b1001, 0b1101), // ~9 & 15 = 6
  makeBinaryGate("T09", "TORCH", "NAND", 0b1110, 0b1111), // ~14 & 15 = 1

  // NOR gates (8)
  makeBinaryGate("T10", "TORCH", "NOR", 0b1000, 0b0010), // ~(10) & 15 = 5
  makeBinaryGate("T11", "TORCH", "NOR", 0b1000, 0b0100), // ~(12) & 15 = 3
  makeBinaryGate("T12", "TORCH", "NOR", 0b0100, 0b0010), // ~(6) & 15 = 9
  makeBinaryGate("T13", "TORCH", "NOR", 0b1001, 0b0000), // ~(9) & 15 = 6
  makeBinaryGate("T14", "TORCH", "NOR", 0b0101, 0b0010), // ~(7) & 15 = 8
  makeBinaryGate("T15", "TORCH", "NOR", 0b1011, 0b0100), // ~(15) & 15 = 0
  makeBinaryGate("T16", "TORCH", "NOR", 0b1010, 0b0001), // ~(11) & 15 = 4
  makeBinaryGate("T17", "TORCH", "NOR", 0b1100, 0b0001), // ~(13) & 15 = 2

  // XNOR gates (8)
  makeBinaryGate("T18", "TORCH", "XNOR", 0b1111, 0b1001), // ~(6) & 15 = 9
  makeBinaryGate("T19", "TORCH", "XNOR", 0b1010, 0b0010), // ~(8) & 15 = 7
  makeBinaryGate("T20", "TORCH", "XNOR", 0b1100, 0b0101), // ~(9) & 15 = 6
  makeBinaryGate("T21", "TORCH", "XNOR", 0b1110, 0b0100), // ~(10) & 15 = 5
  makeBinaryGate("T22", "TORCH", "XNOR", 0b1001, 0b0010), // ~(11) & 15 = 4
  makeBinaryGate("T23", "TORCH", "XNOR", 0b1000, 0b0100), // ~(12) & 15 = 3
  makeBinaryGate("T24", "TORCH", "XNOR", 0b1011, 0b0110), // ~(13) & 15 = 2
  makeBinaryGate("T25", "TORCH", "XNOR", 0b1111, 0b0000), // ~(15) & 15 = 0

  // NOT gates (8) — 3-bit and 4-bit inverters yielding 0..9
  makeNotGate("T26", "TORCH", 0b0110, 4), // 9
  makeNotGate("T27", "TORCH", 0b0111, 4), // 8
  makeNotGate("T28", "TORCH", 0b1000, 4), // 7
  makeNotGate("T29", "TORCH", 0b1001, 4), // 6
  makeNotGate("T30", "TORCH", 0b1010, 4), // 5
  makeNotGate("T31", "TORCH", 0b1011, 4), // 4
  makeNotGate("T32", "TORCH", 0b1100, 4), // 3
  makeNotGate("T33", "TORCH", 0b010, 3),  // 5
];

// Fix T02 in TORCH_GATE_QUESTIONS (replace with valid 0..9 NAND)
TORCH_GATE_QUESTIONS[1] = makeBinaryGate("T02", "TORCH", "NAND", 0b1011, 0b1111); // ~(11) & 15 = 4

// ============================================================================
// 3. SPEEDRUN MODE POOL — 33 Questions (SHL / SHR / ROL / ROR / Combo Gates)
// ============================================================================
export const SPEEDRUN_GATE_QUESTIONS: GateQuestion[] = [
  // SHL gates (8)
  makeShiftGate("S01", "SPEEDRUN", "SHL", 0b0010, 2), // 8
  makeShiftGate("S02", "SPEEDRUN", "SHL", 0b0011, 1), // 6
  makeShiftGate("S03", "SPEEDRUN", "SHL", 0b0100, 1), // 8
  makeShiftGate("S04", "SPEEDRUN", "SHL", 0b0001, 3), // 8
  makeShiftGate("S05", "SPEEDRUN", "SHL", 0b0001, 2), // 4
  makeShiftGate("S06", "SPEEDRUN", "SHL", 0b1001, 1), // 2
  makeShiftGate("S07", "SPEEDRUN", "SHL", 0b1100, 2), // 0
  makeShiftGate("S08", "SPEEDRUN", "SHL", 0b1010, 1), // 4

  // SHR gates (8)
  makeShiftGate("S09", "SPEEDRUN", "SHR", 0b1100, 1), // 6
  makeShiftGate("S10", "SPEEDRUN", "SHR", 0b1111, 1), // 7
  makeShiftGate("S11", "SPEEDRUN", "SHR", 0b1010, 1), // 5
  makeShiftGate("S12", "SPEEDRUN", "SHR", 0b1001, 0), // 9
  makeShiftGate("S13", "SPEEDRUN", "SHR", 0b1110, 2), // 3
  makeShiftGate("S14", "SPEEDRUN", "SHR", 0b1000, 3), // 1
  makeShiftGate("S15", "SPEEDRUN", "SHR", 0b1011, 2), // 2
  makeShiftGate("S16", "SPEEDRUN", "SHR", 0b0110, 3), // 0

  // ROL4 / ROR4 gates (8)
  makeShiftGate("S17", "SPEEDRUN", "ROL4", 0b1100, 1), // 9
  makeShiftGate("S18", "SPEEDRUN", "ROL4", 0b1010, 1), // 5
  makeShiftGate("S19", "SPEEDRUN", "ROL4", 0b1001, 1), // 3
  makeShiftGate("S20", "SPEEDRUN", "ROL4", 0b0010, 2), // 8
  makeShiftGate("S21", "SPEEDRUN", "ROR4", 0b0010, 1), // 1
  makeShiftGate("S22", "SPEEDRUN", "ROR4", 0b1100, 1), // 6
  makeShiftGate("S23", "SPEEDRUN", "ROR4", 0b0101, 1), // 10 -> replace below!
  makeShiftGate("S24", "SPEEDRUN", "ROR4", 0b1000, 1), // 4

  // Combo 2-stage gates (9)
  makeComboGate("S25", "SPEEDRUN", "AND", "OR", 0b1101, 0b0111, 0b0010),  // (5 | 2) = 7
  makeComboGate("S26", "SPEEDRUN", "OR", "AND", 0b1010, 0b0011, 0b1001),  // (11 & 9) = 9
  makeComboGate("S27", "SPEEDRUN", "XOR", "AND", 0b1111, 0b0101, 0b0110), // (10 & 6) = 2
  makeComboGate("S28", "SPEEDRUN", "AND", "XOR", 0b1110, 0b1011, 0b0011), // (10 ^ 3) = 9
  makeComboGate("S29", "SPEEDRUN", "OR", "XOR", 0b0100, 0b0011, 0b0001),  // (7 ^ 1) = 6
  makeComboGate("S30", "SPEEDRUN", "XOR", "OR", 0b1010, 0b1100, 0b0010),  // (6 | 2) = 6
  makeComboGate("S31", "SPEEDRUN", "AND", "AND", 0b1111, 0b1011, 0b1100), // (11 & 12) = 8
  makeComboGate("S32", "SPEEDRUN", "XOR", "XOR", 0b1001, 0b0101, 0b1011), // (12 ^ 11) = 7
  makeComboGate("S33", "SPEEDRUN", "OR", "AND", 0b0100, 0b0001, 0b0111),  // (5 & 7) = 5
];

// Fix S23 (0b0101 ROR4 by 1 = 0b1010 = 10; use 0b0011 ROR4 by 2 = 0b1100 = 12 -> use 0b1110 ROR4 by 1 = 0b0111 = 7)
SPEEDRUN_GATE_QUESTIONS[22] = makeShiftGate("S23", "SPEEDRUN", "ROR4", 0b1110, 1); // 7

export const GATE_QUESTIONS_BY_MODE: Record<GameMode, GateQuestion[]> = {
  CLASSIC: CLASSIC_GATE_QUESTIONS,
  TORCH: TORCH_GATE_QUESTIONS,
  SPEEDRUN: SPEEDRUN_GATE_QUESTIONS,
};

// Per-mode shuffle bags so questions don't repeat until the mode's entire pool is cycled
const modeBags: Record<GameMode, GateQuestion[]> = {
  CLASSIC: [],
  TORCH: [],
  SPEEDRUN: [],
};

function refillBag(mode: GameMode): void {
  const pool = [...GATE_QUESTIONS_BY_MODE[mode]];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  modeBags[mode] = pool;
}

export function pickLevel2Questions(mode: GameMode): [GateQuestion, GateQuestion] {
  if (modeBags[mode].length === 0) {
    refillBag(mode);
  }
  const q1 = modeBags[mode].pop()!;

  if (modeBags[mode].length === 0) {
    refillBag(mode);
  }
  let q2 = modeBags[mode].pop()!;
  if (q2.id === q1.id) {
    if (modeBags[mode].length === 0) refillBag(mode);
    q2 = modeBags[mode].pop()!;
  }

  return [q1, q2];
}
