import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  PlayCircle,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { PLACEMENT_QUESTIONS } from '../data/ieltsCurriculum';
import { playSfx, speakText, stopSpeaking } from '../engine/voiceEngine';
import type { ArcId } from '../types/game';

interface PlacementTestModalProps {
  audioEnabled: boolean;
  onComplete: (estimatedBand: number, recommendedArc: ArcId) => void;
  onClose: () => void;
}

const ARC_INFO: Record<ArcId, { titleVn: string; bandRange: string; descVn: string }> = {
  buena: {
    titleVn: 'Chương 1: Làng Buena',
    bandRange: 'Band 2.0 – 3.5 (A1–A2)',
    descVn: 'Khởi đầu từ những phép thuật cơ bản cùng Roxy và Sylphy.',
  },
  roa: {
    titleVn: 'Chương 2: Thành Phố Roa',
    bandRange: 'Band 3.5 – 4.5 (A2–B1)',
    descVn: 'Làm gia sư cho Eris và rèn ngữ pháp giao tiếp quý tộc.',
  },
  demon: {
    titleVn: 'Chương 3: Ma Đại Lục',
    bandRange: 'Band 4.5 – 5.5 (B1–B2)',
    descVn: 'Đồng hành cùng nhóm Dead End vượt thử thách đọc hiểu & giọng Úc.',
  },
  millis: {
    titleVn: 'Chương 4: Thánh Quốc Millis',
    bandRange: 'Band 5.5 – 6.5 (B2)',
    descVn: 'Đoàn tụ với Paul và nâng cấp IELTS Writing học thuật.',
  },
  ranoa: {
    titleVn: 'Chương 5: Học Viện Ranoa',
    bandRange: 'Band 6.5 – 7.5 (B2–C1)',
    descVn: 'Nghiên cứu ma pháp trận cùng Nanahoshi ở trình độ C1.',
  },
  begaritt: {
    titleVn: 'Chương 6: Mê Cung Begaritt',
    bandRange: 'Band 7.5 – 8.0 (C1)',
    descVn: 'Chinh phục Manatite Hydra bằng đảo ngữ và lập luận sắc bén.',
  },
  orsted: {
    titleVn: 'Chương 7: Long Thần Orsted',
    bandRange: 'Band 8.0 – 8.5 (C1–C2)',
    descVn: 'Thử thách đỉnh cao C2 đối đầu Long Thần với Ma Đạo Khải Giáp.',
  },
};

function mapBandToArc(band: number): ArcId {
  if (band < 3.5) return 'buena';
  if (band < 4.5) return 'roa';
  if (band < 5.5) return 'demon';
  if (band < 6.5) return 'millis';
  if (band < 7.5) return 'ranoa';
  if (band < 8.0) return 'begaritt';
  return 'orsted';
}

