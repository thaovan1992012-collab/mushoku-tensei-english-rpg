import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Flame,
  Heart,
  HelpCircle,
  Mic,
  MicOff,
  PenTool,
  Shield,
  Sparkles,
  Square,
  Swords,
  Trophy,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { evaluateIeltsWriting, type WritingEvalResult } from '../engine/ieltsScorer';
import {
  computeSpeechSimilarity,
  playSfx,
  speakText,
  startSpeechRecognition,
  stopSpeaking,
} from '../engine/voiceEngine';
import type {
  BattleQuestion,
  EnemyBoss,
  IeltsSkill,
  SpellType,
} from '../types/game';

interface BattleLearningModalProps {
  boss: EnemyBoss;
  audioEnabled: boolean;
  voiceRate: number;
  onTriggerSpell: (type: SpellType) => void;
  onQuestionResult: (
    skill: IeltsSkill,
    correct: boolean,
    targetBand: number,
  ) => void;
  onVictory: (boss: EnemyBoss) => void;
  onClose: () => void;
}

const SKILL_META: Record<
  IeltsSkill,
  { labelVn: string; badgeClass: string; spellName: string; spellType: SpellType }
> = {
  listening: {
    labelVn: 'Listening • Nghe Hiểu',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
    spellName: 'Water Ball (Thủy Cầu Thuật)',
    spellType: 'water_ball',
  },
  speaking: {
    labelVn: 'Speaking • Vô Niệm Chú',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    spellName: 'Stone Cannon (Thạch Pháo)',
    spellType: 'stone_cannon',
  },
  reading: {
    labelVn: 'Reading • Đọc Học Thuật',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
    spellName: 'Quagmire (Đầm Lầy Ma Pháp)',
    spellType: 'quagmire',
  },
  grammar: {
    labelVn: 'Grammar • Ngữ Pháp Chiến',
    badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-400/40',
    spellName: 'Cumulonimbus (Lôi Vân Đế Vương)',
    spellType: 'cumulonimbus',
  },
  writing: {
    labelVn: 'Writing • Rèn Ma Lực',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    spellName: 'Sword of Light (Quang Kiếm)',
    spellType: 'sword_of_light',
  },
  vocabulary: {
    labelVn: 'Vocabulary • Từ Vựng',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-400/40',
    spellName: 'Water Ball',
    spellType: 'water_ball',
  },
};

const ACCENT_LABELS: Record<'en-GB' | 'en-US' | 'en-AU', string> = {
  'en-GB': 'Anh - Anh (UK)',
  'en-US': 'Anh - Mỹ (US)',
  'en-AU': 'Anh - Úc (AU)',
};

