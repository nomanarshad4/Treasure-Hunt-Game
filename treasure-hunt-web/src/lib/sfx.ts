// Retro 8-bit Web Audio Synthesizer (mirrors ASCII 07h BEL beeps from treasure_hunt.asm)

export type SoundKind =
  | "step"
  | "coin"
  | "portal"
  | "trap"
  | "wall"
  | "scan"
  | "undo"
  | "torch"
  | "correct"
  | "wrong"
  | "levelWin"
  | "victory"
  | "gameover";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "square",
  delay = 0,
  volume = 0.08
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function playSfx(kind: SoundKind, enabled: boolean) {
  if (!enabled) return;
  switch (kind) {
    case "step":
      tone(220, 0.04, "triangle", 0, 0.04);
      break;
    case "wall":
      tone(110, 0.08, "sawtooth", 0, 0.06);
      break;
    case "coin":
      tone(587.33, 0.07, "square", 0, 0.07);
      tone(880, 0.12, "square", 0.06, 0.07);
      break;
    case "portal":
      tone(330, 0.07, "sine", 0, 0.08);
      tone(523.25, 0.07, "sine", 0.05, 0.08);
      tone(783.99, 0.14, "sine", 0.1, 0.08);
      break;
    case "trap":
      tone(180, 0.1, "sawtooth", 0, 0.09);
      tone(110, 0.18, "sawtooth", 0.09, 0.09);
      break;
    case "scan":
      tone(660, 0.06, "sine", 0, 0.06);
      tone(990, 0.1, "sine", 0.07, 0.06);
      break;
    case "undo":
      tone(440, 0.06, "triangle", 0, 0.06);
      tone(311, 0.09, "triangle", 0.05, 0.06);
      break;
    case "torch":
      tone(392, 0.07, "triangle", 0, 0.06);
      break;
    case "correct":
      tone(523.25, 0.08, "square", 0, 0.07);
      tone(659.25, 0.12, "square", 0.07, 0.07);
      break;
    case "wrong":
      tone(196, 0.12, "sawtooth", 0, 0.08);
      tone(146.83, 0.16, "sawtooth", 0.11, 0.08);
      break;
    case "levelWin":
      tone(523.25, 0.09, "square", 0, 0.07);
      tone(659.25, 0.09, "square", 0.08, 0.07);
      tone(783.99, 0.18, "square", 0.16, 0.08);
      break;
    case "victory":
      tone(523.25, 0.1, "square", 0, 0.08);
      tone(659.25, 0.1, "square", 0.09, 0.08);
      tone(783.99, 0.1, "square", 0.18, 0.08);
      tone(1046.5, 0.3, "square", 0.27, 0.09);
      break;
    case "gameover":
      tone(330, 0.14, "sawtooth", 0, 0.08);
      tone(261.63, 0.14, "sawtooth", 0.14, 0.08);
      tone(196, 0.3, "sawtooth", 0.28, 0.08);
      break;
  }
}
