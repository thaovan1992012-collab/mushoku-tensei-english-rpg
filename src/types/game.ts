export type ArcId =
  | 'buena'
  | 'roa'
  | 'demon'
  | 'millis'
  | 'ranoa'
  | 'begaritt'
  | 'orsted';

export type IeltsSkill =
  | 'listening'
  | 'speaking'
  | 'reading'
  | 'writing'
  | 'vocabulary'
  | 'grammar';

export type Rarity = 'R' | 'SR' | 'SSR' | 'UR';

export type GachaItemType = 'character' | 'pet' | 'weapon';

export type HatStyle = 'none' | 'wizard' | 'hood' | 'crown' | 'glasses' | 'armored_helm';

export type WeaponStyle = 'none' | 'wooden_staff' | 'aqua_heartia' | 'katana' | 'great_sword' | 'trident' | 'dragon_aura';

export interface Character3DAppearance {
  primaryColor: number;
  secondaryColor: number;
  hairColor: number;
  skinColor: number;
  hatStyle: HatStyle;
  auraColor?: number;
  weaponStyle: WeaponStyle;
  scale?: number;
}

export type PetSpecies =
  | 'wolf'
  | 'wyrm'
  | 'sprite'
  | 'treant'
  | 'golem'
  | 'owl'
  | 'cat'
  | 'slime'
  | 'doll';

export interface Pet3DAppearance {
  species: PetSpecies;
  primaryColor: number;
  accentColor: number;
  auraColor?: number;
  floats: boolean;
}

export interface GachaItem {
  id: string;
  name: string;
  nameVn: string;
  type: GachaItemType;
  rarity: Rarity;
  descriptionVn: string;
  passiveBonusVn: string;
  expBonusPct: number;
  diamondBonusPct: number;
  appearance?: Character3DAppearance;
  petAppearance?: Pet3DAppearance;
  weaponStyle?: WeaponStyle;
}

export interface GachaBanner {
  id: string;
  titleVn: string;
  subtitleVn: string;
  itemTypeFilter: GachaItemType | 'all';
  featuredIds: string[];
  costSingle: number;
  costTen: number;
  pityLimit: number;
  bannerImage: string;
  accentColor: string;
}

export interface GachaPullRecord {
  id: string;
  itemId: string;
  rarity: Rarity;
  isDuplicate: boolean;
  dustGained: number;
  timestamp: number;
}

export interface VoiceProfile {
  lang: 'en-GB' | 'en-US' | 'en-AU';
  pitch: number;
  rate: number;
  preferredVoiceKeywords: string[];
}

export interface StoryDialogueLine {
  id: string;
  speakerId: string;
  speakerName: string;
  speakerTitle: string;
  en: string;
  vn: string;
  isLightNovelBonus?: boolean;
  voiceProfile: VoiceProfile;
  highlightWords?: string[];
}

export interface StoryChapter {
  id: string;
  arcId: ArcId;
  episodeTag: string;
  titleVn: string;
  titleEn: string;
  isLightNovelExclusive: boolean;
  bandRange: string;
  summaryVn: string;
  rewardDiamonds: number;
  rewardExp: number;
  unlockVocabIds: string[];
  lines: StoryDialogueLine[];
}

export interface NpcDialogueBranch {
  id: string;
  topicVn: string;
  playerPromptEn: string;
  playerPromptVn: string;
  npcReplyEn: string;
  npcReplyVn: string;
  ieltsTipVn: string;
  affinityGain: number;
  expGain: number;
}

export interface NpcCharacter {
  id: string;
  name: string;
  titleVn: string;
  arcId: ArcId;
  position: [number, number, number];
  appearance: Character3DAppearance;
  specialtyVn: string;
  ieltsFocus: IeltsSkill;
  voiceProfile: VoiceProfile;
  greetingEn: string;
  greetingVn: string;
  dialogueBranches: NpcDialogueBranch[];
  lnSecretLines: StoryDialogueLine[];
}

export interface VocabEntry {
  id: string;
  word: string;
  ipa: string;
  pos: string;
  vn: string;
  ieltsBand: number;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  arcId: ArcId;
  exampleEn: string;
  exampleVn: string;
  synonyms: string[];
}

export interface SrsCardState {
  vocabId: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number;
  lastResult?: 'again' | 'hard' | 'good' | 'easy';
}

export interface BattleQuestion {
  id: string;
  skill: IeltsSkill;
  ieltsBand: number;
  promptEn: string;
  promptVn: string;
  audioText?: string;
  accent?: 'en-GB' | 'en-US' | 'en-AU';
  passageEn?: string;
  options?: string[];
  correctIndex?: number;
  targetSpeechText?: string;
  writingMinWords?: number;
  writingKeywords?: string[];
  modelAnswerBand85?: string;
  explanationVn: string;
  vocabIds?: string[];
}

export type BossArchetype =
  | 'treant'
  | 'demon_beast'
  | 'assassin'
  | 'badigadi'
  | 'hydra'
  | 'orsted'
  | 'bandit';

export interface EnemyBoss {
  id: string;
  arcId: ArcId;
  name: string;
  titleVn: string;
  bandTarget: number;
  maxHp: number;
  archetype: BossArchetype;
  colorHex: number;
  position: [number, number, number];
  rewardExp: number;
  rewardDiamonds: number;
  questions: BattleQuestion[];
}

export interface DiamondPackage {
  id: string;
  titleVn: string;
  diamonds: number;
  bonusDiamonds: number;
  priceVnd: number;
  badgeVn?: string;
  isMonthlyPass?: boolean;
}

export interface PaymentOrder {
  id: string;
  packageId: string;
  packageTitle: string;
  amountVnd: number;
  diamondsTotal: number;
  transferCode: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  approvedAt?: number;
}

export interface VoucherCode {
  code: string;
  diamonds: number;
  createdAt: number;
  redeemedAt?: number;
}

export type SpellType =
  | 'water_ball'
  | 'stone_cannon'
  | 'cumulonimbus'
  | 'quagmire'
  | 'sword_of_light'
  | 'heal_aura'
  | 'boss_hit';

export interface SpellVfxEvent {
  id: string;
  type: SpellType;
  targetPosition?: [number, number, number];
}

export interface ArcMeta {
  id: ArcId;
  order: number;
  nameVn: string;
  nameEn: string;
  bandRange: string;
  cefr: string;
  subtitleVn: string;
  accentHex: string;
  requiredBand: number;
}

export interface PlayerState {
  playerName: string;
  level: number;
  exp: number;
  estimatedIeltsBand: number;
  skillScores: Record<IeltsSkill, number>;
  diamonds: number;
  starlightDust: number;
  currentArc: ArcId;
  completedChapterIds: string[];
  defeatedBossIds: string[];
  ownedItemIds: string[];
  equippedCharacterId: string;
  equippedPetId: string;
  equippedWeaponId: string;
  npcAffinity: Record<string, number>;
  srsCards: Record<string, SrsCardState>;
  gachaPityCounter: number;
  gachaHistory: GachaPullRecord[];
  paymentOrders: PaymentOrder[];
  generatedVouchers: VoucherCode[];
  redeemedVoucherCodes: string[];
  placementCompleted: boolean;
  audioEnabled: boolean;
  bgmEnabled: boolean;
  voiceRate: number;
  vipMonthlyActive: boolean;
  totalQuestionsAnswered: number;
  totalCorrectAnswers: number;
}
