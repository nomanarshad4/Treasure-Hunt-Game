// Retro 8-bit Web Audio Synthesizer (mirrors ASCII 07h BEL beeps from treasure_hunt.asm)

export type SoundKind =
  | "hover"
  | "hoverMode"
  | "hoverPlay"
  | "hoverTab"
  | "hoverAsm"
  | "hoverLoot"
  | "hoverRank"
  | "hoverHud"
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
const lastHoverByKind: Partial<Record<SoundKind, number>> = {};
const audioStateListeners = new Set<(running: boolean) => void>();

function notifyAudioState() {
  const running = audioCtx?.state === "running";
  audioStateListeners.forEach((cb) => cb(running));
}

export function isAudioRunning(): boolean {
  return audioCtx?.state === "running";
}

export function subscribeAudioState(
  cb: (running: boolean) => void
): () => void {
  audioStateListeners.add(cb);
  cb(isAudioRunning());
  return () => {
    audioStateListeners.delete(cb);
  };
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
      audioCtx.onstatechange = () => notifyAudioState();
      notifyAudioState();
    }
  }
  return audioCtx;
}

export function unlockAudio(): Promise<boolean> {
  const ctx = getCtx();
  if (!ctx) return Promise.resolve(false);

  // Prime Web Audio with a silent 1-sample buffer for reliable cross-browser unlock
  try {
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // Ignore if browser blocks buffer start before resume
  }

  if (ctx.state === "running") {
    notifyAudioState();
    return Promise.resolve(true);
  }

  return ctx
    .resume()
    .then(() => {
      const running = ctx.state === "running";
      notifyAudioState();
      return running;
    })
    .catch(() => false);
}

/**
 * Runs a Web Audio synthesis callback immediately if running, or right after
 * resume() resolves within maxWaitMs (avoiding stale queued bursts later).
 */
function withRunningAudio(
  playFn: (ctx: AudioContext) => void,
  maxWaitMs = 180
) {
  const ctx = getCtx();
  if (!ctx) return;

  if (ctx.state === "running") {
    playFn(ctx);
    return;
  }

  const startedAt =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  ctx
    .resume()
    .then(() => {
      notifyAudioState();
      const elapsed =
        (typeof performance !== "undefined" ? performance.now() : Date.now()) -
        startedAt;
      if (ctx.state === "running" && elapsed <= maxWaitMs) {
        playFn(ctx);
      }
    })
    .catch(() => {});
}

function popTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    // Primary upward-swept "pop" bubble
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);

    // Crisp woody harmonic sparkle
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = "triangle";
    ping.frequency.setValueAtTime(980, now + 0.015);
    ping.frequency.exponentialRampToValueAtTime(1240, now + 0.05);
    pingGain.gain.setValueAtTime(0.035, now + 0.015);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now + 0.015);
    ping.stop(now + 0.06);
  });
}

/** Resonant stone-wood plaque clack + fifth chime for Mode Selector Cards */
function modeCardTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    const base = ctx.createOscillator();
    const baseGain = ctx.createGain();
    base.type = "triangle";
    base.frequency.setValueAtTime(260, now);
    base.frequency.exponentialRampToValueAtTime(390, now + 0.05);
    baseGain.gain.setValueAtTime(0.001, now);
    baseGain.gain.linearRampToValueAtTime(0.085, now + 0.008);
    baseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    base.connect(baseGain);
    baseGain.connect(ctx.destination);
    base.start(now);
    base.stop(now + 0.085);

    const fifth = ctx.createOscillator();
    const fifthGain = ctx.createGain();
    fifth.type = "sine";
    fifth.frequency.setValueAtTime(585, now + 0.022);
    fifthGain.gain.setValueAtTime(0.05, now + 0.022);
    fifthGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    fifth.connect(fifthGain);
    fifthGain.connect(ctx.destination);
    fifth.start(now + 0.022);
    fifth.stop(now + 0.1);
  });
}

/** Heroic 3-note rising quest shimmer for PLAY NOW! button */
function playHeroTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.032;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 2 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.095);
    });
  });
}

/** Ultra-crisp parchment/peg tick for High Scores filter tabs */
function filterTabTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.028);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  });
}

/** Snappy 8086 retro CPU digital chirp for VIEW .ASM button */
function asmCyberTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    const steps = [
      { freq: 880, offset: 0, dur: 0.028 },
      { freq: 1318.5, offset: 0.026, dur: 0.045 },
    ];
    for (const s of steps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(s.freq, now + s.offset);
      gain.gain.setValueAtTime(0.042, now + s.offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + s.offset + s.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + s.offset);
      osc.stop(now + s.offset + s.dur + 0.005);
    }
  });
}

