import type { VoiceProfile } from '../types/game';

export type SfxType =
  | 'spell'
  | 'hit'
  | 'victory'
  | 'gacha_ssr'
  | 'gacha_normal'
  | 'click'
  | 'levelup';

interface BrowserSpeechRecognitionEvent {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

let sharedAudioCtx: AudioContext | null = null;
let bgmNodes: {
  oscillators: OscillatorNode[];
  lfo: OscillatorNode;
  masterGain: GainNode;
} | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: 'en-GB' | 'en-US' | 'en-AU',
  keywords: string[],
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const lowerKeywords = keywords.map((k) => k.toLowerCase());
  const exactLangVoices = voices.filter(
    (v) => v.lang.toLowerCase() === lang.toLowerCase(),
  );
  const langPrefix = lang.split('-')[0].toLowerCase();
  const prefixVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(langPrefix),
  );
  const pool =
    exactLangVoices.length > 0
      ? exactLangVoices
      : prefixVoices.length > 0
        ? prefixVoices
        : voices;

  if (lowerKeywords.length > 0) {
    const keywordMatch = pool.find((voice) => {
      const name = voice.name.toLowerCase();
      return lowerKeywords.some((kw) => name.includes(kw));
    });
    if (keywordMatch) return keywordMatch;
  }

  const naturalVoice = pool.find((v) =>
    /natural|neural|google|microsoft|samantha|daniel|karen/i.test(v.name),
  );
  return naturalVoice ?? pool[0] ?? null;
}

/**
 * Đọc văn bản tiếng Anh qua Web Speech API với giọng bản ngữ (UK/US/AU).
 */
export function speakText(
  text: string,
  profile?: Partial<VoiceProfile>,
  rateMultiplier = 1,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(trimmed);
    const targetLang = profile?.lang ?? 'en-GB';
    const baseRate = profile?.rate ?? 1.0;
    const finalRate = Math.min(2.0, Math.max(0.5, baseRate * rateMultiplier));

    utterance.lang = targetLang;
    utterance.pitch = Math.min(2.0, Math.max(0.5, profile?.pitch ?? 1.0));
    utterance.rate = finalRate;

    const voices = synth.getVoices();
    const matched = selectBestVoice(
      voices,
      targetLang,
      profile?.preferredVoiceKeywords ?? [],
    );
    if (matched) {
      utterance.voice = matched;
    }

    synth.speak(utterance);
  } catch {
    // Bỏ qua an toàn nếu trình duyệt chặn phát âm thanh
  }
}

/**
 * Dừng phát âm thanh TTS hiện tại.
 */
export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // no-op
  }
}

/**
 * Kích hoạt nhận diện giọng nói cho cơ chế Silent Casting (Speaking).
 * Trả về hàm dừng ghi âm.
 */
export function startSpeechRecognition(
  onResult: (transcript: string) => void,
  onError: (msg: string) => void,
): () => void {
  if (typeof window === 'undefined') {
    onError('Trình duyệt không hỗ trợ nhận diện giọng nói.');
    return () => {};
  }

  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!Recognition) {
    onError(
      'Trình duyệt chưa hỗ trợ Web Speech Recognition. Hãy dùng Chrome/Edge hoặc nhập khẩu quyết thủ công bên dưới.',
    );
    return () => {};
  }

  let stopped = false;
  let recognition: BrowserSpeechRecognition | null = null;

  try {
    recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 2;

    recognition.onresult = (event) => {
      if (stopped) return;
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alt = res?.[0];
        if (alt?.transcript) {
          chunks.push(alt.transcript);
        }
      }
      const transcript = chunks.join(' ').trim();
      if (transcript) {
        onResult(transcript);
      } else {
        onError('Không thu được giọng nói rõ ràng. Vui lòng thử lại.');
      }
    };

    recognition.onerror = (event) => {
      if (stopped) return;
      const code = event.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        onError(
          'Micro chưa được cấp quyền. Hãy bật quyền Micro hoặc dùng chế độ gõ khẩu quyết.',
        );
      } else if (code === 'no-speech') {
        onError('Chưa nghe thấy âm thanh nào. Hãy nói gần micro hơn và thử lại.');
      } else {
        onError(`Lỗi nhận diện giọng nói (${code}). Bạn có thể dùng ô nhập khẩu quyết thay thế.`);
      }
    };

    recognition.start();
  } catch {
    onError('Không thể khởi động Micro. Hãy thử chế độ nhập khẩu quyết.');
    return () => {};
  }

  return () => {
    stopped = true;
    try {
      recognition?.stop();
    } catch {
      // no-op
    }
  };
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Chấm độ tương đồng giữa câu người chơi nói và câu mẫu (0..100%).
 */
