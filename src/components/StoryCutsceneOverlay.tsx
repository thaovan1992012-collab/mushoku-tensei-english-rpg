import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Menu,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VOCAB_DATABASE } from '../data/ieltsCurriculum';
import { getPortrait } from '../data/portraits';
import { ARC_META, STORY_CHAPTERS } from '../data/storyArcs';
import { playSfx, speakText, stopSpeaking } from '../engine/voiceEngine';
import { useGameStore } from '../store/gameStore';
import type { StoryChapter, VocabEntry } from '../types/game';

interface StoryCutsceneOverlayProps {
  initialChapterId?: string;
  onClose: () => void;
}

type ChapterFilter = 'all' | 'anime' | 'ln';

const LEFT_SIDE_SPEAKERS = new Set(['rudeus', 'paul', 'zanoba']);

function findVocabMatch(rawWord: string): VocabEntry | undefined {
  const clean = rawWord.toLowerCase().replace(/[^a-z-]/g, '');
  if (!clean) return undefined;
  const exact = VOCAB_DATABASE.find((v) => v.word.toLowerCase() === clean);
  if (exact) return exact;
  if (clean.length >= 4) {
    return VOCAB_DATABASE.find(
      (v) =>
        v.word.toLowerCase().startsWith(clean.slice(0, 4)) ||
        clean.startsWith(v.word.toLowerCase().slice(0, 4))
    );
  }
  return undefined;
}

function getInitialChapter(currentArc: string, initialChapterId?: string): StoryChapter {
  if (initialChapterId) {
    const found = STORY_CHAPTERS.find((c) => c.id === initialChapterId);
    if (found) return found;
  }
  return (
    STORY_CHAPTERS.find((c) => c.arcId === currentArc) ?? STORY_CHAPTERS[0]
  );
}

