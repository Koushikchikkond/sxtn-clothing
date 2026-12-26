const CART_SOUND_URL = "/sounds/add-to-cart.mp3";

let audioCtx: AudioContext | null = null;
let decodedBuffer: AudioBuffer | null = null;
let bufferLoadPromise: Promise<AudioBuffer | null> | null = null;
let fallbackAudio: HTMLAudioElement | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let isPrimingFallback = false;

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

function preloadAudioBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (decodedBuffer) return Promise.resolve(decodedBuffer);
  if (bufferLoadPromise) return bufferLoadPromise;

  bufferLoadPromise = fetch(CART_SOUND_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
    .then((decoded) => {
      decodedBuffer = decoded;
      return decoded;
    })
    .catch(() => null);

  return bufferLoadPromise;
}

/**
 * Call synchronously inside a click/tap handler before async animations
 * so delayed `onImpact` playback is allowed by iOS Safari / mobile Chrome.
 */
export function unlockCartSound(): void {
  if (typeof window === "undefined") return;

  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      void preloadAudioBuffer(ctx);
    }

    if (!fallbackAudio && typeof Audio !== "undefined") {
      fallbackAudio = new Audio(CART_SOUND_URL);
      fallbackAudio.preload = "auto";
    }
    if (fallbackAudio && fallbackAudio.paused) {
      isPrimingFallback = true;
      fallbackAudio.muted = true;
      const playPromise = fallbackAudio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (!fallbackAudio || !isPrimingFallback) return;
            isPrimingFallback = false;
            fallbackAudio.pause();
            fallbackAudio.currentTime = 0;
            fallbackAudio.muted = false;
          })
          .catch(() => {
            isPrimingFallback = false;
            if (fallbackAudio) fallbackAudio.muted = false;
          });
      } else {
        isPrimingFallback = false;
        fallbackAudio.muted = false;
      }
    }
  } catch {
    // Never let audio setup interfere with cart actions
  }
}

export function playCartAddSound(): void {
  if (typeof window === "undefined") return;

  try {
    isPrimingFallback = false;
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      if (decodedBuffer) {
        if (activeSource) {
          try {
            activeSource.stop();
          } catch {
            // Ignore if already stopped
          }
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = decodedBuffer;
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
      void preloadAudioBuffer(ctx);
    }

    const audio =
      fallbackAudio ??
      (typeof Audio !== "undefined" ? new Audio(CART_SOUND_URL) : null);
    if (!audio) return;
    fallbackAudio = audio;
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
