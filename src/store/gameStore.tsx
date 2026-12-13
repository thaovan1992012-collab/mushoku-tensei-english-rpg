import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BANK_INFO, DIAMOND_PACKAGES, GACHA_BANNERS, GACHA_ITEMS } from '../data/gachaCatalog';
import type {
  ArcId,
  GachaItem,
  GachaPullRecord,
  IeltsSkill,
  PaymentOrder,
  PlayerState,
  Rarity,
  SrsCardState,
  VoucherCode,
} from '../types/game';

const STORAGE_KEY = 'mushoku_ielts_rpg_v1';
const STARTER_PROMO_CODE = 'MUSHOKU85';
const STARTER_PROMO_DIAMONDS = 320;

const DEFAULT_SKILL_SCORES: Record<IeltsSkill, number> = {
  listening: 2.5,
  speaking: 2.5,
  reading: 2.5,
  writing: 2.5,
  vocabulary: 2.5,
  grammar: 2.5,
};

export function createInitialPlayerState(): PlayerState {
  return {
    playerName: 'Rudeus Greyrat',
    level: 1,
    exp: 0,
    estimatedIeltsBand: 2.5,
    skillScores: { ...DEFAULT_SKILL_SCORES },
    diamonds: 640,
    starlightDust: 50,
    currentArc: 'buena',
    completedChapterIds: [],
    defeatedBossIds: [],
    ownedItemIds: ['char_rudeus_apprentice', 'pet_buena_chick', 'weap_wooden_staff'],
    equippedCharacterId: 'char_rudeus_apprentice',
    equippedPetId: 'pet_buena_chick',
    equippedWeaponId: 'weap_wooden_staff',
    npcAffinity: {},
    srsCards: {},
    gachaPityCounter: 0,
    gachaHistory: [],
    paymentOrders: [],
    generatedVouchers: [],
    redeemedVoucherCodes: [],
    placementCompleted: false,
    audioEnabled: true,
    bgmEnabled: true,
    voiceRate: 1.0,
    vipMonthlyActive: false,
    totalQuestionsAnswered: 0,
    totalCorrectAnswers: 0,
  };
}

export function expRequiredForLevel(level: number): number {
  return 100 + Math.max(0, level - 1) * 60;
}

function applyExpProgress(currentLevel: number, currentExp: number, gainedExp: number): { level: number; exp: number } {
  let level = currentLevel;
  let exp = currentExp + Math.max(0, Math.round(gainedExp));
  while (level < 99 && exp >= expRequiredForLevel(level)) {
    exp -= expRequiredForLevel(level);
    level += 1;
  }
  return { level, exp };
}

function clampBand(value: number): number {
  const clamped = Math.max(0, Math.min(8.5, value));
  return Math.round(clamped * 2) / 2;
}

function calculateOverallBand(scores: Record<IeltsSkill, number>): number {
  const values = Object.values(scores);
  const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
  return clampBand(avg);
}

function getEquippedBonusesFromState(state: PlayerState): { expBonusPct: number; diamondBonusPct: number } {
  const equippedIds = [state.equippedCharacterId, state.equippedPetId, state.equippedWeaponId];
  let expBonusPct = state.vipMonthlyActive ? 15 : 0;
  let diamondBonusPct = state.vipMonthlyActive ? 10 : 0;

  for (const id of equippedIds) {
    const item = GACHA_ITEMS.find((entry) => entry.id === id);
    if (item) {
      expBonusPct += item.expBonusPct;
      diamondBonusPct += item.diamondBonusPct;
    }
  }
  return { expBonusPct, diamondBonusPct };
}

