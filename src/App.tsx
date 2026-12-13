import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Flame,
  GraduationCap,
  Heart,
  Play,
  Shirt,
  Sparkles,
  Swords,
  Wand2,
} from 'lucide-react';
import { AdminOwnerModal } from './components/AdminOwnerModal';
import { BattleLearningModal } from './components/BattleLearningModal';
import { CharacterInteractModal } from './components/CharacterInteractModal';
import { DiamondShopModal } from './components/DiamondShopModal';
import { GachaShopModal } from './components/GachaShopModal';
import { GameCanvas3D } from './components/GameCanvas3D';
import { GrimoireModal } from './components/GrimoireModal';
import { NavbarHUD, type ActiveModalType } from './components/NavbarHUD';
import { PlacementTestModal } from './components/PlacementTestModal';
import { StoryCutsceneOverlay } from './components/StoryCutsceneOverlay';
import { WardrobeModal } from './components/WardrobeModal';
import { NPC_CHARACTERS } from './data/characters';
import { GACHA_ITEMS } from './data/gachaCatalog';
import { ARC_BOSSES } from './data/ieltsCurriculum';
import { ARC_META, STORY_CHAPTERS } from './data/storyArcs';
import { playSfx, toggleAmbientBgm } from './engine/voiceEngine';
import { useGameStore } from './store/gameStore';
import type {
  Character3DAppearance,
  EnemyBoss,
  NpcCharacter,
  SpellType,
  SpellVfxEvent,
} from './types/game';

const FALLBACK_APPEARANCE: Character3DAppearance = {
  primaryColor: 0x3b82f6,
  secondaryColor: 0xf8fafc,
  hairColor: 0x92400e,
  skinColor: 0xfde2c8,
  hatStyle: 'none',
  weaponStyle: 'wooden_staff',
  scale: 0.96,
};

