export interface WritingEvalResult {
  overallBand: number;
  taskResponse: number;
  coherence: number;
  lexicalResource: number;
  grammarRange: number;
  wordCount: number;
  matchedKeywords: string[];
  feedbackVn: string[];
  strengthsVn: string[];
}

const DISCOURSE_MARKERS = [
  'however',
  'furthermore',
  'consequently',
  'notwithstanding',
  'albeit',
  'moreover',
  'therefore',
  'whereas',
  'nevertheless',
  'additionally',
  'subsequently',
  'nonetheless',
  'conversely',
  'meanwhile',
  'hence',
  'thus',
  'although',
  'because',
  'since',
  'unless',
  'despite',
];

const HIGH_LEVEL_VOCAB = new Set([
  'indispensable',
  'unwavering',
  'resilience',
  'discipline',
  'strategy',
  'accomplish',
  'alliance',
  'survival',
  'adapt',
  'vigilant',
  'empathy',
  'reconcile',
  'misunderstanding',
  'culminate',
  'pivotal',
  'prolonged',
  'collaborate',
  'hypothesis',
  'empirical',
  'synthesize',
  'anomalous',
  'meticulous',
  'prerequisite',
  'corroborate',
  'disparate',
  'treacherous',
  'labyrinthine',
  'mitigate',
  'tenacious',
  'attrition',
  'imperative',
  'oscillate',
  'commensurate',
  'indomitable',
  'predicament',
  'temporal',
  'exacerbate',
  'ubiquitous',
  'irreversible',
  'sovereignty',
  'circumvent',
  'juxtaposition',
  'equanimity',
  'quintessential',
  'devastating',
  'consequently',
  'counterproductive',
  'adversity',
  'responsibility',
  'significantly',
  'effectively',
  'perspective',
  'determination',
  'vulnerable',
  'vulnerability',
  'circumstances',
  'profound',
  'sustainable',
  'inevitably',
  'unpredictable',
  'comprehend',
  'formidable',
]);

const COMPLEX_TRIGGERS = [
  'which',
  'that',
  'who',
  'whose',
  'where',
  'when',
  'while',
  'whereas',
  'although',
  'though',
  'even though',
  'if',
  'unless',
  'provided that',
  'had',
  'were',
  'would',
  'could',
  'might',
  'should',
  'must',
  'not only',
  'rather than',
  'so that',
  'in order to',
];

function roundHalfBand(score: number): number {
  const clamped = Math.min(8.5, Math.max(3.0, score));
  return Math.round(clamped * 2) / 2;
}

/**
 * Chấm điểm bài viết IELTS (Task Response, Coherence, Lexical Resource, Grammar Range)
 * bằng thuật toán heuristic định lượng chuẩn xác, làm tròn về bước 0.5 (3.0 -> 8.5).
 */