export const StoryCutsceneOverlay: React.FC<StoryCutsceneOverlayProps> = ({
  initialChapterId,
  onClose,
}) => {
  const { state, completeChapter, unlockVocab } = useGameStore();

  const [filter, setFilter] = useState<ChapterFilter>('all');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedChapter, setSelectedChapter] = useState<StoryChapter>(() =>
    getInitialChapter(state.currentArc, initialChapterId)
  );
  const [lineIndex, setLineIndex] = useState(0);
  const [typedCount, setTypedCount] = useState(0);
  const [autoVoice, setAutoVoice] = useState(true);
  const [showVn, setShowVn] = useState(true);
  const [chapterRewarded, setChapterRewarded] = useState(false);

  const [leftSpeakerId, setLeftSpeakerId] = useState<string>('rudeus');
  const [rightSpeakerId, setRightSpeakerId] = useState<string>('roxy');

  const [inspectedWord, setInspectedWord] = useState<{
    word: string;
    vocab?: VocabEntry;
  } | null>(null);

  const filteredChapters = useMemo(() => {
    return STORY_CHAPTERS.filter((ch) => {
      if (filter === 'anime') return !ch.isLightNovelExclusive;
      if (filter === 'ln') return ch.isLightNovelExclusive;
      return true;
    });
  }, [filter]);

  const currentLine = selectedChapter.lines[lineIndex] ?? selectedChapter.lines[0];
  const isLastLine = lineIndex >= selectedChapter.lines.length - 1;
  const fullText = currentLine?.en ?? '';
  const isTyping = typedCount < fullText.length;

  // Track left / right portraits for Visual Novel stage
  useEffect(() => {
    if (!currentLine) return;
    const sp = currentLine.speakerId.toLowerCase();
    if (sp === 'narrator' || sp === 'system') return;
    if (LEFT_SIDE_SPEAKERS.has(sp)) {
      setLeftSpeakerId(sp);
    } else {
      setRightSpeakerId(sp);
    }
  }, [currentLine]);

  // Typewriter effect
  useEffect(() => {
    setTypedCount(0);
    setInspectedWord(null);
    if (!fullText) return;

    const timer = window.setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [selectedChapter.id, lineIndex, fullText]);

  // Auto-voice playback per line
  useEffect(() => {
    if (autoVoice && state.audioEnabled && currentLine) {
      speakText(currentLine.en, currentLine.voiceProfile, state.voiceRate);
    }
    return () => {
      stopSpeaking();
    };
  }, [autoVoice, state.audioEnabled, state.voiceRate, currentLine]);

  const handleSelectChapter = (ch: StoryChapter) => {
    setSelectedChapter(ch);
    setLineIndex(0);
    setChapterRewarded(false);
    setInspectedWord(null);
    playSfx('click', state.audioEnabled);
  };

  const handleAdvance = () => {
    if (isTyping) {
      setTypedCount(fullText.length);
      return;
    }
    if (!isLastLine) {
      setLineIndex((i) => i + 1);
      playSfx('click', state.audioEnabled);
    } else {
      completeChapter(
        selectedChapter.id,
        selectedChapter.rewardDiamonds,
        selectedChapter.rewardExp,
        selectedChapter.unlockVocabIds
      );
      setChapterRewarded(true);
      playSfx('victory', state.audioEnabled);
    }
  };

  const handleClickWord = (rawToken: string) => {
    const clean = rawToken.replace(/^[^a-zA-Z0-9'-]+|[^a-zA-Z0-9'-]+$/g, '');
    if (!clean) return;
    const vocab = findVocabMatch(clean);
    setInspectedWord({ word: clean, vocab });
    if (state.audioEnabled) {
      speakText(vocab?.word ?? clean, currentLine.voiceProfile, state.voiceRate);
    }
  };

  const speakerKey = currentLine?.speakerId.toLowerCase() ?? '';
  const isNarrator = speakerKey === 'narrator' || speakerKey === 'system';
  const activeSide: 'left' | 'right' | 'center' = isNarrator
    ? 'center'
    : LEFT_SIDE_SPEAKERS.has(speakerKey)
      ? 'left'
      : 'right';

  const leftPortrait = getPortrait(leftSpeakerId);
  const rightPortrait = getPortrait(rightSpeakerId);
  const highlightSet = useMemo(
    () => new Set((currentLine?.highlightWords ?? []).map((w) => w.toLowerCase())),
    [currentLine]
  );

  const visibleText = fullText.slice(0, typedCount);
  const tokens = visibleText.split(/(\s+)/);

  const alreadyCompleted = state.completedChapterIds.includes(selectedChapter.id);

  return (
    <div className="fixed inset-0 z-40 flex bg-slate-950/75 backdrop-blur-sm">
      {/* Chapter Selector Drawer */}
      {sidebarOpen && (
        <aside className="flex h-full w-80 shrink-0 flex-col border-r border-amber-500/25 bg-slate-950/95 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-amber-400" />
              <span className="font-display text-sm font-bold text-amber-200">
                Biên Niên Sử Chuyển Sinh
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          {/* Filter Pills */}
          <div className="grid grid-cols-3 gap-1.5 border-b border-slate-800 p-2.5">
            {(
              [
                { id: 'all', label: 'Tất Cả' },
                { id: 'anime', label: 'Anime Chính' },
                { id: 'ln', label: 'LN Lồng Tiếng' },
              ] as { id: ChapterFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  filter === tab.id
                    ? tab.id === 'ln'
                      ? 'bg-gradient-to-r from-amber-400 to-purple-500 text-slate-950'
                      : 'bg-sky-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Chapter List */}
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {filteredChapters.map((ch) => {
              const isSelected = ch.id === selectedChapter.id;
              const done = state.completedChapterIds.includes(ch.id);
              const arc = ARC_META[ch.arcId];
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectChapter(ch)}
                  className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                    isSelected
                      ? ch.isLightNovelExclusive
                        ? 'border-purple-400 bg-gradient-to-br from-purple-950/70 to-amber-950/40'
                        : 'border-sky-400 bg-sky-950/50'
                      : 'border-slate-800 bg-slate-900/75 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                        ch.isLightNovelExclusive
                          ? 'bg-gradient-to-r from-amber-400 to-purple-400 text-slate-950'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {ch.isLightNovelExclusive ? 'LN Lồng Tiếng' : ch.episodeTag}
                    </span>
                    {done && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-slate-100">{ch.titleVn}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {arc.order}. {arc.nameVn} • {ch.bandRange}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Visual Novel Stage */}
      <div className="relative flex flex-1 flex-col justify-between overflow-hidden">
        {/* Decorative Rune & Sparkle Ambient */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(56,189,248,0.12),transparent_60%)]" />

        {/* Top Header Overlay */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-slate-950/80 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-amber-400 cursor-pointer"
              >
                <Menu className="h-4 w-4" /> Danh Sách Chương
              </button>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                    selectedChapter.isLightNovelExclusive
                      ? 'bg-gradient-to-r from-amber-400 to-purple-400 text-slate-950'
                      : 'bg-sky-500/25 text-sky-200'
                  }`}
                >
                  {selectedChapter.isLightNovelExclusive
                    ? '✦ LIGHT NOVEL NGOẠI TRUYỆN LỒNG TIẾNG'
                    : selectedChapter.episodeTag}
                </span>
                <span className="text-xs font-bold text-amber-300">
                  Band {selectedChapter.bandRange}
                </span>
              </div>
              <h2 className="font-display text-sm font-bold text-white sm:text-base">
                {selectedChapter.titleVn} —{' '}
                <span className="text-slate-300">{selectedChapter.titleEn}</span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoVoice((v) => !v)}
              className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                autoVoice
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {autoVoice ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>Auto Voice</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVn((v) => !v)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              {showVn ? 'Ẩn Dịch VN' : 'Hiện Dịch VN'}
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Character Portraits Stage */}
        <div className="relative flex flex-1 items-end justify-between px-4 pt-4 sm:px-12">
          {/* Left Character */}
          <div
            className={`relative transition-all duration-500 ${
              activeSide === 'left'
                ? 'scale-105 opacity-100 z-10'
                : activeSide === 'right'
                  ? 'scale-95 opacity-45 grayscale-[30%]'
                  : 'scale-95 opacity-60'
            }`}
          >
            <div className="animate-vn-breathe h-52 w-36 overflow-hidden rounded-t-3xl border-2 border-b-0 border-amber-400/40 bg-slate-900/90 shadow-[0_0_40px_rgba(56,189,248,0.2)] sm:h-72 sm:w-52">
              {leftPortrait ? (
                <img
                  src={leftPortrait}
                  alt={leftSpeakerId}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-sky-800 to-slate-950 font-display text-4xl font-bold text-sky-200">
                  {leftSpeakerId.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
            </div>
          </div>

          {/* Interactive Word Dictionary Floating Card */}
          {inspectedWord && (
            <div className="z-30 mx-2 mb-6 w-full max-w-sm rounded-2xl border border-amber-400/60 bg-slate-950/95 p-4 shadow-[0_16px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-extrabold text-amber-300">
                      {inspectedWord.vocab?.word ?? inspectedWord.word}
                    </span>
                    {inspectedWord.vocab && (
                      <span className="font-mono-code text-xs text-sky-300">
                        {inspectedWord.vocab.ipa}
                      </span>
                    )}
                  </div>
                  {inspectedWord.vocab ? (
                    <p className="mt-1 text-xs font-semibold text-emerald-300">
                      ({inspectedWord.vocab.pos}) {inspectedWord.vocab.vn} • Band{' '}
                      {inspectedWord.vocab.ieltsBand}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-300">
                      Từ vựng trong ngữ cảnh câu thoại (đã phát âm chuẩn).
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedWord(null)}
                  className="rounded-lg p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {inspectedWord.vocab && (
                <>
                  <p className="mt-2 rounded-xl border border-slate-800 bg-slate-900/90 p-2 text-[11px] text-slate-200">
                    “{inspectedWord.vocab.exampleEn}”
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (inspectedWord.vocab) {
                        unlockVocab([inspectedWord.vocab.id]);
                        playSfx('levelup', state.audioEnabled);
                      }
                    }}
                    disabled={Boolean(state.srsCards[inspectedWord.vocab.id])}
                    className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                      state.srsCards[inspectedWord.vocab.id]
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white hover:brightness-110 cursor-pointer'
                    }`}
                  >
                    {state.srsCards[inspectedWord.vocab.id] ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Đã Lưu Trong Ma Pháp Thư
                      </>
                    ) : (
                      <>
                        <BookMarked className="h-3.5 w-3.5" /> Lưu vào Ma Pháp Thư (SRS)
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Right Character */}
          <div
            className={`relative transition-all duration-500 ${
              activeSide === 'right'
                ? 'scale-105 opacity-100 z-10'
                : activeSide === 'left'
                  ? 'scale-95 opacity-45 grayscale-[30%]'
                  : 'scale-95 opacity-60'
            }`}
          >
            <div className="animate-vn-breathe h-52 w-36 overflow-hidden rounded-t-3xl border-2 border-b-0 border-purple-400/40 bg-slate-900/90 shadow-[0_0_40px_rgba(168,85,247,0.2)] sm:h-72 sm:w-52">
              {rightPortrait ? (
                <img
                  src={rightPortrait}
                  alt={rightSpeakerId}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-purple-800 to-slate-950 font-display text-4xl font-bold text-purple-200">
                  {rightSpeakerId.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
            </div>
          </div>
        </div>

        {/* Bottom Visual Novel Dialogue Box */}
        <div className="relative z-20 mx-auto w-full max-w-5xl px-4 pb-5">
          <div className="rounded-2xl border border-amber-400/45 bg-gradient-to-b from-slate-900/95 to-slate-950/98 p-5 shadow-[0_-10px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            {/* Speaker Nameplate + Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl border border-amber-400/60 bg-gradient-to-r from-amber-500/25 to-orange-500/20 px-3.5 py-1 font-display text-sm font-extrabold text-amber-200">
                  {currentLine.speakerName}
                </span>
                <span className="text-xs font-medium text-slate-400">
                  {currentLine.speakerTitle}
                </span>
                {currentLine.isLightNovelBonus && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/25 px-2.5 py-0.5 text-[10px] font-bold text-purple-200 border border-purple-400/40">
                    <Sparkles className="h-3 w-3" /> LN Exclusive
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-code text-xs text-slate-400">
                  Thoại {lineIndex + 1} / {selectedChapter.lines.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakText(currentLine.en, currentLine.voiceProfile, state.voiceRate)
                  }
                  className="flex items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Nghe Lại
                </button>
              </div>
            </div>

            {/* English Typewriter Text with Clickable Words */}
            <div
              onClick={() => {
                if (isTyping) setTypedCount(fullText.length);
              }}
              className="mt-3.5 min-h-[56px] text-base font-medium leading-relaxed text-slate-50 sm:text-lg"
            >
              {tokens.map((tok, idx) => {
                if (/^\s+$/.test(tok)) return <span key={idx}>{tok}</span>;
                const clean = tok.toLowerCase().replace(/[^a-z-]/g, '');
                const isHighlighted = highlightSet.has(clean);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClickWord(tok);
                    }}
                    className={`inline rounded px-0.5 transition cursor-pointer hover:bg-amber-400/25 hover:text-amber-200 ${
                      isHighlighted
                        ? 'font-bold text-amber-300 underline decoration-amber-400/60 underline-offset-4'
                        : ''
                    }`}
                  >
                    {tok}
                  </button>
                );
              })}
              {isTyping && (
                <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-amber-300 align-middle" />
              )}
            </div>

            {/* Vietnamese Subtitle */}
            {showVn && (
              <p className="mt-2 text-xs italic leading-relaxed text-slate-300 sm:text-sm">
                {currentLine.vn}
              </p>
            )}

            {/* Highlighted Vocab Quick Pills + Navigation */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Từ khóa (bấm để tra & lưu SRS):</span>
                {(currentLine.highlightWords ?? []).map((hw) => {
                  const match = findVocabMatch(hw);
                  const saved = match ? Boolean(state.srsCards[match.id]) : false;
                  return (
                    <button
                      key={hw}
                      type="button"
                      onClick={() => handleClickWord(hw)}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                        saved
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                          : 'border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/25'
                      }`}
                    >
                      {hw} {saved ? '✓' : ''}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {lineIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setLineIndex((i) => Math.max(0, i - 1))}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
                  >
                    Câu Trước
                  </button>
                )}

                {chapterRewarded ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Hoàn Thành! +{selectedChapter.rewardDiamonds} 💎 & +{selectedChapter.rewardExp} EXP
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleAdvance}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 cursor-pointer"
                  >
                    {isTyping ? (
                      <span>Hiện Hết Câu</span>
                    ) : isLastLine ? (
                      <>
                        <Diamond className="h-3.5 w-3.5" />
                        <span>
                          {alreadyCompleted
                            ? 'Hoàn Thành Ôn Tập (+20% Thưởng)'
                            : `Hoàn Thành Chương (+${selectedChapter.rewardDiamonds} 💎)`}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Tiếp Tục</span>
                        <ChevronRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