export function computeSpeechSimilarity(spoken: string, target: string): number {
  const spokenWords = normalizeWords(spoken);
  const targetWords = normalizeWords(target);

  if (spokenWords.length === 0 || targetWords.length === 0) return 0;

  // 1. Word-level fuzzy matching (cho phép sai lệch 1 ký tự nhẹ do ASR)
  const usedIndices = new Set<number>();
  let matchedScore = 0;

  for (const tWord of targetWords) {
    let bestWordScore = 0;
    let bestIdx = -1;

    for (let i = 0; i < spokenWords.length; i += 1) {
      if (usedIndices.has(i)) continue;
      const sWord = spokenWords[i];
      if (sWord === tWord) {
        bestWordScore = 1;
        bestIdx = i;
        break;
      }
      const maxLen = Math.max(sWord.length, tWord.length);
      const dist = levenshteinDistance(sWord, tWord);
      const sim = maxLen > 0 ? 1 - dist / maxLen : 0;
      if (sim >= 0.72 && sim > bestWordScore) {
        bestWordScore = sim;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1) {
      usedIndices.add(bestIdx);
      matchedScore += bestWordScore;
    }
  }

  const wordCoverage = matchedScore / targetWords.length;
  const lengthPenalty =
    spokenWords.length > targetWords.length * 1.6
      ? Math.max(0.75, targetWords.length / spokenWords.length)
      : 1;

  // 2. Character-level similarity
  const cleanSpoken = spokenWords.join(' ');
  const cleanTarget = targetWords.join(' ');
  const maxChars = Math.max(cleanSpoken.length, cleanTarget.length);
  const charSim =
    maxChars > 0
      ? Math.max(0, 1 - levenshteinDistance(cleanSpoken, cleanTarget) / maxChars)
      : 0;

  const blended = (wordCoverage * 0.7 + charSim * 0.3) * lengthPenalty * 100;
  return Math.round(Math.min(100, Math.max(0, blended)));
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
  endFreq?: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, endFreq),
      startTime + duration,
    );
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/**
 * Phát hiệu ứng âm thanh tổng hợp bằng Web Audio API.
 */
export function playSfx(type: SfxType, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (type) {
      case 'click':
        playTone(ctx, 680, now, 0.07, 'triangle', 0.06, 860);
        break;
      case 'spell':
        playTone(ctx, 330, now, 0.28, 'sine', 0.1, 880);
        playTone(ctx, 523.25, now + 0.06, 0.32, 'triangle', 0.08, 1046.5);
        break;
      case 'hit':
        playTone(ctx, 170, now, 0.18, 'sawtooth', 0.12, 55);
        playTone(ctx, 110, now + 0.03, 0.15, 'square', 0.07, 45);
        break;
      case 'victory': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
          playTone(ctx, n, now + idx * 0.11, 0.35, 'triangle', 0.1);
        });
        break;
      }
      case 'gacha_ssr': {
        const chord = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
        chord.forEach((n, idx) => {
          playTone(ctx, n, now + idx * 0.075, 0.55, 'sine', 0.09);
        });
        break;
      }
      case 'gacha_normal':
        playTone(ctx, 440, now, 0.18, 'triangle', 0.08, 587.33);
        playTone(ctx, 587.33, now + 0.1, 0.22, 'sine', 0.08);
        break;
      case 'levelup': {
        const arpeggio = [392.0, 493.88, 587.33, 783.99];
        arpeggio.forEach((n, idx) => {
          playTone(ctx, n, now + idx * 0.08, 0.28, 'sine', 0.09);
        });
        break;
      }
    }
  } catch {
    // An toàn khi trình duyệt chặn AudioContext
  }
}

/**
 * Bật/tắt nhạc nền ma pháp êm dịu (ambient fantasy pad) bằng Web Audio API.
 */
export function toggleAmbientBgm(enabled: boolean): void {
  try {
    if (!enabled) {
      if (bgmNodes) {
        const { oscillators, lfo, masterGain } = bgmNodes;
        const ctx = sharedAudioCtx;
        if (ctx) {
          masterGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
        }
        window.setTimeout(() => {
          oscillators.forEach((osc) => {
            try {
              osc.stop();
            } catch {
              // ignore
            }
          });
          try {
            lfo.stop();
          } catch {
            // ignore
          }
        }, 280);
        bgmNodes = null;
      }
      return;
    }

    if (bgmNodes) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.032, now + 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    // D minor 9 ambient fantasy pad (D3, A3, E4)
    const freqs = [146.83, 220.0, 329.63];
    const oscillators = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter);
      osc.start(now);
      return osc;
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.18, now);
    lfoGain.gain.setValueAtTime(180, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    bgmNodes = { oscillators, lfo, masterGain };
  } catch {
    // An toàn trước chính sách autoplay của trình duyệt
  }
}