export function evaluateIeltsWriting(
  text: string,
  targetBand: number,
  requiredKeywords: string[] = [],
  minWords = 25,
): WritingEvalResult {
  const trimmed = text.trim();
  const rawWords = trimmed
    .toLowerCase()
    .replace(/['’]/g, '')
    .match(/[a-z]+/g) ?? [];
  const wordCount = rawWords.length;

  const normalizedText = trimmed.toLowerCase();
  const matchedKeywords = requiredKeywords.filter((kw) =>
    new RegExp(`\\b${kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(
      normalizedText,
    ),
  );

  const feedbackVn: string[] = [];
  const strengthsVn: string[] = [];

  if (wordCount < 6) {
    return {
      overallBand: 3.0,
      taskResponse: 3.0,
      coherence: 3.0,
      lexicalResource: 3.0,
      grammarRange: 3.0,
      wordCount,
      matchedKeywords,
      feedbackVn: [
        `Bài viết mới có ${wordCount} từ, chưa đủ cấu trúc câu hoàn chỉnh.`,
        `Hãy viết tối thiểu ${minWords} từ và lồng ghép các từ khóa: ${requiredKeywords.join(', ') || 'chủ đề câu hỏi'}.`,
      ],
      strengthsVn: [],
    };
  }

  // 1. Task Response (TR)
  const lengthRatio = Math.min(1.25, wordCount / Math.max(15, minWords));
  const kwRatio =
    requiredKeywords.length > 0
      ? matchedKeywords.length / requiredKeywords.length
      : 1;

  let trRaw = 3.5 + lengthRatio * 2.3 + kwRatio * 2.2;
  if (wordCount < minWords) {
    trRaw -= Math.min(1.8, ((minWords - wordCount) / minWords) * 2.2);
    feedbackVn.push(
      `Độ dài hiện tại (${wordCount}/${minWords} từ) còn ngắn, nên phát triển thêm ví dụ hoặc giải thích hệ quả.`,
    );
  } else {
    strengthsVn.push(
      `Đạt yêu cầu độ dài (${wordCount} từ) và bám sát trọng tâm câu hỏi.`,
    );
  }

  if (requiredKeywords.length > 0) {
    if (kwRatio >= 0.75) {
      strengthsVn.push(
        `Sử dụng tốt ${matchedKeywords.length}/${requiredKeywords.length} từ khóa mục tiêu (${matchedKeywords.join(', ')}).`,
      );
    } else {
      const missing = requiredKeywords.filter((k) => !matchedKeywords.includes(k));
      feedbackVn.push(
        `Nên bổ sung thêm từ khóa học thuật gợi ý: ${missing.join(', ')}.`,
      );
    }
  }

  // 2. Coherence & Cohesion (CC)
  const sentences = trimmed
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
  const sentenceCount = Math.max(1, sentences.length);
  const markersFound = DISCOURSE_MARKERS.filter((m) =>
    new RegExp(`\\b${m}\\b`, 'i').test(normalizedText),
  );
  const avgWordsPerSentence = wordCount / sentenceCount;

  let ccRaw =
    3.5 +
    Math.min(2.2, markersFound.length * 0.75) +
    (sentenceCount >= 2 ? 1.0 : 0.2) +
    (avgWordsPerSentence >= 11 && avgWordsPerSentence <= 26 ? 1.3 : 0.6);

  if (markersFound.length >= 2) {
    strengthsVn.push(
      `Mạch liên kết tốt nhờ các từ nối: ${markersFound.slice(0, 4).join(', ')}.`,
    );
  } else {
    feedbackVn.push(
      'Hãy dùng thêm từ nối học thuật (ví dụ: however, furthermore, consequently, although) để tăng độ mạch lạc.',
    );
  }

  // 3. Lexical Resource (LR)
  const uniqueWords = new Set(rawWords);
  const ttr = wordCount > 0 ? uniqueWords.size / wordCount : 0;
  const academicWords = Array.from(uniqueWords).filter(
    (w) => HIGH_LEVEL_VOCAB.has(w) || w.length >= 9,
  );

  let lrRaw =
    3.5 +
    Math.min(2.0, ttr * 2.4) +
    Math.min(2.8, academicWords.length * 0.52);

  if (academicWords.length >= 3) {
    strengthsVn.push(
      `Vốn từ học thuật đa dạng (${academicWords.slice(0, 4).join(', ')}), tỷ lệ lặp từ thấp.`,
    );
  } else {
    feedbackVn.push(
      'Nên thay các từ đơn giản (good, bad, very, big) bằng từ vựng học thuật C1/C2 hoặc từ đã học trong Ma Pháp Thư.',
    );
  }

  // 4. Grammatical Range & Accuracy (GRA)
  const commaCount = (trimmed.match(/,/g) ?? []).length;
  const semicolonCount = (trimmed.match(/;/g) ?? []).length;
  const complexHits = COMPLEX_TRIGGERS.filter((trig) =>
    new RegExp(`\\b${trig}\\b`, 'i').test(normalizedText),
  );
  const capitalStartRatio =
    sentences.filter((s) => /^[A-Z]/.test(s)).length / sentenceCount;

  let graRaw =
    3.5 +
    Math.min(2.2, complexHits.length * 0.58) +
    Math.min(1.4, commaCount * 0.38 + semicolonCount * 0.65) +
    capitalStartRatio * 0.9;

  if (complexHits.length >= 2 && (commaCount >= 1 || semicolonCount >= 1)) {
    strengthsVn.push(
      'Kết hợp hiệu quả câu phức, mệnh đề quan hệ hoặc dấu câu phân tách mệnh đề.',
    );
  } else {
    feedbackVn.push(
      'Hãy đa dạng hóa cấu trúc bằng mệnh đề quan hệ (which/who), câu điều kiện (if/were), hoặc dấu chấm phẩy (;).',
    );
  }

  // Cap slightly relative to short length so 20-word paragraph can't accidentally hit 8.5
  const lengthCeiling =
    wordCount < 20
      ? 5.0
      : wordCount < 35
        ? 6.5
        : wordCount < 55
          ? 7.5
          : 8.5;

  const taskResponse = roundHalfBand(Math.min(lengthCeiling, trRaw));
  const coherence = roundHalfBand(Math.min(lengthCeiling, ccRaw));
  const lexicalResource = roundHalfBand(Math.min(lengthCeiling, lrRaw));
  const grammarRange = roundHalfBand(Math.min(lengthCeiling, graRaw));

  const overallBand = roundHalfBand(
    (taskResponse + coherence + lexicalResource + grammarRange) / 4,
  );

  if (overallBand >= targetBand) {
    strengthsVn.unshift(
      `Tuyệt vời! Bài viết đạt Band ${overallBand.toFixed(1)}, vượt chuẩn mục tiêu Band ${targetBand.toFixed(1)} của Boss.`,
    );
  } else {
    feedbackVn.unshift(
      `Bài viết đạt Band ${overallBand.toFixed(1)} (mục tiêu Boss: Band ${targetBand.toFixed(1)}). Xem bài mẫu Band 8.5 để nâng cấp diễn đạt!`,
    );
  }

  return {
    overallBand,
    taskResponse,
    coherence,
    lexicalResource,
    grammarRange,
    wordCount,
    matchedKeywords,
    feedbackVn,
    strengthsVn,
  };
}
