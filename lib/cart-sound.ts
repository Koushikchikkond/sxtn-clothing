type CartSoundKind = "add" | "remove";

const CART_SOUND_URLS: Record<CartSoundKind, string> = {
  add: "/sounds/add-to-cart.mp3",
  remove: "/sounds/remove-from-cart.mp3",
};

interface SoundChannelState {
  decodedBuffer: AudioBuffer | null;
  bufferLoadPromise: Promise<AudioBuffer | null> | null;
  fallbackAudio: HTMLAudioElement | null;
  isPrimingFallback: boolean;
}

const channels: Record<CartSoundKind, SoundChannelState> = {
  add: {
    decodedBuffer: null,
    bufferLoadPromise: null,
    fallbackAudio: null,
    isPrimingFallback: false,
  },
  remove: {
    decodedBuffer: null,
    bufferLoadPromise: null,
    fallbackAudio: null,
    isPrimingFallback: false,
  },
};

let audioCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

function preloadAudioBuffer(
  kind: CartSoundKind,
  ctx: AudioContext
): Promise<AudioBuffer | null> {
  const ch = channels[kind];
  if (ch.decodedBuffer) return Promise.resolve(ch.decodedBuffer);
  if (ch.bufferLoadPromise) return ch.bufferLoadPromise;

  ch.bufferLoadPromise = fetch(CART_SOUND_URLS[kind])
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
    .then((decoded) => {
      ch.decodedBuffer = decoded;
      return decoded;
    })
    .catch(() => null);

  return ch.bufferLoadPromise;
}

/**
 * Call synchronously inside a click/tap handler before async animations
 * so delayed `onImpact` playback is allowed by iOS Safari / mobile Chrome.
 */
export function unlockCartSound(kind: CartSoundKind = "add"): void {
  if (typeof window === "undefined") return;

  try {
    const ch = channels[kind];
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      void preloadAudioBuffer(kind, ctx);
    }

    if (!ch.fallbackAudio && typeof Audio !== "undefined") {
      ch.fallbackAudio = new Audio(CART_SOUND_URLS[kind]);
      ch.fallbackAudio.preload = "auto";
    }
    if (ch.fallbackAudio && ch.fallbackAudio.paused) {
      ch.isPrimingFallback = true;
      ch.fallbackAudio.muted = true;
      const playPromise = ch.fallbackAudio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (!ch.fallbackAudio || !ch.isPrimingFallback) return;
            ch.isPrimingFallback = false;
            ch.fallbackAudio.pause();
            ch.fallbackAudio.currentTime = 0;
            ch.fallbackAudio.muted = false;
          })
          .catch(() => {
            ch.isPrimingFallback = false;
            if (ch.fallbackAudio) ch.fallbackAudio.muted = false;
          });
      } else {
        ch.isPrimingFallback = false;
        ch.fallbackAudio.muted = false;
      }
    }
  } catch {
    // Never let audio setup interfere with cart actions
  }
}

function playCartSound(kind: CartSoundKind): void {
  if (typeof window === "undefined") return;

  try {
    const ch = channels[kind];
    const otherKind: CartSoundKind = kind === "add" ? "remove" : "add";
    const otherFallback = channels[otherKind].fallbackAudio;
    if (otherFallback && !otherFallback.paused) {
      otherFallback.pause();
      otherFallback.currentTime = 0;
    }

    ch.isPrimingFallback = false;
    const ctx = getAudioContext();

    if (ctx) {
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      if (ch.decodedBuffer) {
        if (activeSource) {
          try {
            activeSource.stop();
          } catch {
            // Ignore if already stopped
          }
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = ch.decodedBuffer;
        gain.gain.value = 0.85;
        source.connect(gain);
        gain.connect(ctx.destination);
        activeSource = source;
        source.onended = () => {
          if (activeSource === source) activeSource = null;
        };
        source.start(0);
        return;
      }
      void preloadAudioBuffer(kind, ctx);
    }

    const audio =
      ch.fallbackAudio ??
      (typeof Audio !== "undefined" ? new Audio(CART_SOUND_URLS[kind]) : null);
    if (!audio) return;
    ch.fallbackAudio = audio;
    audio.muted = false;
    audio.volume = 0.85;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // Autoplay blocked silently
    });
  } catch {
    // Never break cart flow
  }
}

export function playCartAddSound(): void {
  playCartSound("add");
}

export function playCartRemoveSound(): void {
  playCartSound("remove");
}