export const BattleLearningModal: React.FC<BattleLearningModalProps> = ({
  boss,
  audioEnabled,
  voiceRate,
  onTriggerSpell,
  onQuestionResult,
  onVictory,
  onClose,
}) => {
  const [questionQueue, setQuestionQueue] = useState<BattleQuestion[]>(() => [
    ...boss.questions,
  ]);
  const [qIndex, setQIndex] = useState(0);
  const [bossHp, setBossHp] = useState(boss.maxHp);
  const [playerHp, setPlayerHp] = useState(100);
  const [playerMana, setPlayerMana] = useState(100);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredTotal, setAnsweredTotal] = useState(0);

  // Per-turn answer states
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [turnResolved, setTurnResolved] = useState(false);
  const [turnPassed, setTurnPassed] = useState(false);
  const [combatLog, setCombatLog] = useState<string>(
    `${boss.titleVn} (Band ${boss.bandTarget.toFixed(1)}) đã xuất hiện! Hãy vận dụng Anh ngữ để Vô Niệm Chú!`,
  );

  // Speaking states
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [manualSpeechInput, setManualSpeechInput] = useState('');
  const [speechAccuracy, setSpeechAccuracy] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);

  // Listening transcript reveal
  const [showAudioTranscript, setShowAudioTranscript] = useState(false);

  // Writing states
  const [writingDraft, setWritingDraft] = useState('');
  const [writingEval, setWritingEval] = useState<WritingEvalResult | null>(null);
  const [showModelAnswer, setShowModelAnswer] = useState(false);

  const currentQuestion = questionQueue[qIndex];
  const isVictory = bossHp <= 0;
  const isDefeated = playerHp <= 0 && bossHp > 0;

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopMicRef.current?.();
    };
  }, []);

  const streakMultiplier = useMemo(() => {
    return Number((1 + Math.min(4, streak) * 0.25).toFixed(2));
  }, [streak]);

  const draftWordCount = useMemo(() => {
    const words = writingDraft.trim().match(/[a-zA-Z]+/g);
    return words ? words.length : 0;
  }, [writingDraft]);

  const resetTurnInputs = () => {
    stopSpeaking();
    stopMicRef.current?.();
    stopMicRef.current = null;
    setIsListeningMic(false);
    setSelectedIdx(null);
    setTurnResolved(false);
    setTurnPassed(false);
    setSpokenText('');
    setManualSpeechInput('');
    setSpeechAccuracy(null);
    setMicError(null);
    setShowAudioTranscript(false);
    setWritingDraft('');
    setWritingEval(null);
    setShowModelAnswer(false);
  };

  const applyTurnOutcome = (passed: boolean, customLog?: string) => {
    if (!currentQuestion || turnResolved) return;
    setTurnResolved(true);
    setTurnPassed(passed);
    setAnsweredTotal((prev) => prev + 1);
    onQuestionResult(currentQuestion.skill, passed, currentQuestion.ieltsBand);

    if (passed) {
      const nextStreak = streak + 1;
      const mult = 1 + Math.min(4, streak) * 0.25;
      const baseDmg = Math.ceil(boss.maxHp / boss.questions.length);
      const bonusDmg = Math.round(baseDmg * mult * 0.25);
      const totalDmg = baseDmg + bonusDmg;
      const nextBossHp = Math.max(0, bossHp - totalDmg);

      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      setCorrectCount((c) => c + 1);
      setBossHp(nextBossHp);
      setPlayerMana((m) => Math.min(100, m + 15));

      const meta = SKILL_META[currentQuestion.skill];
      const spellToCast: SpellType =
        nextStreak >= 3 ? 'sword_of_light' : meta.spellType;
      onTriggerSpell(spellToCast);
      playSfx(nextBossHp <= 0 ? 'victory' : 'spell', audioEnabled);

      setCombatLog(
        customLog ??
          `Vô Niệm Chú thành công! Tung ${meta.spellName} (x${mult.toFixed(2)}) gây ${totalDmg} sát thương lên ${boss.titleVn}!`,
      );
    } else {
      const enemyDmg = 20;
      const nextPlayerHp = Math.max(0, playerHp - enemyDmg);
      setStreak(0);
      setPlayerHp(nextPlayerHp);
      setPlayerMana((m) => Math.max(0, m - 15));
      // Đưa câu sai xuống cuối hàng đợi để người chơi có cơ hội phục thù nếu Boss chưa gục
      setQuestionQueue((prev) => [...prev, currentQuestion]);

      onTriggerSpell('boss_hit');
      playSfx('hit', audioEnabled);

      setCombatLog(
        customLog ??
          `${boss.titleVn} phản công! Bạn mất ${enemyDmg} HP và chuỗi Silent Casting bị ngắt.`,
      );
    }
  };

  const handleSelectMcq = (idx: number) => {
    if (turnResolved || !currentQuestion) return;
    setSelectedIdx(idx);
    const passed = idx === currentQuestion.correctIndex;
    applyTurnOutcome(passed);
  };

  const handleSpeakAudio = (rateScale = 1) => {
    if (!currentQuestion?.audioText) return;
    playSfx('click', audioEnabled);
    speakText(
      currentQuestion.audioText,
      {
        lang: currentQuestion.accent ?? 'en-GB',
        rate: 1.0,
        pitch: 1.0,
      },
      voiceRate * rateScale,
    );
  };

  const handleToggleMic = () => {
    if (!currentQuestion?.targetSpeechText || turnResolved) return;
    if (isListeningMic) {
      stopMicRef.current?.();
      stopMicRef.current = null;
      setIsListeningMic(false);
      return;
    }

    setMicError(null);
    setIsListeningMic(true);
    playSfx('click', audioEnabled);

    const stopFn = startSpeechRecognition(
      (transcript) => {
        setIsListeningMic(false);
        setSpokenText(transcript);
        const sim = computeSpeechSimilarity(
          transcript,
          currentQuestion.targetSpeechText ?? '',
        );
        setSpeechAccuracy(sim);
        const passed = sim >= 65;
        applyTurnOutcome(
          passed,
          passed
            ? `Khẩu quyết chính xác ${sim}%! Ma lực cộng hưởng cực mạnh!`
            : `Độ chuẩn xác phát âm đạt ${sim}% (cần tối thiểu 65%). Hãy thử đọc rõ từng âm tiết hơn.`,
        );
      },
      (errMsg) => {
        setIsListeningMic(false);
        setMicError(errMsg);
      },
    );
    stopMicRef.current = stopFn;
  };

  const handleSubmitTypedSpeech = () => {
    if (!currentQuestion?.targetSpeechText || turnResolved) return;
    const trimmed = manualSpeechInput.trim();
    if (!trimmed) return;
    setSpokenText(trimmed);
    const sim = computeSpeechSimilarity(trimmed, currentQuestion.targetSpeechText);
    setSpeechAccuracy(sim);
    const passed = sim >= 75;
    applyTurnOutcome(
      passed,
      passed
        ? `Khẩu quyết chính xác ${sim}%! Vô Niệm Chú thành công!`
        : `Khẩu quyết mới đạt ${sim}% (chế độ gõ cần ≥ 75%). Hãy kiểm tra lại chính tả.`,
    );
  };

  const handleEvaluateWriting = () => {
    if (!currentQuestion || turnResolved) return;
    const result = evaluateIeltsWriting(
      writingDraft,
      currentQuestion.ieltsBand,
      currentQuestion.writingKeywords ?? [],
      currentQuestion.writingMinWords ?? 25,
    );
    setWritingEval(result);
    const passingBand = Math.max(3.5, currentQuestion.ieltsBand - 1.0);
    const passed = result.overallBand >= passingBand;
    applyTurnOutcome(
      passed,
      passed
        ? `Rèn Ma Lực đạt IELTS Writing Band ${result.overallBand.toFixed(1)}! Quang Kiếm chém tan phòng thủ của Boss!`
        : `Bài viết đạt Band ${result.overallBand.toFixed(1)} (cần tối thiểu ${passingBand.toFixed(1)} để xuyên giáp Boss).`,
    );
  };

  const handleNextQuestion = () => {
    playSfx('click', audioEnabled);
    if (qIndex + 1 < questionQueue.length) {
      setQIndex((prev) => prev + 1);
      resetTurnInputs();
    }
  };

  const handleRetryBattle = () => {
    playSfx('click', audioEnabled);
    setQuestionQueue([...boss.questions]);
    setQIndex(0);
    setBossHp(boss.maxHp);
    setPlayerHp(100);
    setPlayerMana(100);
    setStreak(0);
    resetTurnInputs();
    setCombatLog(`Tái đấu với ${boss.titleVn}! Lần này hãy giữ vững nhịp ma lực!`);
  };

  const bossHpPct = Math.max(0, Math.round((bossHp / boss.maxHp) * 100));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl border border-amber-500/35 bg-slate-900/95 shadow-2xl shadow-amber-950/40 overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Top Combat Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-amber-300">
                  {boss.titleVn}
                </h2>
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                  IELTS Band {boss.bandTarget.toFixed(1)}
                </span>
              </div>
              <p className="text-xs text-slate-400">{boss.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-300">
              <Flame className="h-4 w-4" />
              <span>Silent Casting x{streakMultiplier.toFixed(2)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
              aria-label="Đóng trận chiến"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* HP & Mana Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-slate-800/80 bg-slate-950/60 px-5 py-3">
          {/* Boss HP */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-rose-300 flex items-center gap-1">
                <Shield className="h-3.5 w-3.5" /> Sinh lực Boss
              </span>
              <span className="font-mono-code text-rose-200">
                {bossHp} / {boss.maxHp} HP ({bossHpPct}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-orange-400 transition-all duration-500"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>
          </div>

          {/* Player HP & Mana */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-300 flex items-center gap-1">
                  <Heart className="h-3.5 w-3.5" /> HP Rudeus
                </span>
                <span className="font-mono-code text-emerald-200">{playerHp}/100</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-teal-400 transition-all duration-500"
                  style={{ width: `${playerHp}%` }}
                />
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-sky-300 flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5" /> Ma Lực (Mana)
                </span>
                <span className="font-mono-code text-sky-200">{playerMana}/100</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 transition-all duration-500"
                  style={{ width: `${playerMana}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Combat Log Banner */}
        <div className="border-b border-slate-800/80 bg-slate-900/70 px-5 py-2 text-xs text-slate-300 flex items-center justify-between gap-2">
          <span className="truncate">{combatLog}</span>
          <span className="shrink-0 font-mono-code text-slate-400">
            Lượt {Math.min(qIndex + 1, questionQueue.length)} / {questionQueue.length}
          </span>
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {isVictory ? (
            <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-500/15 via-slate-900 to-slate-950 p-6 text-center space-y-4 animate-summon-reveal">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-400/50 text-amber-300">
                <Trophy className="h-9 w-9" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-amber-300">
                  CHIẾN THẮNG! ĐÃ HẠ GỤC {boss.titleVn.toUpperCase()}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Kỹ năng Anh ngữ và Vô Niệm Chú của bạn đã áp đảo hoàn toàn đối thủ Band{' '}
                  {boss.bandTarget.toFixed(1)}.
                </p>
              </div>

              <div className="mx-auto grid max-w-lg grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3">
                  <div className="text-xs text-slate-400">Độ chính xác</div>
                  <div className="mt-1 font-bold text-emerald-300">
                    {answeredTotal > 0
                      ? Math.round((correctCount / answeredTotal) * 100)
                      : 100}
                    %
                  </div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3">
                  <div className="text-xs text-slate-400">Chuỗi Max</div>
                  <div className="mt-1 font-bold text-orange-300">{maxStreak} đòn</div>
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3">
                  <div className="text-xs text-slate-400">Phần thưởng</div>
                  <div className="mt-1 font-bold text-amber-300">
                    +{boss.rewardExp} EXP • +{boss.rewardDiamonds} 💎
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playSfx('victory', audioEnabled);
                  onVictory(boss);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3 font-semibold text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-110 transition cursor-pointer"
              >
                <Sparkles className="h-5 w-5" />
                Nhận Thưởng & Tiếp Tục Hành Trình
              </button>
            </div>
          ) : isDefeated ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/20 p-6 text-center space-y-4">
              <XCircle className="mx-auto h-12 w-12 text-rose-400" />
              <h3 className="font-display text-xl font-bold text-rose-300">
                Ma lực đã cạn kiệt!
              </h3>
              <p className="text-sm text-slate-300">
                Đừng nản lòng—ngay cả Rudeus cũng phải luyện tập nhiều lần trước khi làm chủ Vô Niệm Chú.
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={handleRetryBattle}
                  className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                >
                  Hồi Phục Mana & Đấu Lại
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                >
                  Rút Lui Về Thành
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            <div className="space-y-4">
              {/* Skill & Band Pill */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${SKILL_META[currentQuestion.skill].badgeClass}`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {SKILL_META[currentQuestion.skill].labelVn}
                </span>
                <span className="text-xs font-medium text-slate-400">
                  Mục tiêu câu hỏi: Band {currentQuestion.ieltsBand.toFixed(1)} • Chiêu thức:{' '}
                  <strong className="text-sky-300">
                    {SKILL_META[currentQuestion.skill].spellName}
                  </strong>
                </span>
              </div>

              {/* Prompts */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-950/70 p-4 space-y-1.5">
                <p className="text-base font-semibold text-slate-100">
                  {currentQuestion.promptEn}
                </p>
                <p className="text-sm text-amber-300/90">{currentQuestion.promptVn}</p>
              </div>

              {/* LISTENING PLAYER */}
              {currentQuestion.skill === 'listening' && currentQuestion.audioText && (
                <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                      Giọng đọc: {ACCENT_LABELS[currentQuestion.accent ?? 'en-GB']}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpeakAudio(1.0)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" />
                        Nghe chuẩn (1.0x)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpeakAudio(0.85)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Nghe chậm (0.85x)
                      </button>
                      <button
                        type="button"
                        onClick={() => stopSpeaking()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 cursor-pointer"
                      >
                        <Square className="h-3 w-3" />
                        Dừng
                      </button>
                    </div>
                  </div>

                  {turnResolved && (
                    <div className="pt-2 border-t border-sky-500/20">
                      <button
                        type="button"
                        onClick={() => setShowAudioTranscript((v) => !v)}
                        className="text-xs font-medium text-sky-300 underline hover:text-sky-200 cursor-pointer"
                      >
                        {showAudioTranscript
                          ? 'Ẩn lời thoại (Transcript)'
                          : 'Xem lời thoại chi tiết (Transcript)'}
                      </button>
                      {showAudioTranscript && (
                        <p className="mt-2 rounded-lg bg-slate-900/90 p-3 text-xs italic text-slate-300 leading-relaxed">
                          “{currentQuestion.audioText}”
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* READING PASSAGE */}
              {currentQuestion.skill === 'reading' && currentQuestion.passageEn && (
                <div className="rounded-xl border border-indigo-400/30 bg-indigo-950/20 p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    <BookOpen className="h-3.5 w-3.5" /> Đoạn văn IELTS Reading
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {currentQuestion.passageEn}
                  </p>
                </div>
              )}

              {/* MCQ OPTIONS (Listening / Reading / Grammar / Vocabulary) */}
              {currentQuestion.options && currentQuestion.options.length > 0 && (
                <div className="grid grid-cols-1 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const isCorrectOpt = idx === currentQuestion.correctIndex;
                    const isSelected = idx === selectedIdx;

                    let btnStyle =
                      'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-amber-400/50 hover:bg-slate-800';
                    if (turnResolved) {
                      if (isCorrectOpt) {
                        btnStyle =
                          'border-emerald-400 bg-emerald-500/20 text-emerald-200';
                      } else if (isSelected && !isCorrectOpt) {
                        btnStyle = 'border-rose-500 bg-rose-500/20 text-rose-200';
                      } else {
                        btnStyle =
                          'border-slate-800 bg-slate-900/50 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={turnResolved}
                        onClick={() => handleSelectMcq(idx)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${btnStyle} ${turnResolved ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-950/70 font-mono-code text-xs text-amber-300">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </div>
                        {turnResolved && isCorrectOpt && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                        {turnResolved && isSelected && !isCorrectOpt && (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* SPEAKING: SILENT CASTING */}
              {currentQuestion.skill === 'speaking' &&
                currentQuestion.targetSpeechText && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                        Khẩu quyết Silent Casting cần đọc
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speakText(
                            currentQuestion.targetSpeechText ?? '',
                            { lang: 'en-GB' },
                            voiceRate * 0.92,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Nghe phát âm mẫu
                      </button>
                    </div>

                    <p className="rounded-lg bg-slate-950/80 border border-emerald-500/25 px-4 py-3 text-base font-semibold text-emerald-100 leading-relaxed">
                      “{currentQuestion.targetSpeechText}”
                    </p>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={turnResolved}
                        onClick={handleToggleMic}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                          isListeningMic
                            ? 'bg-rose-500 text-white animate-pulse cursor-pointer'
                            : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        {isListeningMic ? (
                          <>
                            <MicOff className="h-4 w-4" />
                            Đang thu âm... (Nhấn để dừng)
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" />
                            Bấm Micro để Vô Niệm Chú
                          </>
                        )}
                      </button>

                      {speechAccuracy !== null && (
                        <span
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                            speechAccuracy >= 65
                              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                              : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                          }`}
                        >
                          Độ khớp phát âm: {speechAccuracy}%
                        </span>
                      )}
                    </div>

                    {spokenText && (
                      <div className="rounded-lg bg-slate-900/90 px-3 py-2 text-xs text-slate-300">
                        <span className="text-slate-400">Bạn vừa đọc: </span>“{spokenText}”
                      </div>
                    )}

                    {micError && (
                      <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                        {micError}
                      </p>
                    )}

                    {/* Manual fallback if no microphone */}
                    {!turnResolved && (
                      <div className="pt-2 border-t border-emerald-500/20 space-y-2">
                        <label className="block text-xs text-slate-400">
                          Không có Micro? Gõ lại chính xác khẩu quyết để thi triển:
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={manualSpeechInput}
                            onChange={(e) => setManualSpeechInput(e.target.value)}
                            placeholder="Nhập câu tiếng Anh ở trên..."
                            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSubmitTypedSpeech}
                            disabled={!manualSpeechInput.trim()}
                            className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40 cursor-pointer"
                          >
                            Niệm Chú
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              {/* WRITING: MANA FORGING */}
              {currentQuestion.skill === 'writing' && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/15 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                      <PenTool className="h-3.5 w-3.5" /> Rèn Ma Lực Viết Học Thuật
                    </span>
                    <span
                      className={`font-mono-code ${
                        draftWordCount >= (currentQuestion.writingMinWords ?? 25)
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                      }`}
                    >
                      Số từ: {draftWordCount} / {currentQuestion.writingMinWords ?? 25} từ tối thiểu
                    </span>
                  </div>

                  {/* Required Keywords */}
                  {currentQuestion.writingKeywords &&
                    currentQuestion.writingKeywords.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-slate-400 mr-1">
                          Từ khóa gợi ý:
                        </span>
                        {currentQuestion.writingKeywords.map((kw) => {
                          const used = new RegExp(`\\b${kw}`, 'i').test(writingDraft);
                          return (
                            <span
                              key={kw}
                              className={`rounded-md border px-2 py-0.5 text-xs font-medium transition ${
                                used
                                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                                  : 'border-slate-700 bg-slate-900 text-slate-300'
                              }`}
                            >
                              {kw}
                            </span>
                          );
                        })}
                      </div>
                    )}

                  <textarea
                    rows={4}
                    disabled={turnResolved}
                    value={writingDraft}
                    onChange={(e) => setWritingDraft(e.target.value)}
                    placeholder="Viết đoạn văn tiếng Anh của bạn tại đây (sử dụng từ nối như however, furthermore, consequently...)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/90 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-80"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {!turnResolved && (
                      <button
                        type="button"
                        onClick={handleEvaluateWriting}
                        disabled={draftWordCount < 3}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-40 transition cursor-pointer"
                      >
                        <Sparkles className="h-4 w-4" />
                        Rèn Ma Lực & Chấm Band IELTS
                      </button>
                    )}

                    {currentQuestion.modelAnswerBand85 && (
                      <button
                        type="button"
                        onClick={() => setShowModelAnswer((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        {showModelAnswer ? 'Ẩn Bài Mẫu Band 8.5' : 'Xem Bài Mẫu Band 8.5'}
                      </button>
                    )}
                  </div>

                  {/* Writing Evaluation Report */}
                  {writingEval && (
                    <div className="rounded-xl border border-slate-700 bg-slate-900/95 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                        <span className="text-sm font-bold text-amber-300">
                          Báo Cáo Chấm Điểm IELTS Writing
                        </span>
                        <span className="rounded-lg bg-amber-500/20 border border-amber-400/50 px-3 py-1 font-mono-code text-sm font-bold text-amber-200">
                          Overall Band {writingEval.overallBand.toFixed(1)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                        <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                          <div className="text-slate-400">Task Response</div>
                          <div className="mt-0.5 font-bold text-sky-300">
                            {writingEval.taskResponse.toFixed(1)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                          <div className="text-slate-400">Coherence</div>
                          <div className="mt-0.5 font-bold text-emerald-300">
                            {writingEval.coherence.toFixed(1)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                          <div className="text-slate-400">Lexical</div>
                          <div className="mt-0.5 font-bold text-violet-300">
                            {writingEval.lexicalResource.toFixed(1)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                          <div className="text-slate-400">Grammar</div>
                          <div className="mt-0.5 font-bold text-amber-300">
                            {writingEval.grammarRange.toFixed(1)}
                          </div>
                        </div>
                      </div>

                      {writingEval.strengthsVn.length > 0 && (
                        <ul className="space-y-1 text-xs text-emerald-300">
                          {writingEval.strengthsVn.map((s) => (
                            <li key={s}>✓ {s}</li>
                          ))}
                        </ul>
                      )}
                      {writingEval.feedbackVn.length > 0 && (
                        <ul className="space-y-1 text-xs text-amber-200/90">
                          {writingEval.feedbackVn.map((f) => (
                            <li key={f}>• {f}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Band 8.5 Model Answer */}
                  {showModelAnswer && currentQuestion.modelAnswerBand85 && (
                    <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/20 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-300">
                          Bài Mẫu Tham Khảo (Band 8.5)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakText(
                              currentQuestion.modelAnswerBand85 ?? '',
                              { lang: 'en-GB' },
                              voiceRate,
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Nghe bài mẫu
                        </button>
                      </div>
                      <p className="text-sm italic leading-relaxed text-slate-200">
                        “{currentQuestion.modelAnswerBand85}”
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* TURN EXPLANATION + NEXT BUTTON */}
              {turnResolved && (
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    turnPassed
                      ? 'border-emerald-500/40 bg-emerald-950/25'
                      : 'border-rose-500/40 bg-rose-950/25'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {turnPassed ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                    )}
                    <div className="space-y-1 text-sm">
                      <div className="font-bold text-slate-100">
                        {turnPassed
                          ? 'Chuẩn xác! Ma lực cộng hưởng thành công!'
                          : 'Chưa chính xác — Boss đã tung đòn phản công!'}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300">
                        <strong className="text-amber-300">Giải thích IELTS: </strong>
                        {currentQuestion.explanationVn}
                      </p>
                    </div>
                  </div>

                  {bossHp > 0 && playerHp > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                      >
                        <Swords className="h-4 w-4" />
                        Tiếp Chiêu Kế Tiếp
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
