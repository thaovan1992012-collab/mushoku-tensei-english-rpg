import type { SrsCardState, VocabEntry } from '../types/game';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type SrsReviewResult = 'again' | 'hard' | 'good' | 'easy';

export interface MasteryStats {
  totalVocab: number;
  unlockedCount: number;
  masteredCount: number;
  learningCount: number;
  dueCount: number;
  masteryPercent: number;
}

/**
 * Tạo thẻ ghi nhớ SM-2 ban đầu cho một từ vựng mới mở khóa.
 */
export function createInitialSrsCard(vocabId: string): SrsCardState {
  return {
    vocabId,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewAt: Date.now(),
  };
}

/**
 * Tính toán chu kỳ ôn tập tiếp theo theo thuật toán SM-2 chuẩn xác.
 */
export function calculateNextReview(
  card: SrsCardState,
  result: SrsReviewResult,
): SrsCardState {
  const now = Date.now();
  const qualityMap: Record<SrsReviewResult, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const quality = qualityMap[result];

  const rawEase =
    card.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  const nextEase = Number(Math.max(1.3, rawEase).toFixed(2));

  if (result === 'again') {
    return {
      vocabId: card.vocabId,
      intervalDays: 0,
      easeFactor: nextEase,
      repetitions: 0,
      nextReviewAt: now,
      lastResult: 'again',
    };
  }

  let nextInterval = 1;
  if (card.repetitions === 0) {
    nextInterval = result === 'easy' ? 4 : 1;
  } else if (card.repetitions === 1) {
    nextInterval = result === 'easy' ? 8 : result === 'hard' ? 3 : 6;
  } else {
    const multiplier = result === 'hard' ? 0.8 : result === 'easy' ? 1.3 : 1;
    nextInterval = Math.max(1, Math.round(card.intervalDays * nextEase * multiplier));
  }

  return {
    vocabId: card.vocabId,
    intervalDays: nextInterval,
    easeFactor: nextEase,
    repetitions: card.repetitions + 1,
    nextReviewAt: now + nextInterval * ONE_DAY_MS,
    lastResult: result,
  };
}

/**
 * Lấy danh sách từ vựng đã mở khóa và đến hạn ôn tập (nextReviewAt <= hiện tại).
 */
export function getDueCards(
  srsCards: Record<string, SrsCardState>,
  vocabList: VocabEntry[],
): VocabEntry[] {
  const now = Date.now();
  return vocabList
    .filter((entry) => {
      const card = srsCards[entry.id];
      return Boolean(card && card.nextReviewAt <= now);
    })
    .sort((a, b) => {
      const cardA = srsCards[a.id];
      const cardB = srsCards[b.id];
      return (cardA?.nextReviewAt ?? 0) - (cardB?.nextReviewAt ?? 0);
    });
}

/**
 * Thống kê tiến độ thành thạo từ vựng SM-2 của người chơi.
 */
export function getMasteryStats(
  srsCards: Record<string, SrsCardState>,
  vocabList: VocabEntry[],
): MasteryStats {
  const now = Date.now();
  let unlockedCount = 0;
  let masteredCount = 0;
  let dueCount = 0;

  for (const entry of vocabList) {
    const card = srsCards[entry.id];
    if (!card) continue;
    unlockedCount += 1;
    if (card.repetitions >= 2 && card.intervalDays >= 6) {
      masteredCount += 1;
    }
    if (card.nextReviewAt <= now) {
      dueCount += 1;
    }
  }

  const totalVocab = vocabList.length;
  const learningCount = Math.max(0, unlockedCount - masteredCount);
  const masteryPercent =
    totalVocab > 0 ? Math.round((masteredCount / totalVocab) * 100) : 0;

  return {
    totalVocab,
    unlockedCount,
    masteredCount,
    learningCount,
    dueCount,
    masteryPercent,
  };
}