function pickRandomFrom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function dustForRarity(rarity: Rarity): number {
  switch (rarity) {
    case 'UR':
      return 200;
    case 'SSR':
      return 80;
    case 'SR':
      return 25;
    case 'R':
      return 10;
  }
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeUtf8Base64(base64: string): string {
  const binary = atob(base64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function loadPersistedState(): PlayerState {
  const initial = createInitialPlayerState();
  try {
    if (typeof window === 'undefined') return initial;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    return {
      ...initial,
      ...parsed,
      skillScores: {
        ...initial.skillScores,
        ...(parsed.skillScores ?? {}),
      },
      ownedItemIds: Array.from(
        new Set([...(parsed.ownedItemIds ?? []), ...initial.ownedItemIds])
      ),
      npcAffinity: parsed.npcAffinity ?? {},
      srsCards: parsed.srsCards ?? {},
      gachaHistory: parsed.gachaHistory ?? [],
      paymentOrders: parsed.paymentOrders ?? [],
      generatedVouchers: parsed.generatedVouchers ?? [],
      redeemedVoucherCodes: parsed.redeemedVoucherCodes ?? [],
      completedChapterIds: parsed.completedChapterIds ?? [],
      defeatedBossIds: parsed.defeatedBossIds ?? [],
    };
  } catch {
    return initial;
  }
}

export interface GachaRollResult {
  ok: boolean;
  error?: string;
  pulls: GachaPullRecord[];
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface OrderResult extends ActionResult {
  order?: PaymentOrder;
}

export interface VoucherGenResult extends ActionResult {
  voucher?: VoucherCode;
}

export interface VoucherRedeemResult extends ActionResult {
  diamonds?: number;
}

export interface GameStoreContextValue {
  state: PlayerState;
  equippedBonuses: { expBonusPct: number; diamondBonusPct: number };
  setArc: (arcId: ArcId) => void;
  completeChapter: (
    chapterId: string,
    rewardDiamonds: number,
    rewardExp: number,
    unlockVocabIds?: string[]
  ) => void;
  defeatBoss: (
    bossId: string,
    rewardDiamonds: number,
    rewardExp: number,
    targetBand?: number
  ) => void;
  addDiamonds: (amount: number) => void;
  spendDiamonds: (amount: number) => boolean;
  rollGacha: (bannerId: string, count: 1 | 10) => GachaRollResult;
  equipItem: (itemId: string) => void;
  interactWithNpc: (npcId: string, affinityGain: number, expGain: number) => void;
  giftNpcWithDust: (npcId: string, dustCost: number, affinityGain: number) => ActionResult;
  reviewSrsCard: (vocabId: string, quality: 'again' | 'hard' | 'good' | 'easy') => void;
  unlockVocab: (vocabIds: string[]) => void;
  setPlacementResult: (band: number, skillOverrides?: Partial<Record<IeltsSkill, number>>) => void;
  recordQuestionAttempt: (skill: IeltsSkill, questionBand: number, isCorrect: boolean) => void;
  createVietQrOrder: (packageId: string) => OrderResult;
  approveOrder: (orderId: string, pin: string) => ActionResult;
  rejectOrder: (orderId: string, pin: string) => ActionResult;
  generateVoucher: (diamonds: number, pin: string) => VoucherGenResult;
  redeemVoucher: (code: string) => VoucherRedeemResult;
  exportSaveCode: () => string;
  importSaveCode: (code: string) => ActionResult;
  updateAudioSettings: (
    settings: Partial<Pick<PlayerState, 'audioEnabled' | 'bgmEnabled' | 'voiceRate'>>
  ) => void;
  setPlayerName: (name: string) => void;
  resetProgress: () => void;
}

const GameContext = createContext<GameStoreContextValue | null>(null);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PlayerState>(loadPersistedState);
  const stateRef = useRef<PlayerState>(state);

  useEffect(() => {
    stateRef.current = state;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / private mode storage errors gracefully
    }
  }, [state]);

  const equippedBonuses = useMemo(() => getEquippedBonusesFromState(state), [state]);

  const setArc = useCallback((arcId: ArcId) => {
    setState((prev) => ({ ...prev, currentArc: arcId }));
  }, []);

  const addDiamonds = useCallback((amount: number) => {
    if (amount <= 0) return;
    setState((prev) => ({ ...prev, diamonds: prev.diamonds + Math.round(amount) }));
  }, []);

  const spendDiamonds = useCallback((amount: number): boolean => {
    if (amount <= 0) return true;
    const current = stateRef.current;
    if (current.diamonds < amount) return false;
    setState((prev) => {
      if (prev.diamonds < amount) return prev;
      return { ...prev, diamonds: prev.diamonds - amount };
    });
    return true;
  }, []);

  const unlockVocab = useCallback((vocabIds: string[]) => {
    if (!vocabIds || vocabIds.length === 0) return;
    const now = Date.now();
    setState((prev) => {
      const nextCards: Record<string, SrsCardState> = { ...prev.srsCards };
      let changed = false;
      for (const vocabId of vocabIds) {
        if (!nextCards[vocabId]) {
          nextCards[vocabId] = {
            vocabId,
            intervalDays: 0,
            easeFactor: 2.5,
            repetitions: 0,
            nextReviewAt: now,
          };
          changed = true;
        }
      }
      return changed ? { ...prev, srsCards: nextCards } : prev;
    });
  }, []);

  const completeChapter = useCallback(
    (chapterId: string, rewardDiamonds: number, rewardExp: number, unlockVocabIds: string[] = []) => {
      const now = Date.now();
      setState((prev) => {
        const alreadyDone = prev.completedChapterIds.includes(chapterId);
        const bonuses = getEquippedBonusesFromState(prev);
        const baseDiamonds = alreadyDone ? Math.round(rewardDiamonds * 0.2) : rewardDiamonds;
        const baseExp = alreadyDone ? Math.round(rewardExp * 0.3) : rewardExp;

        const totalDiamonds = Math.round(baseDiamonds * (1 + bonuses.diamondBonusPct / 100));
        const totalExp = Math.round(baseExp * (1 + bonuses.expBonusPct / 100));
        const progress = applyExpProgress(prev.level, prev.exp, totalExp);

        const nextCards: Record<string, SrsCardState> = { ...prev.srsCards };
        for (const vocabId of unlockVocabIds) {
          if (!nextCards[vocabId]) {
            nextCards[vocabId] = {
              vocabId,
              intervalDays: 0,
              easeFactor: 2.5,
              repetitions: 0,
              nextReviewAt: now,
            };
          }
        }

        return {
          ...prev,
          level: progress.level,
          exp: progress.exp,
          diamonds: prev.diamonds + totalDiamonds,
          completedChapterIds: alreadyDone
            ? prev.completedChapterIds
            : [...prev.completedChapterIds, chapterId],
          srsCards: nextCards,
        };
      });
    },
    []
  );

  const defeatBoss = useCallback(
    (bossId: string, rewardDiamonds: number, rewardExp: number, targetBand?: number) => {
      setState((prev) => {
        const alreadyDefeated = prev.defeatedBossIds.includes(bossId);
        const bonuses = getEquippedBonusesFromState(prev);
        const baseDiamonds = alreadyDefeated ? Math.round(rewardDiamonds * 0.35) : rewardDiamonds;
        const baseExp = alreadyDefeated ? Math.round(rewardExp * 0.5) : rewardExp;

        const totalDiamonds = Math.round(baseDiamonds * (1 + bonuses.diamondBonusPct / 100));
        const totalExp = Math.round(baseExp * (1 + bonuses.expBonusPct / 100));
        const progress = applyExpProgress(prev.level, prev.exp, totalExp);

        let nextSkillScores = prev.skillScores;
        let nextEstimatedBand = prev.estimatedIeltsBand;

        if (typeof targetBand === 'number' && targetBand > prev.estimatedIeltsBand) {
          nextSkillScores = { ...prev.skillScores };
          const keys = Object.keys(nextSkillScores) as IeltsSkill[];
          for (const key of keys) {
            if (nextSkillScores[key] < targetBand) {
              nextSkillScores[key] = clampBand(nextSkillScores[key] + 0.5);
            }
          }
          nextEstimatedBand = calculateOverallBand(nextSkillScores);
        }

        return {
          ...prev,
          level: progress.level,
          exp: progress.exp,
          diamonds: prev.diamonds + totalDiamonds,
          defeatedBossIds: alreadyDefeated
            ? prev.defeatedBossIds
            : [...prev.defeatedBossIds, bossId],
          skillScores: nextSkillScores,
          estimatedIeltsBand: nextEstimatedBand,
        };
      });
    },
    []
  );

  const rollGacha = useCallback(
    (bannerId: string, count: 1 | 10): GachaRollResult => {
      const banner = GACHA_BANNERS.find((b) => b.id === bannerId);
      if (!banner) {
        return { ok: false, error: 'Không tìm thấy Banner triệu hồi.', pulls: [] };
      }
      const cost = count === 10 ? banner.costTen : banner.costSingle;
      if (state.diamonds < cost) {
        return {
          ok: false,
          error: `Không đủ Kim Cương (cần ${cost}, hiện có ${state.diamonds}).`,
          pulls: [],
        };
      }

      const pool: GachaItem[] =
        banner.itemTypeFilter === 'all'
          ? GACHA_ITEMS
          : GACHA_ITEMS.filter((item) => item.type === banner.itemTypeFilter);

      const urPool = pool.filter((item) => item.rarity === 'UR');
      const ssrPool = pool.filter((item) => item.rarity === 'SSR');
      const srPool = pool.filter((item) => item.rarity === 'SR');
      const rPool = pool.filter((item) => item.rarity === 'R');
      const featuredPool = pool.filter((item) => banner.featuredIds.includes(item.id));

      const ownedSet = new Set(state.ownedItemIds);
      let pity = state.gachaPityCounter;
      let totalDust = 0;
      const pulls: GachaPullRecord[] = [];
      const now = Date.now();

      for (let i = 0; i < count; i += 1) {
        pity += 1;
        let rarity: Rarity;

        if (pity >= banner.pityLimit) {
          rarity = urPool.length > 0 ? 'UR' : 'SSR';
          pity = 0;
        } else {
          const roll = Math.random();
          if (roll < 0.025 && urPool.length > 0) {
            rarity = 'UR';
            pity = 0;
          } else if (roll < 0.105 && ssrPool.length > 0) {
            rarity = 'SSR';
          } else if (roll < 0.355 && srPool.length > 0) {
            rarity = 'SR';
          } else {
            rarity = rPool.length > 0 ? 'R' : 'SR';
          }
        }

        // 10-pull guarantee: at least 1 SR+ on the 10th pull if none so far
        if (
          count === 10 &&
          i === 9 &&
          pulls.every((p) => p.rarity === 'R') &&
          rarity === 'R' &&
          srPool.length > 0
        ) {
          rarity = 'SR';
        }

        const rarityCandidates = pool.filter((item) => item.rarity === rarity);
        const featuredOfRarity = featuredPool.filter((item) => item.rarity === rarity);
        const chosenItem =
          featuredOfRarity.length > 0 && Math.random() < 0.65
            ? pickRandomFrom(featuredOfRarity)
            : pickRandomFrom(rarityCandidates.length > 0 ? rarityCandidates : pool);

        const isDuplicate = ownedSet.has(chosenItem.id);
        const dustGained = isDuplicate ? dustForRarity(chosenItem.rarity) : 0;
        if (!isDuplicate) {
          ownedSet.add(chosenItem.id);
        }
        totalDust += dustGained;

        pulls.push({
          id: `pull_${now}_${i}_${Math.random().toString(36).slice(2, 7)}`,
          itemId: chosenItem.id,
          rarity: chosenItem.rarity,
          isDuplicate,
          dustGained,
          timestamp: now + i,
        });
      }

      setState((prev) => ({
        ...prev,
        diamonds: prev.diamonds - cost,
        starlightDust: prev.starlightDust + totalDust,
        ownedItemIds: Array.from(ownedSet),
        gachaPityCounter: pity,
        gachaHistory: [...pulls.slice().reverse(), ...prev.gachaHistory].slice(0, 100),
      }));

      return { ok: true, pulls };
    },
    [state.diamonds, state.gachaPityCounter, state.ownedItemIds]
  );

  const equipItem = useCallback((itemId: string) => {
    setState((prev) => {
      if (!prev.ownedItemIds.includes(itemId)) return prev;
      const item = GACHA_ITEMS.find((entry) => entry.id === itemId);
      if (!item) return prev;
      if (item.type === 'character') {
        return { ...prev, equippedCharacterId: item.id };
      }
      if (item.type === 'pet') {
        return { ...prev, equippedPetId: item.id };
      }
      return { ...prev, equippedWeaponId: item.id };
    });
  }, []);

  const interactWithNpc = useCallback((npcId: string, affinityGain: number, expGain: number) => {
    setState((prev) => {
      const bonuses = getEquippedBonusesFromState(prev);
      const totalExp = Math.round(expGain * (1 + bonuses.expBonusPct / 100));
      const progress = applyExpProgress(prev.level, prev.exp, totalExp);
      const currentAffinity = prev.npcAffinity[npcId] ?? 0;

      return {
        ...prev,
        level: progress.level,
        exp: progress.exp,
        npcAffinity: {
          ...prev.npcAffinity,
          [npcId]: Math.min(100, currentAffinity + affinityGain),
        },
      };
    });
  }, []);

  const giftNpcWithDust = useCallback(
    (npcId: string, dustCost: number, affinityGain: number): ActionResult => {
      const current = stateRef.current;
      if (current.starlightDust < dustCost) {
        return {
          ok: false,
          error: `Không đủ Bụi Tinh Tú (cần ${dustCost} ✨, hiện có ${current.starlightDust} ✨).`,
        };
      }
      const currentAffinity = current.npcAffinity[npcId] ?? 0;
      if (currentAffinity >= 100) {
        return { ok: false, error: 'Độ thân mật đã đạt mức tối đa (100/100)!' };
      }

      setState((prev) => {
        if (prev.starlightDust < dustCost) return prev;
        const prevAff = prev.npcAffinity[npcId] ?? 0;
        const progress = applyExpProgress(prev.level, prev.exp, 20);
        return {
          ...prev,
          level: progress.level,
          exp: progress.exp,
          starlightDust: prev.starlightDust - dustCost,
          npcAffinity: {
            ...prev.npcAffinity,
            [npcId]: Math.min(100, prevAff + affinityGain),
          },
        };
      });

      return { ok: true };
    },
    []
  );

  const reviewSrsCard = useCallback(
    (vocabId: string, quality: 'again' | 'hard' | 'good' | 'easy') => {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;

      setState((prev) => {
        const existing: SrsCardState = prev.srsCards[vocabId] ?? {
          vocabId,
          intervalDays: 0,
          easeFactor: 2.5,
          repetitions: 0,
          nextReviewAt: now,
        };

        let repetitions = existing.repetitions;
        let intervalDays = existing.intervalDays;
        let easeFactor = existing.easeFactor;

        if (quality === 'again') {
          repetitions = 0;
          intervalDays = 0;
          easeFactor = Math.max(1.3, easeFactor - 0.2);
        } else {
          repetitions += 1;
          if (repetitions === 1) {
            intervalDays = quality === 'hard' ? 1 : quality === 'good' ? 1 : 3;
          } else if (repetitions === 2) {
            intervalDays = quality === 'hard' ? 3 : quality === 'good' ? 6 : 8;
          } else {
            const mult = quality === 'hard' ? 0.8 : quality === 'easy' ? 1.3 : 1.0;
            intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * mult));
          }

          const delta = quality === 'hard' ? -0.14 : quality === 'good' ? 0.0 : 0.15;
          easeFactor = Math.max(1.3, Math.min(3.0, Number((easeFactor + delta).toFixed(2))));
        }

        const nextReviewAt =
          quality === 'again' ? now + 10 * 60 * 1000 : now + intervalDays * dayMs;

        const bonusExp = quality === 'again' ? 5 : quality === 'hard' ? 12 : quality === 'good' ? 18 : 24;
        const progress = applyExpProgress(prev.level, prev.exp, bonusExp);

        const nextVocabScore =
          quality === 'again'
            ? prev.skillScores.vocabulary
            : clampBand(Math.min(8.5, prev.skillScores.vocabulary + 0.05));

        const nextSkillScores = {
          ...prev.skillScores,
          vocabulary: nextVocabScore,
        };

        return {
          ...prev,
          level: progress.level,
          exp: progress.exp,
          skillScores: nextSkillScores,
          estimatedIeltsBand: calculateOverallBand(nextSkillScores),
          srsCards: {
            ...prev.srsCards,
            [vocabId]: {
              vocabId,
              intervalDays,
              easeFactor,
              repetitions,
              nextReviewAt,
              lastResult: quality,
            },
          },
        };
      });
    },
    []
  );

  const setPlacementResult = useCallback(
    (band: number, skillOverrides?: Partial<Record<IeltsSkill, number>>) => {
      const normalized = clampBand(band);
      setState((prev) => {
        const nextSkillScores: Record<IeltsSkill, number> = {
          listening: clampBand(skillOverrides?.listening ?? normalized),
          speaking: clampBand(skillOverrides?.speaking ?? normalized),
          reading: clampBand(skillOverrides?.reading ?? normalized),
          writing: clampBand(skillOverrides?.writing ?? normalized),
          vocabulary: clampBand(skillOverrides?.vocabulary ?? normalized),
          grammar: clampBand(skillOverrides?.grammar ?? normalized),
        };

        let suggestedArc: ArcId = 'buena';
        if (normalized >= 7.5) suggestedArc = 'orsted';
        else if (normalized >= 7.0) suggestedArc = 'begaritt';
        else if (normalized >= 6.0) suggestedArc = 'ranoa';
        else if (normalized >= 5.5) suggestedArc = 'millis';
        else if (normalized >= 4.5) suggestedArc = 'demon';
        else if (normalized >= 3.5) suggestedArc = 'roa';

        return {
          ...prev,
          placementCompleted: true,
          skillScores: nextSkillScores,
          estimatedIeltsBand: calculateOverallBand(nextSkillScores),
          currentArc: suggestedArc,
        };
      });
    },
    []
  );

  const recordQuestionAttempt = useCallback(
    (skill: IeltsSkill, questionBand: number, isCorrect: boolean) => {
      setState((prev) => {
        const currentSkillScore = prev.skillScores[skill];
        let nextSkillScore = currentSkillScore;

        if (isCorrect) {
          const boost = questionBand > currentSkillScore ? 0.25 : 0.1;
          nextSkillScore = clampBand(Math.min(8.5, currentSkillScore + boost));
        } else if (questionBand <= currentSkillScore) {
          nextSkillScore = clampBand(Math.max(0.5, currentSkillScore - 0.1));
        }

        const nextSkillScores = {
          ...prev.skillScores,
          [skill]: nextSkillScore,
        };

        const bonuses = getEquippedBonusesFromState(prev);
        const rawExp = isCorrect ? 25 + Math.round(questionBand * 4) : 8;
        const progress = applyExpProgress(
          prev.level,
          prev.exp,
          Math.round(rawExp * (1 + bonuses.expBonusPct / 100))
        );

        const rawDiamonds = isCorrect ? 10 : 0;
        const gainedDiamonds = Math.round(rawDiamonds * (1 + bonuses.diamondBonusPct / 100));

        return {
          ...prev,
          level: progress.level,
          exp: progress.exp,
          diamonds: prev.diamonds + gainedDiamonds,
          skillScores: nextSkillScores,
          estimatedIeltsBand: calculateOverallBand(nextSkillScores),
          totalQuestionsAnswered: prev.totalQuestionsAnswered + 1,
          totalCorrectAnswers: prev.totalCorrectAnswers + (isCorrect ? 1 : 0),
        };
      });
    },
    []
  );

  const createVietQrOrder = useCallback((packageId: string): OrderResult => {
    const pkg = DIAMOND_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      return { ok: false, error: 'Gói Kim Cương không hợp lệ.' };
    }
    const now = Date.now();
    const randomCode = Math.floor(10000 + Math.random() * 90000);
    const order: PaymentOrder = {
      id: `ord_${now}_${randomCode}`,
      packageId: pkg.id,
      packageTitle: pkg.titleVn,
      amountVnd: pkg.priceVnd,
      diamondsTotal: pkg.diamonds + pkg.bonusDiamonds,
      transferCode: `MT${randomCode}`,
      status: 'pending',
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      paymentOrders: [order, ...prev.paymentOrders],
    }));

    return { ok: true, order };
  }, []);

  const approveOrder = useCallback((orderId: string, pin: string): ActionResult => {
    if (pin.trim() !== BANK_INFO.ownerPin) {
      return { ok: false, error: 'Sai mã PIN chủ sở hữu (Owner PIN).' };
    }

    const current = stateRef.current;
    const target = current.paymentOrders.find((o) => o.id === orderId);
    if (!target) {
      return { ok: false, error: 'Không tìm thấy đơn hàng chờ duyệt.' };
    }
    if (target.status !== 'pending') {
      return { ok: false, error: 'Đơn hàng này đã được xử lý trước đó.' };
    }

    const pkg = DIAMOND_PACKAGES.find((p) => p.id === target.packageId);
    const now = Date.now();

    setState((prev) => {
      const latestTarget = prev.paymentOrders.find((o) => o.id === orderId);
      if (!latestTarget || latestTarget.status !== 'pending') return prev;
      return {
        ...prev,
        diamonds: prev.diamonds + latestTarget.diamondsTotal,
        vipMonthlyActive: prev.vipMonthlyActive || Boolean(pkg?.isMonthlyPass),
        paymentOrders: prev.paymentOrders.map((o) =>
          o.id === orderId ? { ...o, status: 'approved', approvedAt: now } : o
        ),
      };
    });

    return { ok: true };
  }, []);

  const rejectOrder = useCallback((orderId: string, pin: string): ActionResult => {
    if (pin.trim() !== BANK_INFO.ownerPin) {
      return { ok: false, error: 'Sai mã PIN chủ sở hữu (Owner PIN).' };
    }

    const current = stateRef.current;
    const target = current.paymentOrders.find((o) => o.id === orderId);
    if (!target || target.status !== 'pending') {
      return { ok: false, error: 'Không tìm thấy đơn hàng chờ xử lý.' };
    }

    setState((prev) => ({
      ...prev,
      paymentOrders: prev.paymentOrders.map((o) =>
        o.id === orderId && o.status === 'pending' ? { ...o, status: 'rejected' } : o
      ),
    }));

    return { ok: true };
  }, []);

  const generateVoucher = useCallback((diamonds: number, pin: string): VoucherGenResult => {
    if (pin.trim() !== BANK_INFO.ownerPin) {
      return { ok: false, error: 'Sai mã PIN chủ sở hữu.' };
    }
    const cleanAmount = Math.round(diamonds);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      return { ok: false, error: 'Số Kim Cương phải lớn hơn 0.' };
    }

    const seg1 = Math.random().toString(36).slice(2, 6).toUpperCase();
    const seg2 = Math.random().toString(36).slice(2, 6).toUpperCase();
    const voucher: VoucherCode = {
      code: `RANOA-${seg1}-${seg2}`,
      diamonds: cleanAmount,
      createdAt: Date.now(),
    };

    setState((prev) => ({
      ...prev,
      generatedVouchers: [voucher, ...prev.generatedVouchers],
    }));

    return { ok: true, voucher };
  }, []);

  const redeemVoucher = useCallback(
    (rawCode: string): VoucherRedeemResult => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        return { ok: false, error: 'Vui lòng nhập mã Giftcode / Voucher.' };
      }
      if (state.redeemedVoucherCodes.includes(code)) {
        return { ok: false, error: 'Mã này đã được sử dụng trên tài khoản của bạn.' };
      }

      if (code === STARTER_PROMO_CODE) {
        setState((prev) => ({
          ...prev,
          diamonds: prev.diamonds + STARTER_PROMO_DIAMONDS,
          redeemedVoucherCodes: [...prev.redeemedVoucherCodes, code],
        }));
        return { ok: true, diamonds: STARTER_PROMO_DIAMONDS };
      }

      const found = state.generatedVouchers.find((v) => v.code.toUpperCase() === code);
      if (!found) {
        return { ok: false, error: 'Mã Giftcode không tồn tại hoặc không hợp lệ.' };
      }
      if (found.redeemedAt) {
        return { ok: false, error: 'Mã Giftcode này đã được kích hoạt trước đó.' };
      }

      const now = Date.now();
      setState((prev) => ({
        ...prev,
        diamonds: prev.diamonds + found.diamonds,
        redeemedVoucherCodes: [...prev.redeemedVoucherCodes, code],
        generatedVouchers: prev.generatedVouchers.map((v) =>
          v.code.toUpperCase() === code ? { ...v, redeemedAt: now } : v
        ),
      }));

      return { ok: true, diamonds: found.diamonds };
    },
    [state.generatedVouchers, state.redeemedVoucherCodes]
  );

  const exportSaveCode = useCallback((): string => {
    const json = JSON.stringify(state);
    return `MTIELTS1:${encodeUtf8Base64(json)}`;
  }, [state]);

  const importSaveCode = useCallback((rawCode: string): ActionResult => {
    try {
      const trimmed = rawCode.trim();
      const payload = trimmed.startsWith('MTIELTS1:') ? trimmed.slice('MTIELTS1:'.length) : trimmed;
      const decoded = decodeUtf8Base64(payload);
      const parsed = JSON.parse(decoded) as Partial<PlayerState>;
      if (typeof parsed.diamonds !== 'number' || typeof parsed.estimatedIeltsBand !== 'number') {
        return { ok: false, error: 'Mã lưu trữ không đúng định dạng.' };
      }
      const initial = createInitialPlayerState();
      setState({
        ...initial,
        ...parsed,
        skillScores: {
          ...initial.skillScores,
          ...(parsed.skillScores ?? {}),
        },
        ownedItemIds: Array.from(
          new Set([...(parsed.ownedItemIds ?? []), ...initial.ownedItemIds])
        ),
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Không thể giải mã Save Code. Vui lòng kiểm tra lại.' };
    }
  }, []);

  const updateAudioSettings = useCallback(
    (settings: Partial<Pick<PlayerState, 'audioEnabled' | 'bgmEnabled' | 'voiceRate'>>) => {
      setState((prev) => ({ ...prev, ...settings }));
    },
    []
  );

  const setPlayerName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => ({ ...prev, playerName: trimmed.slice(0, 32) }));
  }, []);

  const resetProgress = useCallback(() => {
    const fresh = createInitialPlayerState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<GameStoreContextValue>(
    () => ({
      state,
      equippedBonuses,
      setArc,
      completeChapter,
      defeatBoss,
      addDiamonds,
      spendDiamonds,
      rollGacha,
      equipItem,
      interactWithNpc,
      giftNpcWithDust,
      reviewSrsCard,
      unlockVocab,
      setPlacementResult,
      recordQuestionAttempt,
      createVietQrOrder,
      approveOrder,
      rejectOrder,
      generateVoucher,
      redeemVoucher,
      exportSaveCode,
      importSaveCode,
      updateAudioSettings,
      setPlayerName,
      resetProgress,
    }),
    [
      state,
      equippedBonuses,
      setArc,
      completeChapter,
      defeatBoss,
      addDiamonds,
      spendDiamonds,
      rollGacha,
      equipItem,
      interactWithNpc,
      giftNpcWithDust,
      reviewSrsCard,
      unlockVocab,
      setPlacementResult,
      recordQuestionAttempt,
      createVietQrOrder,
      approveOrder,
      rejectOrder,
      generateVoucher,
      redeemVoucher,
      exportSaveCode,
      importSaveCode,
      updateAudioSettings,
      setPlayerName,
      resetProgress,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGameStore(): GameStoreContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGameStore must be used within a GameProvider');
  }
  return ctx;
}