/** Soft glittery coin-clink chime for Loot Guide cards */
function lootCardTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    const clink = ctx.createOscillator();
    const clinkGain = ctx.createGain();
    clink.type = "sine";
    clink.frequency.setValueAtTime(1396.9, now); // F6
    clink.frequency.exponentialRampToValueAtTime(1760, now + 0.045); // A6
    clinkGain.gain.setValueAtTime(0.001, now);
    clinkGain.gain.linearRampToValueAtTime(0.048, now + 0.006);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    clink.connect(clinkGain);
    clinkGain.connect(ctx.destination);
    clink.start(now);
    clink.stop(now + 0.08);

    const glint = ctx.createOscillator();
    const glintGain = ctx.createGain();
    glint.type = "triangle";
    glint.frequency.setValueAtTime(2093, now + 0.018); // C7 sparkle
    glintGain.gain.setValueAtTime(0.022, now + 0.018);
    glintGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    glint.connect(glintGain);
    glintGain.connect(ctx.destination);
    glint.start(now + 0.018);
    glint.stop(now + 0.075);
  });
}

/** Soft warm trophy-bell / wooden tap for High Scores rows */
function rankRowTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    const tap = ctx.createOscillator();
    const tapGain = ctx.createGain();
    tap.type = "triangle";
    tap.frequency.setValueAtTime(493.88, now); // B4
    tap.frequency.exponentialRampToValueAtTime(659.25, now + 0.038); // E5
    tapGain.gain.setValueAtTime(0.001, now);
    tapGain.gain.linearRampToValueAtTime(0.055, now + 0.006);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    tap.connect(tapGain);
    tapGain.connect(ctx.destination);
    tap.start(now);
    tap.stop(now + 0.065);
  });
}

/** Warm carved woodblock knock for the 5 top HUD navigation plaques */
function hudPlaqueTone() {
  withRunningAudio((ctx) => {
    const now = ctx.currentTime;

    // Warm hollow wood recess knock (matches the subtle zoom-out press)
    const knock = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knock.type = "triangle";
    knock.frequency.setValueAtTime(320, now);
    knock.frequency.exponentialRampToValueAtTime(190, now + 0.048);
    knockGain.gain.setValueAtTime(0.001, now);
    knockGain.gain.linearRampToValueAtTime(0.085, now + 0.006);
    knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    knock.connect(knockGain);
    knockGain.connect(ctx.destination);
    knock.start(now);
    knock.stop(now + 0.07);

    // Subtle crisp wooden rim overtone
    const rim = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rim.type = "sine";
    rim.frequency.setValueAtTime(640, now + 0.004);
    rim.frequency.exponentialRampToValueAtTime(510, now + 0.032);
    rimGain.gain.setValueAtTime(0.032, now + 0.004);
    rimGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    rim.connect(rimGain);
    rimGain.connect(ctx.destination);
    rim.start(now + 0.004);
    rim.stop(now + 0.045);
  });
}

function allowHover(kind: SoundKind, cooldownMs = 40): boolean {
  const nowMs =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const prev = lastHoverByKind[kind] ?? 0;
  if (nowMs - prev < cooldownMs) return false;
  lastHoverByKind[kind] = nowMs;
  return true;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "square",
  delay = 0,
  volume = 0.08
) {
  withRunningAudio((ctx) => {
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
  }, 500);
}

export function playSfx(kind: SoundKind, enabled: boolean) {
  if (!enabled) return;
  switch (kind) {
    case "hover":
      if (allowHover("hover", 40)) popTone();
      break;
    case "hoverMode":
      if (allowHover("hoverMode", 45)) modeCardTone();
      break;
    case "hoverPlay":
      if (allowHover("hoverPlay", 90)) playHeroTone();
      break;
    case "hoverTab":
      if (allowHover("hoverTab", 35)) filterTabTone();
      break;
    case "hoverHud":
      if (allowHover("hoverHud", 40)) hudPlaqueTone();
      break;
    case "hoverAsm":
      if (allowHover("hoverAsm", 55)) asmCyberTone();
      break;
    case "hoverLoot":
      if (allowHover("hoverLoot", 40)) lootCardTone();
      break;
    case "hoverRank":
      if (allowHover("hoverRank", 40)) rankRowTone();
      break;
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