export const PlacementTestModal: React.FC<PlacementTestModalProps> = ({
  audioEnabled,
  onComplete,
  onClose,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    PLACEMENT_QUESTIONS.map(() => null),
  );
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);

  const currentQ = PLACEMENT_QUESTIONS[currentIdx];
  const selectedOpt = answers[currentIdx];

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const evaluation = useMemo(() => {
    let correctCount = 0;
    let earnedWeight = 0;
    let totalWeight = 0;

    PLACEMENT_QUESTIONS.forEach((q, idx) => {
      const w = q.ieltsBand;
      totalWeight += w;
      if (answers[idx] === q.correctIndex) {
        correctCount += 1;
        earnedWeight += w;
      }
    });

    const ratio = totalWeight > 0 ? earnedWeight / totalWeight : 0;
    const rawBand = 2.0 + ratio * 6.5;
    const estimatedBand = Math.min(
      8.5,
      Math.max(2.0, Math.round(rawBand * 2) / 2),
    );
    const recommendedArc = mapBandToArc(estimatedBand);

    return {
      correctCount,
      total: PLACEMENT_QUESTIONS.length,
      estimatedBand,
      recommendedArc,
    };
  }, [answers]);

  const handleChoose = (optIdx: number) => {
    if (revealed) return;
    const isCorrect = optIdx === currentQ.correctIndex;
    playSfx(isCorrect ? 'spell' : 'hit', audioEnabled);

    setAnswers((prev) => {
      const next = [...prev];
      next[currentIdx] = optIdx;
      return next;
    });
    setRevealed(true);
  };

  const handleNext = () => {
    stopSpeaking();
    playSfx('click', audioEnabled);
    if (currentIdx + 1 < PLACEMENT_QUESTIONS.length) {
      setCurrentIdx((i) => i + 1);
      setRevealed(false);
    } else {
      playSfx('levelup', audioEnabled);
      setFinished(true);
    }
  };

  const progressPct = Math.round(
    ((currentIdx + (revealed ? 1 : 0)) / PLACEMENT_QUESTIONS.length) * 100,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      <div className="relative flex w-full max-w-3xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-slate-900/95 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-amber-300">
                Kiểm Tra Đầu Vào IELTS • Khởi Hành Chuyển Sinh
              </h2>
              <p className="text-xs text-slate-400">
                8 câu hỏi phân tầng từ Band 2.5 → 8.5 để định vị Ma Lực Anh Ngữ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
            aria-label="Đóng bài kiểm tra đầu vào"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        {!finished && (
          <div className="border-b border-slate-800/80 bg-slate-950/60 px-5 py-2.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-sky-300">
                Câu {currentIdx + 1} / {PLACEMENT_QUESTIONS.length} • Mục tiêu Band{' '}
                {currentQ.ieltsBand.toFixed(1)}
              </span>
              <span className="font-mono-code text-slate-400">{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {!finished ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-4 space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {currentQ.promptVn}
                </div>
                <p className="text-base font-semibold text-slate-100">
                  {currentQ.promptEn}
                </p>
              </div>

              {/* Listening block */}
              {currentQ.audioText && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/35 bg-sky-950/25 p-3.5">
                  <span className="text-xs text-sky-200">
                    Bấm nghe đoạn hội thoại ({currentQ.accent ?? 'en-GB'}) trước khi chọn đáp án:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakText(
                          currentQ.audioText ?? '',
                          { lang: currentQ.accent ?? 'en-GB' },
                          1.0,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                      Nghe (1.0x)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speakText(
                          currentQ.audioText ?? '',
                          { lang: currentQ.accent ?? 'en-GB' },
                          0.85,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                    >
                      0.85x
                    </button>
                  </div>
                </div>
              )}

              {/* Reading block */}
              {currentQ.passageEn && (
                <div className="rounded-xl border border-indigo-400/30 bg-indigo-950/20 p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    <BookOpen className="h-3.5 w-3.5" /> Trích đoạn đọc hiểu
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {currentQ.passageEn}
                  </p>
                </div>
              )}

              {/* Options */}
              <div className="grid grid-cols-1 gap-2.5">
                {currentQ.options?.map((opt, idx) => {
                  const isCorrect = idx === currentQ.correctIndex;
                  const isSelected = idx === selectedOpt;

                  let style =
                    'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-amber-400/60 hover:bg-slate-800';
                  if (revealed) {
                    if (isCorrect) {
                      style = 'border-emerald-400 bg-emerald-500/20 text-emerald-200';
                    } else if (isSelected && !isCorrect) {
                      style = 'border-rose-500 bg-rose-500/20 text-rose-200';
                    } else {
                      style = 'border-slate-800 bg-slate-900/50 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleChoose(idx)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${style} ${
                        revealed ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-950 font-mono-code text-xs text-amber-300">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt}</span>
                      </div>
                      {revealed && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                      {revealed && isSelected && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {revealed && (
                <div className="rounded-xl border border-slate-700 bg-slate-950/80 p-4 space-y-3">
                  <p className="text-xs leading-relaxed text-slate-300">
                    <strong className="text-amber-300">Giải thích: </strong>
                    {currentQ.explanationVn}
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                    >
                      {currentIdx + 1 < PLACEMENT_QUESTIONS.length
                        ? 'Câu Tiếp Theo'
                        : 'Xem Kết Quả Định Vị'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5 text-center py-2 animate-summon-reveal">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-500/20 text-amber-300">
                <Award className="h-9 w-9" />
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Kết quả phân tích năng lực Anh ngữ
                </div>
                <h3 className="mt-1 font-display text-3xl font-bold text-white">
                  IELTS Band {evaluation.estimatedBand.toFixed(1)}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Bạn trả lời đúng{' '}
                  <strong className="text-emerald-300">
                    {evaluation.correctCount}/{evaluation.total}
                  </strong>{' '}
                  câu hỏi phân tầng.
                </p>
              </div>

              <div className="mx-auto max-w-lg rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-left space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  Chương khởi đầu đề xuất phù hợp nhất
                </div>
                <div className="text-base font-bold text-white">
                  {ARC_INFO[evaluation.recommendedArc].titleVn}{' '}
                  <span className="text-xs font-normal text-amber-200">
                    ({ARC_INFO[evaluation.recommendedArc].bandRange})
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {ARC_INFO[evaluation.recommendedArc].descVn}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('victory', audioEnabled);
                    onComplete(evaluation.estimatedBand, evaluation.recommendedArc);
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 transition cursor-pointer"
                >
                  <PlayCircle className="h-5 w-5" />
                  Vào Ngay {ARC_INFO[evaluation.recommendedArc].titleVn}
                </button>

                {evaluation.recommendedArc !== 'buena' && (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click', audioEnabled);
                      onComplete(evaluation.estimatedBand, 'buena');
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                  >
                    Bắt Đầu Từ Tập 1 (Làng Buena)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
