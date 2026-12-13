import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Gift,
  Heart,
  Lock,
  MessageCircle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { getPortrait } from '../data/portraits';
import { playSfx, speakText, stopSpeaking } from '../engine/voiceEngine';
import { useGameStore } from '../store/gameStore';
import type { NpcCharacter, NpcDialogueBranch, StoryDialogueLine } from '../types/game';

interface CharacterInteractModalProps {
  npc: NpcCharacter;
  onClose: () => void;
}

export const CharacterInteractModal: React.FC<CharacterInteractModalProps> = ({
  npc,
  onClose,
}) => {
  const { state, interactWithNpc, giftNpcWithDust } = useGameStore();
  const [selectedBranch, setSelectedBranch] = useState<NpcDialogueBranch | null>(null);
  const [activeLnLine, setActiveLnLine] = useState<StoryDialogueLine | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const affinity = state.npcAffinity[npc.id] ?? 0;
  const affinityLv = Math.min(5, Math.floor(affinity / 20) + 1);
  const isLnUnlocked = affinityLv >= 3 || affinity >= 40;
  const portraitSrc = getPortrait(npc.id);

  useEffect(() => {
    if (state.audioEnabled) {
      speakText(npc.greetingEn, npc.voiceProfile, state.voiceRate);
    }
    return () => {
      stopSpeaking();
    };
  }, [npc, state.audioEnabled, state.voiceRate]);

  const handleSelectBranch = (branch: NpcDialogueBranch) => {
    setSelectedBranch(branch);
    setActiveLnLine(null);
    interactWithNpc(npc.id, branch.affinityGain, branch.expGain);
    playSfx('click', state.audioEnabled);
    if (state.audioEnabled) {
      speakText(branch.npcReplyEn, npc.voiceProfile, state.voiceRate);
    }
    setFeedbackMsg(`+${branch.affinityGain} Độ Thân Mật • +${branch.expGain} EXP`);
  };

  const handleGiftDust = () => {
    const res = giftNpcWithDust(npc.id, 10, 20);
    if (res.ok) {
      playSfx('levelup', state.audioEnabled);
      setFeedbackMsg('Đã tặng 10 ✨ Bụi Tinh Tú! (+20 Điểm Thân Mật / +1 Cấp)');
    } else {
      playSfx('hit', state.audioEnabled);
      setFeedbackMsg(res.error ?? 'Không thể tặng quà.');
    }
  };

  const handlePlayLnLine = (line: StoryDialogueLine) => {
    if (!isLnUnlocked) return;
    setActiveLnLine(line);
    setSelectedBranch(null);
    playSfx('spell', state.audioEnabled);
    if (state.audioEnabled) {
      speakText(line.en, line.voiceProfile, state.voiceRate);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950/50 to-slate-950 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Heart className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-200">
                Phòng Tâm Sự & Luyện Tiếng Anh — {npc.name}
              </h2>
              <p className="text-xs text-slate-400">{npc.titleVn}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-400 transition hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Visual Novel Split Stage */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left Stage: Portrait & Affinity & Greeting */}
          <div className="relative flex flex-col justify-between border-b border-slate-800 bg-gradient-to-b from-indigo-950/40 via-slate-900 to-slate-950 p-5 lg:col-span-5 lg:border-b-0 lg:border-r">
            {/* Affinity Meter */}
            <div className="rounded-2xl border border-rose-400/30 bg-slate-950/75 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-200">
                  Thân Mật Lv.{affinityLv}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((lv) => (
                    <Heart
                      key={lv}
                      className={`h-3.5 w-3.5 ${
                        lv <= affinityLv
                          ? 'fill-rose-400 text-rose-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                  <span className="ml-1.5 font-mono-code text-[11px] text-slate-300">
                    {affinity}/100
                  </span>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${affinity}%` }}
                />
              </div>
              <div className="mt-2.5 rounded-xl border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200">
                Chuyên môn IELTS: {npc.specialtyVn}
              </div>
            </div>

            {/* Large Anime Portrait */}
            <div className="my-4 flex flex-col items-center">
              <div className="animate-vn-breathe relative h-64 w-52 overflow-hidden rounded-2xl border-2 border-amber-400/50 bg-slate-900 shadow-[0_0_35px_rgba(245,158,11,0.2)]">
                {portraitSrc ? (
                  <img
                    src={portraitSrc}
                    alt={npc.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-amber-600/30 via-indigo-900 to-slate-950">
                    <span className="font-display text-5xl font-extrabold text-amber-200">
                      {npc.name.slice(0, 1)}
                    </span>
                    <span className="mt-2 text-xs font-semibold text-slate-300">
                      {npc.name}
                    </span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 to-transparent" />
                <div className="absolute bottom-2 inset-x-3 text-center">
                  <span className="font-display text-sm font-bold text-amber-200 drop-shadow">
                    {npc.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Voiced Greeting Box */}
            <div className="rounded-2xl border border-amber-400/30 bg-slate-950/85 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Lời Chào Lồng Tiếng ({npc.voiceProfile.lang})
                </span>
                <button
                  type="button"
                  onClick={() => speakText(npc.greetingEn, npc.voiceProfile, state.voiceRate)}
                  className="flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Nghe Lại
                </button>
              </div>
              <p className="mt-2 text-xs font-medium leading-relaxed text-slate-100">
                “{npc.greetingEn}”
              </p>
              <p className="mt-1 text-[11px] italic text-slate-400">{npc.greetingVn}</p>
            </div>
          </div>

          {/* Right Panel: Dialogue Branches, Gift, LN Secrets */}
          <div className="flex flex-col gap-4 p-5 lg:col-span-7">
            {feedbackMsg && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200">
                {feedbackMsg}
              </div>
            )}

            {/* Active Dialogue or LN Line Exchange */}
            {selectedBranch && (
              <div className="rounded-2xl border border-sky-400/40 bg-gradient-to-br from-sky-950/50 to-slate-900 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Hội Thoại Đang Luyện • {selectedBranch.topicVn}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(selectedBranch.npcReplyEn, npc.voiceProfile, state.voiceRate)
                    }
                    className="flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Nghe NPC
                  </button>
                </div>

                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/70 p-2.5">
                    <span className="font-bold text-amber-300">Bạn: </span>
                    <span className="text-slate-100">{selectedBranch.playerPromptEn}</span>
                    <p className="mt-0.5 text-[11px] italic text-slate-400">
                      {selectedBranch.playerPromptVn}
                    </p>
                  </div>

                  <div className="rounded-xl border border-sky-500/30 bg-slate-950/90 p-2.5">
                    <span className="font-bold text-sky-300">{npc.name}: </span>
                    <span className="text-slate-100">{selectedBranch.npcReplyEn}</span>
                    <p className="mt-0.5 text-[11px] italic text-slate-400">
                      {selectedBranch.npcReplyVn}
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                    {selectedBranch.ieltsTipVn}
                  </div>
                </div>
              </div>
            )}

            {activeLnLine && (
              <div className="rounded-2xl border border-purple-400/50 bg-gradient-to-br from-purple-950/60 to-slate-900 p-4">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-gradient-to-r from-amber-400 to-purple-400 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                    LN NGOẠI TRUYỆN LỒNG TIẾNG
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(activeLnLine.en, activeLnLine.voiceProfile, state.voiceRate)
                    }
                    className="flex items-center gap-1 rounded-lg bg-purple-500/25 px-2.5 py-1 text-[11px] font-bold text-purple-200 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Phát Lại
                  </button>
                </div>
                <p className="mt-2.5 text-sm font-semibold leading-relaxed text-slate-100">
                  “{activeLnLine.en}”
                </p>
                <p className="mt-1 text-xs italic text-slate-300">{activeLnLine.vn}</p>
              </div>
            )}

            {/* Section 1: Dialogue Branches */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                <MessageCircle className="h-4 w-4 text-sky-400" />
                <span>Trò Chuyện Luyện Tiếng Anh</span>
              </div>
              <div className="mt-2.5 space-y-2">
                {npc.dialogueBranches.map((branch) => {
                  const isCurrent = selectedBranch?.id === branch.id;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => handleSelectBranch(branch)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                        isCurrent
                          ? 'border-sky-400 bg-sky-500/15'
                          : 'border-slate-800 bg-slate-900/80 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-100">{branch.topicVn}</p>
                        <p className="truncate text-[11px] text-slate-400">
                          “{branch.playerPromptEn}”
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-300">
                        +{branch.affinityGain} ❤️ • +{branch.expGain} EXP
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Gift Starlight Dust */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-400/35 bg-purple-950/20 p-3.5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-purple-200">
                  <Gift className="h-4 w-4 text-purple-300" />
                  <span>Tặng Quà / Bồi Dưỡng Thân Mật</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Dùng 10 ✨ Bụi Tinh Tú (hiện có: {state.starlightDust} ✨) để tăng +20 điểm Thân Mật (+1 Cấp)
                </p>
              </div>
              <button
                type="button"
                onClick={handleGiftDust}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Tặng 10 ✨
              </button>
            </div>

            {/* Section 3: Light Novel Secret Lines */}
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <BookOpen className="h-4 w-4 text-amber-400" />
                  <span>Ngoại Truyện Light Novel Lồng Tiếng</span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    isLnUnlocked
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isLnUnlocked ? 'Đã Mở Khóa (Lv.3+)' : 'Mở Khóa Tại Thân Mật Lv.3 (40/100)'}
                </span>
              </div>

              <div className="mt-2.5 space-y-2">
                {npc.lnSecretLines.map((line, idx) => (
                  <button
                    key={line.id}
                    type="button"
                    disabled={!isLnUnlocked}
                    onClick={() => handlePlayLnLine(line)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      isLnUnlocked
                        ? 'border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 cursor-pointer'
                        : 'border-slate-800 bg-slate-900/50 opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-amber-200">
                        Bí Mật #{idx + 1}: {line.speakerTitle}
                      </p>
                      <p className="truncate text-[11px] text-slate-300">
                        {isLnUnlocked
                          ? line.en
                          : 'Nâng độ thân mật lên Lv.3 để mở khóa đoạn Light Novel lồng tiếng này...'}
                      </p>
                    </div>
                    {isLnUnlocked ? (
                      <Volume2 className="h-4 w-4 shrink-0 text-amber-300" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
