import React, { useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  Check,
  Compass,
  Layers,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { VOCAB_DATABASE } from '../data/ieltsCurriculum';
import { getDueCards, getMasteryStats, type SrsReviewResult } from '../engine/srsEngine';
import { playSfx, speakText } from '../engine/voiceEngine';
import type { ArcId, IeltsSkill, SrsCardState, VocabEntry } from '../types/game';

interface GrimoireModalProps {
  srsCards: Record<string, SrsCardState>;
  skillScores: Record<IeltsSkill, number>;
  estimatedBand: number;
  audioEnabled: boolean;
  onReviewCard: (vocabId: string, result: 'again' | 'hard' | 'good' | 'easy') => void;
  onUnlockVocab: (vocabId: string) => void;
  onClose: () => void;
}

type GrimoireTab = 'srs' | 'roadmap' | 'dictionary';

const ARC_LABELS: Record<ArcId, { nameVn: string; bandRange: string; cefr: string }> = {
  buena: { nameVn: 'Làng Buena', bandRange: '2.0 – 3.5', cefr: 'A1–A2' },
  roa: { nameVn: 'Thành Phố Roa', bandRange: '3.5 – 4.5', cefr: 'A2–B1' },
  demon: { nameVn: 'Ma Đại Lục', bandRange: '4.5 – 5.5', cefr: 'B1–B2' },
  millis: { nameVn: 'Thánh Quốc Millis', bandRange: '5.5 – 6.5', cefr: 'B2' },
  ranoa: { nameVn: 'Học Viện Ranoa', bandRange: '6.5 – 7.5', cefr: 'B2–C1' },
  begaritt: { nameVn: 'Mê Cung Begaritt', bandRange: '7.5 – 8.0', cefr: 'C1' },
  orsted: { nameVn: 'Long Thần Orsted', bandRange: '8.0 – 8.5', cefr: 'C1–C2' },
};

const SKILL_DISPLAY: { key: IeltsSkill; labelVn: string; colorClass: string }[] = [
  { key: 'listening', labelVn: 'Listening (Nghe hiểu)', colorClass: 'from-sky-500 to-cyan-400' },
  { key: 'speaking', labelVn: 'Speaking (Vô Niệm Chú)', colorClass: 'from-emerald-500 to-teal-400' },
  { key: 'reading', labelVn: 'Reading (Đọc học thuật)', colorClass: 'from-indigo-500 to-blue-400' },
  { key: 'writing', labelVn: 'Writing (Rèn Ma Lực)', colorClass: 'from-amber-500 to-orange-400' },
  { key: 'vocabulary', labelVn: 'Vocabulary (Từ vựng)', colorClass: 'from-teal-500 to-lime-400' },
  { key: 'grammar', labelVn: 'Grammar (Ngữ pháp)', colorClass: 'from-violet-500 to-purple-400' },
];

const CEFR_ROADMAP: {
  arcId: ArcId;
  bandMin: number;
  bandMax: number;
  cefr: string;
  titleVn: string;
  milestoneVn: string;
}[] = [
  {
    arcId: 'buena',
    bandMin: 0.0,
    bandMax: 3.5,
    cefr: 'A1–A2',
    titleVn: 'Arc 1: Làng Buena — Khai Mở Ma Pháp',
    milestoneVn: 'Nền tảng phát âm IPA, thì hiện tại đơn, từ vựng sinh hoạt cốt lõi.',
  },
  {
    arcId: 'roa',
    bandMin: 3.5,
    bandMax: 4.5,
    cefr: 'A2–B1',
    titleVn: 'Arc 2: Thành Roa — Gia Sư Quý Tộc',
    milestoneVn: 'Quá khứ đơn, câu nhượng bộ Although/Despite, nghe hiểu bẫy phủ định.',
  },
  {
    arcId: 'demon',
    bandMin: 4.5,
    bandMax: 5.5,
    cefr: 'B1–B2',
    titleVn: 'Arc 3: Ma Đại Lục — Sinh Tồn Dead End',
    milestoneVn: 'Mệnh đề quan hệ, thể bị động, đọc hiểu suy luận & giọng Anh-Úc.',
  },
  {
    arcId: 'millis',
    bandMin: 5.5,
    bandMax: 6.5,
    cefr: 'B2',
    titleVn: 'Arc 4: Thánh Quốc Millis & Đại Lâm',
    milestoneVn: 'Điều kiện loại 3, viết đoạn thân bài IELTS có liên kết học thuật.',
  },
  {
    arcId: 'ranoa',
    bandMin: 6.5,
    bandMax: 7.5,
    cefr: 'B2–C1',
    titleVn: 'Arc 5: Học Viện Ma Thuật Ranoa',
    milestoneVn: 'Mệnh đề phân từ, nghe bài giảng học thuật Part 4, collocation C1.',
  },
  {
    arcId: 'begaritt',
    bandMin: 7.5,
    bandMax: 8.0,
    cefr: 'C1',
    titleVn: 'Arc 6: Mê Cung Begaritt — Cửu Đầu Hydra',
    milestoneVn: 'Đảo ngữ phủ định (Not only... did), lập luận phân tích sắc bén.',
  },
  {
    arcId: 'orsted',
    bandMin: 8.0,
    bandMax: 8.5,
    cefr: 'C1–C2',
    titleVn: 'Arc 7: Bước Ngoặt 4 — Long Thần Orsted',
    milestoneVn: 'Câu chẻ, giả định đảo ngữ C2, từ vựng tinh hoa Band 8.5 toàn diện.',
  },
];

function getCefrFromBand(band: number): string {
  if (band < 3.0) return 'A1 (Sơ cấp)';
  if (band < 4.0) return 'A2 (Cơ bản)';
  if (band < 5.5) return 'B1 (Trung cấp)';
  if (band < 7.0) return 'B2 (Trung cao cấp)';
  if (band < 8.5) return 'C1 (Cao cấp)';
  return 'C2 (Thành thạo)';
}

export const GrimoireModal: React.FC<GrimoireModalProps> = ({
  srsCards,
  skillScores,
  estimatedBand,
  audioEnabled,
  onReviewCard,
  onUnlockVocab,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<GrimoireTab>('srs');
  const [isFlipped, setIsFlipped] = useState(false);
  const [againOffset, setAgainOffset] = useState(0);

  // Dictionary filters
  const [selectedArc, setSelectedArc] = useState<ArcId | 'all'>('all');
  const [bandFilter, setBandFilter] = useState<'all' | 'low' | 'mid' | 'high'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const dueCards = useMemo(
    () => getDueCards(srsCards, VOCAB_DATABASE),
    [srsCards],
  );
  const stats = useMemo(
    () => getMasteryStats(srsCards, VOCAB_DATABASE),
    [srsCards],
  );

  const currentCard: VocabEntry | undefined =
    dueCards.length > 0 ? dueCards[againOffset % dueCards.length] : undefined;

  const filteredVocab = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VOCAB_DATABASE.filter((entry) => {
      if (selectedArc !== 'all' && entry.arcId !== selectedArc) return false;
      if (bandFilter === 'low' && entry.ieltsBand > 4.5) return false;
      if (bandFilter === 'mid' && (entry.ieltsBand <= 4.5 || entry.ieltsBand > 6.5)) {
        return false;
      }
      if (bandFilter === 'high' && entry.ieltsBand <= 6.5) return false;
      if (!q) return true;
      return (
        entry.word.toLowerCase().includes(q) ||
        entry.vn.toLowerCase().includes(q) ||
        entry.synonyms.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [selectedArc, bandFilter, searchQuery]);

  const handleSrsAnswer = (result: SrsReviewResult) => {
    if (!currentCard) return;
    playSfx(result === 'again' ? 'click' : 'spell', audioEnabled);
    onReviewCard(currentCard.id, result);
    setIsFlipped(false);
    if (result === 'again') {
      setAgainOffset((prev) => prev + 1);
    } else {
      setAgainOffset(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-5">
      <div className="relative flex w-full max-w-5xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-slate-900/95 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-amber-300">
                Ma Pháp Thư Ngôn Ngữ • Grimoire IELTS
              </h2>
              <p className="text-xs text-slate-400">
                Đã mở {stats.unlockedCount}/{stats.totalVocab} từ • Thành thạo{' '}
                {stats.masteredCount} từ ({stats.masteryPercent}%) • Cần ôn:{' '}
                <span className="text-sky-300 font-semibold">{stats.dueCount}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
            aria-label="Đóng Ma Pháp Thư"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 bg-slate-950/70 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              playSfx('click', audioEnabled);
              setActiveTab('srs');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'srs'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Layers className="h-4 w-4" />
            Ôn Tập SRS (Ma Pháp Thư)
            {stats.dueCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  activeTab === 'srs'
                    ? 'bg-slate-950 text-amber-300'
                    : 'bg-sky-500/25 text-sky-300'
                }`}
              >
                {stats.dueCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click', audioEnabled);
              setActiveTab('roadmap');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'roadmap'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Compass className="h-4 w-4" />
            Lộ Trình 0.0 → 8.5 IELTS
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click', audioEnabled);
              setActiveTab('dictionary');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              activeTab === 'dictionary'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'border border-slate-700/80 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Từ Điển 7 Lục Địa ({VOCAB_DATABASE.length})
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* TAB 1: SM-2 SRS FLASHCARDS */}
          {activeTab === 'srs' && (
            <div className="mx-auto max-w-2xl space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">Đến hạn hôm nay</div>
                  <div className="mt-0.5 text-lg font-bold text-sky-300">
                    {stats.dueCount}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">Đang học</div>
                  <div className="mt-0.5 text-lg font-bold text-amber-300">
                    {stats.learningCount}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">Đã thành thạo</div>
                  <div className="mt-0.5 text-lg font-bold text-emerald-300">
                    {stats.masteredCount}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="text-[11px] text-slate-400">Tỉ lệ thông thạo</div>
                  <div className="mt-0.5 text-lg font-bold text-violet-300">
                    {stats.masteryPercent}%
                  </div>
                </div>
              </div>

              {currentCard ? (
                <div className="space-y-4">
                  {/* Flashcard Container */}
                  <div
                    onClick={() => setIsFlipped((f) => !f)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsFlipped((f) => !f);
                      }
                    }}
                    className="group relative min-h-[270px] cursor-pointer rounded-2xl border border-amber-400/35 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/40 p-6 shadow-xl transition hover:border-amber-400/70 flex flex-col justify-between"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-xs font-semibold text-amber-200">
                        {ARC_LABELS[currentCard.arcId].nameVn} • Band{' '}
                        {currentCard.ieltsBand.toFixed(1)} ({currentCard.cefr})
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakText(currentCard.word, { lang: 'en-GB' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Nghe phát âm
                      </button>
                    </div>

                    {!isFlipped ? (
                      <div className="my-auto py-6 text-center space-y-2">
                        <div className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-white">
                          {currentCard.word}
                        </div>
                        <div className="flex items-center justify-center gap-2 text-sm text-slate-300">
                          <span className="font-mono-code text-sky-300">
                            {currentCard.ipa}
                          </span>
                          <span className="text-slate-500">•</span>
                          <span className="italic text-amber-300">
                            ({currentCard.pos})
                          </span>
                        </div>
                        <p className="pt-4 text-xs text-slate-400 flex items-center justify-center gap-1.5">
                          <RotateCw className="h-3.5 w-3.5" />
                          Nhấn vào thẻ để lật xem nghĩa & ví dụ Mushoku Tensei
                        </p>
                      </div>
                    ) : (
                      <div className="my-auto py-3 space-y-3 text-left">
                        <div className="border-b border-slate-800 pb-2">
                          <div className="text-xs uppercase tracking-wider text-slate-400">
                            Nghĩa tiếng Việt
                          </div>
                          <div className="text-xl font-bold text-emerald-300">
                            {currentCard.vn}
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-sky-300">
                              Ví dụ ngữ cảnh:
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                speakText(currentCard.exampleEn, { lang: 'en-GB' });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline cursor-pointer"
                            >
                              <Volume2 className="h-3 w-3" /> Nghe câu
                            </button>
                          </div>
                          <p className="text-sm text-slate-100">
                            {currentCard.exampleEn}
                          </p>
                          <p className="text-xs text-slate-400">
                            {currentCard.exampleVn}
                          </p>
                        </div>

                        {currentCard.synonyms.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-slate-400">Từ đồng nghĩa:</span>
                            {currentCard.synonyms.map((syn) => (
                              <span
                                key={syn}
                                className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-200"
                              >
                                {syn}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        Số lần lặp: {srsCards[currentCard.id]?.repetitions ?? 0} • Hệ số EF:{' '}
                        {(srsCards[currentCard.id]?.easeFactor ?? 2.5).toFixed(2)}
                      </span>
                      <span>
                        Chu kỳ hiện tại: {srsCards[currentCard.id]?.intervalDays ?? 0} ngày
                      </span>
                    </div>
                  </div>

                  {/* SM-2 Review Buttons */}
                  {isFlipped ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSrsAnswer('again')}
                        className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-center transition hover:bg-rose-500/25 cursor-pointer"
                      >
                        <div className="text-sm font-bold text-rose-300">Quên (Again)</div>
                        <div className="text-[11px] text-rose-200/70">Ôn lại ngay</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSrsAnswer('hard')}
                        className="rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-2.5 text-center transition hover:bg-orange-500/25 cursor-pointer"
                      >
                        <div className="text-sm font-bold text-orange-300">Khó (Hard)</div>
                        <div className="text-[11px] text-orange-200/70">Rút ngắn chu kỳ</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSrsAnswer('good')}
                        className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2.5 text-center transition hover:bg-sky-500/25 cursor-pointer"
                      >
                        <div className="text-sm font-bold text-sky-300">Nhớ (Good)</div>
                        <div className="text-[11px] text-sky-200/70">Chuẩn SM-2</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSrsAnswer('easy')}
                        className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-center transition hover:bg-emerald-500/25 cursor-pointer"
                      >
                        <div className="text-sm font-bold text-emerald-300">Quá Dễ (Easy)</div>
                        <div className="text-[11px] text-emerald-200/70">Tăng nhanh chu kỳ</div>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                    >
                      Lật Thẻ Kiểm Tra Đáp Án
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-8 text-center space-y-3">
                  <Sparkles className="mx-auto h-10 w-10 text-emerald-300" />
                  <h3 className="font-display text-xl font-bold text-emerald-200">
                    {stats.unlockedCount === 0
                      ? 'Ma Pháp Thư chưa có thẻ từ vựng nào!'
                      : 'Hoàn thành xuất sắc toàn bộ thẻ đến hạn hôm nay!'}
                  </h3>
                  <p className="text-sm text-slate-300">
                    Hãy khám phá <strong>Từ Điển 7 Lục Địa</strong> để nạp thêm từ vựng IELTS mới vào bộ nhớ lặp lại ngắt quãng SM-2.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dictionary')}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4" />
                    Mở Từ Điển 7 Lục Địa
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: 0.0 -> 8.5 IELTS ROADMAP */}
          {activeTab === 'roadmap' && (
            <div className="space-y-6">
              {/* Overall Band Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-slate-900 to-sky-500/15 p-5">
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    Năng lực IELTS ước tính hiện tại
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-4xl font-bold text-white">
                      Band {estimatedBand.toFixed(1)}
                    </span>
                    <span className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-200">
                      CEFR: {getCefrFromBand(estimatedBand)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Award className="h-5 w-5 text-amber-300" />
                  <span>Mục tiêu tối thượng: Band 8.5 (Long Thần Orsted)</span>
                </div>
              </div>

              {/* 6 Skill Progress Bars */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-slate-100">
                  Biểu Đồ 6 Kỹ Năng IELTS Cốt Lõi
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SKILL_DISPLAY.map((item) => {
                    const score = skillScores[item.key] ?? 2.0;
                    const pct = Math.min(100, Math.max(5, Math.round((score / 8.5) * 100)));
                    return (
                      <div key={item.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-200">
                            {item.labelVn}
                          </span>
                          <span className="font-mono-code font-bold text-amber-300">
                            {score.toFixed(1)} / 8.5
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${item.colorClass} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 7-Arc CEFR Progression */}
              <div className="space-y-3">
                <h3 className="font-display text-base font-bold text-slate-100">
                  Lộ Trình 7 Chương Nhập Vai (0.0 → 8.5)
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {CEFR_ROADMAP.map((stage) => {
                    const cleared = estimatedBand >= stage.bandMax;
                    const current =
                      estimatedBand >= stage.bandMin && estimatedBand < stage.bandMax;
                    return (
                      <div
                        key={stage.arcId}
                        className={`rounded-xl border p-4 transition ${
                          current
                            ? 'border-amber-400/70 bg-amber-500/10'
                            : cleared
                              ? 'border-emerald-500/40 bg-emerald-950/15'
                              : 'border-slate-800 bg-slate-950/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-semibold text-sm text-slate-100">
                            {stage.titleVn}
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono-code text-sky-300">
                              {stage.cefr} • Band {stage.bandMin.toFixed(1)}–
                              {stage.bandMax.toFixed(1)}
                            </span>
                            {current && (
                              <span className="rounded-md bg-amber-500 px-2 py-0.5 font-bold text-slate-950">
                                Hiện tại
                              </span>
                            )}
                            {cleared && (
                              <span className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 font-semibold text-emerald-300">
                                Đạt chuẩn
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-400">
                          {stage.milestoneVn}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 7-CONTINENT DICTIONARY */}
          {activeTab === 'dictionary' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm từ tiếng Anh, nghĩa Việt hoặc từ đồng nghĩa..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <select
                  value={selectedArc}
                  onChange={(e) => setSelectedArc(e.target.value as ArcId | 'all')}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
                >
                  <option value="all">Tất cả 7 Lục Địa</option>
                  {(Object.keys(ARC_LABELS) as ArcId[]).map((arcId) => (
                    <option key={arcId} value={arcId}>
                      {ARC_LABELS[arcId].nameVn} ({ARC_LABELS[arcId].bandRange})
                    </option>
                  ))}
                </select>

                <select
                  value={bandFilter}
                  onChange={(e) =>
                    setBandFilter(e.target.value as 'all' | 'low' | 'mid' | 'high')
                  }
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
                >
                  <option value="all">Mọi Band (2.0–8.5)</option>
                  <option value="low">Nền tảng (Band 2.0–4.5)</option>
                  <option value="mid">Trung cấp (Band 5.0–6.5)</option>
                  <option value="high">Cao cấp (Band 7.0–8.5)</option>
                </select>
              </div>

              <div className="text-xs text-slate-400">
                Hiển thị <strong className="text-amber-300">{filteredVocab.length}</strong>{' '}
                / {VOCAB_DATABASE.length} mục từ vựng chuẩn IELTS.
              </div>

              {/* Vocab Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredVocab.map((entry) => {
                  const card = srsCards[entry.id];
                  const isMastered = Boolean(
                    card && card.repetitions >= 2 && card.intervalDays >= 6,
                  );

                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/75 p-4 space-y-2.5 hover:border-slate-700 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-white">
                              {entry.word}
                            </span>
                            <span className="font-mono-code text-xs text-sky-300">
                              {entry.ipa}
                            </span>
                            <span className="text-xs italic text-amber-300">
                              ({entry.pos})
                            </span>
                          </div>
                          <div className="mt-0.5 text-sm font-medium text-emerald-300">
                            {entry.vn}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                            {entry.ieltsBand.toFixed(1)} • {entry.cefr}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              playSfx('click', audioEnabled);
                              speakText(entry.word, { lang: 'en-GB' });
                            }}
                            className="rounded-lg border border-sky-500/35 bg-sky-500/15 p-1.5 text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                            aria-label={`Nghe phát âm ${entry.word}`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-900/90 p-2.5 text-xs space-y-1">
                        <p className="text-slate-200">{entry.exampleEn}</p>
                        <p className="text-slate-400">{entry.exampleVn}</p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-400">
                          {ARC_LABELS[entry.arcId].nameVn} • Đồng nghĩa:{' '}
                          <span className="text-slate-300">
                            {entry.synonyms.join(', ')}
                          </span>
                        </span>

                        {card ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                              isMastered
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            {isMastered ? 'Đã thành thạo' : 'Đã có trong SRS'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              playSfx('click', audioEnabled);
                              onUnlockVocab(entry.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            Thêm vào SRS
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