const SPLASH_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 19 + 7) % 94}%`,
  top: `${(i * 23 + 11) % 86}%`,
  size: i % 3 === 0 ? 'h-2 w-2' : 'h-1.5 w-1.5',
  delay: `${(i * 0.35).toFixed(2)}s`,
  duration: `${(3.2 + (i % 4) * 0.7).toFixed(1)}s`,
}));

export function App() {
  const {
    state,
    setArc,
    defeatBoss,
    reviewSrsCard,
    unlockVocab,
    setPlacementResult,
    recordQuestionAttempt,
    updateAudioSettings,
  } = useGameStore();

  const [enteredWorld, setEnteredWorld] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [storyChapterId, setStoryChapterId] = useState<string | undefined>(undefined);
  const [selectedNpc, setSelectedNpc] = useState<NpcCharacter | null>(null);
  const [battleBoss, setBattleBoss] = useState<EnemyBoss | null>(null);
  const [spellEvent, setSpellEvent] = useState<SpellVfxEvent | null>(null);
  const [questExpanded, setQuestExpanded] = useState(true);

  const currentArcMeta = ARC_META[state.currentArc];

  const arcNpcs = useMemo(
    () => NPC_CHARACTERS.filter((n) => n.arcId === state.currentArc),
    [state.currentArc]
  );

  const arcBoss = useMemo(
    () => ARC_BOSSES.find((b) => b.arcId === state.currentArc),
    [state.currentArc]
  );

  const arcChapters = useMemo(
    () => STORY_CHAPTERS.filter((c) => c.arcId === state.currentArc),
    [state.currentArc]
  );

  const equippedChar = useMemo(
    () => GACHA_ITEMS.find((i) => i.id === state.equippedCharacterId),
    [state.equippedCharacterId]
  );
  const equippedPet = useMemo(
    () => GACHA_ITEMS.find((i) => i.id === state.equippedPetId),
    [state.equippedPetId]
  );
  const equippedWeapon = useMemo(
    () => GACHA_ITEMS.find((i) => i.id === state.equippedWeaponId),
    [state.equippedWeaponId]
  );

  const playerAppearance = equippedChar?.appearance ?? FALLBACK_APPEARANCE;
  const playerWeapon = equippedWeapon?.weaponStyle ?? playerAppearance.weaponStyle;
  const petAppearance = equippedPet?.petAppearance;

  // Sync Ambient BGM once player has entered world
  useEffect(() => {
    if (!enteredWorld) return;
    toggleAmbientBgm(state.audioEnabled && state.bgmEnabled);
  }, [enteredWorld, state.audioEnabled, state.bgmEnabled]);

  const handleToggleAudio = useCallback(() => {
    const next = !(state.audioEnabled && state.bgmEnabled);
    updateAudioSettings({ audioEnabled: next, bgmEnabled: next });
    toggleAmbientBgm(next);
    if (next) {
      playSfx('click', true);
    }
  }, [state.audioEnabled, state.bgmEnabled, updateAudioSettings]);

  const triggerSpell = useCallback(
    (type: SpellType) => {
      setSpellEvent({
        id: `vfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        targetPosition: arcBoss?.position ?? [0, 1.4, -10],
      });
    },
    [arcBoss]
  );

  const handleEnterWorld = (openPlacement = false) => {
    setEnteredWorld(true);
    playSfx('spell', state.audioEnabled);
    if (state.audioEnabled && state.bgmEnabled) {
      toggleAmbientBgm(true);
    }
    if (openPlacement) {
      setActiveModal('placement');
    }
  };

  const openStoryChapter = (chapterId?: string) => {
    setStoryChapterId(chapterId);
    setActiveModal('story');
    playSfx('click', state.audioEnabled);
  };

  if (!enteredWorld) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#060913] px-4 py-8">
        {/* Background Splash with Ken Burns */}
        <img
          src="./assets/hero-splash.jpg"
          alt="Mushoku English 3D RPG"
          className="animate-ken-burns pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050811] via-[#070b18]/75 to-[#050811]/70" />

        {/* Floating Mana Particles */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {SPLASH_PARTICLES.map((p) => (
            <span
              key={p.id}
              className={`animate-float-slow absolute rounded-full bg-sky-300/70 blur-[1px] ${p.size}`}
              style={{
                left: p.left,
                top: p.top,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}
        </div>

        {/* Center Hero Card */}
        <div className="relative z-10 w-full max-w-3xl rounded-3xl border border-amber-400/35 bg-slate-950/80 p-6 text-center shadow-[0_30px_100px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-10">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-sky-400/45 bg-sky-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-sky-200">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Isekai 3D Learning RPG • Lộ Trình A1 → C2</span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight text-transparent bg-gradient-to-r from-amber-200 via-white to-sky-300 bg-clip-text drop-shadow sm:text-5xl">
            Mushoku English 3D RPG
          </h1>
          <p className="mt-2 font-display text-base font-bold text-amber-300 sm:text-xl">
            Thất Nghiệp Chuyển Sinh: 0.0 → 8.5 IELTS
          </p>

          <p className="mx-auto mt-4 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            Khám phá 7 thế giới 3D từ Làng Buena đến Long Thần Orsted. Thi triển Ma Pháp Vô Niệm bằng
            giọng nói tiếng Anh thật, đọc Anime & Light Novel lồng tiếng bản ngữ, ôn tập Flashcard
            SRS và chinh phục toàn diện 4 kỹ năng IELTS!
          </p>

          {/* Feature Pills */}
          <div className="mt-6 grid grid-cols-2 gap-2.5 text-left text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div className="font-bold text-sky-300">7 Thế Giới 3D</div>
              <div className="mt-0.5 text-[11px] text-slate-400">Three.js Bloom & Spell VFX</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div className="font-bold text-amber-300">Anime + LN Voice</div>
              <div className="mt-0.5 text-[11px] text-slate-400">14 chương lồng tiếng UK/US/AU</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div className="font-bold text-emerald-300">0.0 → 8.5 IELTS</div>
              <div className="mt-0.5 text-[11px] text-slate-400">Chấm Speaking & Writing</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
              <div className="font-bold text-purple-300">Gacha & Tủ Đồ 3D</div>
              <div className="mt-0.5 text-[11px] text-slate-400">Skin, Pet & Pháp Trượng</div>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => handleEnterWorld(false)}
              className="animate-gold-glow flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 px-7 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl transition hover:brightness-110 sm:w-auto cursor-pointer"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Bắt Đầu Chuyển Sinh (Vào Thế Giới 3D)</span>
            </button>

            <button
              type="button"
              onClick={() => handleEnterWorld(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/50 bg-sky-500/15 px-6 py-3.5 text-sm font-bold text-sky-200 transition hover:bg-sky-500/25 sm:w-auto cursor-pointer"
            >
              <GraduationCap className="h-4 w-4" />
              <span>Kiểm Tra Trình Độ IELTS (Placement)</span>
            </button>
          </div>

          <p className="mt-5 text-[11px] text-slate-400">
            Hồ sơ hiện tại: <strong className="text-slate-200">{state.playerName}</strong> • Lv.
            {state.level} • Band{' '}
            <strong className="text-amber-300">{state.estimatedIeltsBand.toFixed(1)}</strong> •{' '}
            <strong className="text-cyan-300">{state.diamonds.toLocaleString('vi-VN')} 💎</strong>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#080b14] text-slate-100">
      {/* Top Navbar HUD */}
      <NavbarHUD
        activeModal={activeModal}
        onOpenModal={(m) => {
          if (m === 'story') setStoryChapterId(undefined);
          setActiveModal(m);
          playSfx('click', state.audioEnabled);
        }}
        onToggleAudio={handleToggleAudio}
      />

      {/* Full-Screen 3D RPG Canvas */}
      <main className="h-full w-full pt-14">
        <GameCanvas3D
          currentArc={state.currentArc}
          playerAppearance={playerAppearance}
          playerWeapon={playerWeapon}
          petAppearance={petAppearance}
          npcs={arcNpcs}
          boss={arcBoss}
          defeatedBossIds={state.defeatedBossIds}
          spellEvent={spellEvent}
          onSelectNpc={(npc) => {
            setSelectedNpc(npc);
            playSfx('click', state.audioEnabled);
          }}
          onSelectBoss={(boss) => {
            setBattleBoss(boss);
            playSfx('spell', state.audioEnabled);
          }}
        />
      </main>

      {/* Floating Quest Tracker (Top-Left below HUD) */}
      <aside className="pointer-events-auto fixed left-3 top-28 z-20 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-amber-500/30 bg-slate-950/80 shadow-2xl backdrop-blur-xl 2xl:top-20">
        <button
          type="button"
          onClick={() => setQuestExpanded((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <Compass className="h-3.5 w-3.5" />
              <span>
                Arc {currentArcMeta.order}/7 • Band {currentArcMeta.bandRange} ({currentArcMeta.cefr})
              </span>
            </div>
            <p className="truncate text-xs font-extrabold text-white">{currentArcMeta.nameVn}</p>
          </div>
          {questExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          )}
        </button>

        {questExpanded && (
          <div className="space-y-2.5 border-t border-slate-800/90 px-3.5 py-3 text-xs">
            <p className="text-[11px] leading-relaxed text-slate-300">
              {currentArcMeta.subtitleVn}
            </p>

            {/* Chapters in current Arc */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Cốt Truyện Khu Vực
              </div>
              {arcChapters.map((ch) => {
                const done = state.completedChapterIds.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => openStoryChapter(ch.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5 text-left transition hover:border-amber-400/50 cursor-pointer"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${
                          ch.isLightNovelExclusive
                            ? 'bg-purple-500/30 text-purple-200'
                            : 'bg-sky-500/20 text-sky-200'
                        }`}
                      >
                        {ch.isLightNovelExclusive ? 'LN' : 'Anime'}
                      </span>
                      <span className="truncate text-[11px] font-semibold text-slate-100">
                        {ch.titleVn}
                      </span>
                    </div>
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick NPC List */}
            {arcNpcs.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  Đồng Hành Tại Đây
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {arcNpcs.map((npc) => (
                    <button
                      key={npc.id}
                      type="button"
                      onClick={() => {
                        setSelectedNpc(npc);
                        playSfx('click', state.audioEnabled);
                      }}
                      className="flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                    >
                      <Heart className="h-3 w-3 text-rose-400" />
                      <span>{npc.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Boss Challenge Quick Button */}
            {arcBoss && (
              <button
                type="button"
                onClick={() => {
                  setBattleBoss(arcBoss);
                  playSfx('spell', state.audioEnabled);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-600/30 to-amber-600/25 px-3 py-2 text-xs font-extrabold text-amber-100 transition hover:brightness-115 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Swords className="h-4 w-4 shrink-0 text-rose-300" />
                  <span className="truncate">Đấu Boss: {arcBoss.name}</span>
                </span>
                <span className="shrink-0 rounded bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-amber-300">
                  Band {arcBoss.bandTarget}
                </span>
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Bottom-Right Quick Action Dock */}
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            triggerSpell('water_ball');
            playSfx('spell', state.audioEnabled);
          }}
          title="Thi triển phép Thủy Cầu 3D"
          className="flex items-center gap-1.5 rounded-2xl border border-sky-400/50 bg-slate-950/85 px-3.5 py-2.5 text-xs font-bold text-sky-200 shadow-lg backdrop-blur-md transition hover:bg-sky-500/25 cursor-pointer"
        >
          <Wand2 className="h-4 w-4 text-sky-400" />
          <span className="hidden sm:inline">Thủy Cầu 3D</span>
        </button>

        <button
          type="button"
          onClick={() => openStoryChapter()}
          className="flex items-center gap-1.5 rounded-2xl border border-purple-400/50 bg-slate-950/85 px-3.5 py-2.5 text-xs font-bold text-purple-200 shadow-lg backdrop-blur-md transition hover:bg-purple-500/25 cursor-pointer"
        >
          <BookOpen className="h-4 w-4 text-purple-300" />
          <span>Cốt Truyện</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('wardrobe')}
          className="flex items-center gap-1.5 rounded-2xl border border-indigo-400/50 bg-slate-950/85 px-3.5 py-2.5 text-xs font-bold text-indigo-200 shadow-lg backdrop-blur-md transition hover:bg-indigo-500/25 cursor-pointer"
        >
          <Shirt className="h-4 w-4 text-indigo-300" />
          <span className="hidden sm:inline">Tủ Đồ 3D</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('gacha')}
          className="flex items-center gap-1.5 rounded-2xl border border-amber-400/50 bg-slate-950/85 px-3.5 py-2.5 text-xs font-bold text-amber-200 shadow-lg backdrop-blur-md transition hover:bg-amber-500/25 cursor-pointer"
        >
          <Crown className="h-4 w-4 text-amber-300" />
          <span>Triệu Hồi</span>
        </button>

        {arcBoss && (
          <button
            type="button"
            onClick={() => {
              setBattleBoss(arcBoss);
              playSfx('spell', state.audioEnabled);
            }}
            className="animate-gold-glow flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-xl transition hover:brightness-110 cursor-pointer"
          >
            <Flame className="h-4 w-4" />
            <span>Khiêu Chiến Boss</span>
          </button>
        )}
      </div>

      {/* Modals & Overlays */}
      {activeModal === 'story' && (
        <StoryCutsceneOverlay
          initialChapterId={storyChapterId}
          onClose={() => setActiveModal(null)}
        />
      )}

      {selectedNpc && (
        <CharacterInteractModal
          npc={selectedNpc}
          onClose={() => setSelectedNpc(null)}
        />
      )}

      {battleBoss && (
        <BattleLearningModal
          boss={battleBoss}
          audioEnabled={state.audioEnabled}
          voiceRate={state.voiceRate}
          onTriggerSpell={triggerSpell}
          onQuestionResult={(skill, correct, targetBand) => {
            recordQuestionAttempt(skill, targetBand, correct);
          }}
          onVictory={(boss) => {
            defeatBoss(boss.id, boss.rewardDiamonds, boss.rewardExp, boss.bandTarget);
            triggerSpell('cumulonimbus');
          }}
          onClose={() => setBattleBoss(null)}
        />
      )}

      {activeModal === 'grimoire' && (
        <GrimoireModal
          srsCards={state.srsCards}
          skillScores={state.skillScores}
          estimatedBand={state.estimatedIeltsBand}
          audioEnabled={state.audioEnabled}
          onReviewCard={reviewSrsCard}
          onUnlockVocab={(vocabId) => unlockVocab([vocabId])}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'wardrobe' && (
        <WardrobeModal
          onOpenGacha={() => setActiveModal('gacha')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'gacha' && (
        <GachaShopModal
          onOpenShop={() => setActiveModal('shop')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'shop' && (
        <DiamondShopModal
          onOpenAdmin={() => setActiveModal('admin')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'admin' && (
        <AdminOwnerModal onClose={() => setActiveModal(null)} />
      )}

      {activeModal === 'placement' && (
        <PlacementTestModal
          audioEnabled={state.audioEnabled}
          onComplete={(estimatedBand, recommendedArc) => {
            setPlacementResult(estimatedBand);
            setArc(recommendedArc);
            setActiveModal(null);
            playSfx('victory', state.audioEnabled);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}

export default App;
