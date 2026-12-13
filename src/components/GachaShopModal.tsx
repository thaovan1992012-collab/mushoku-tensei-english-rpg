import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Diamond,
  History,
  Info,
  PawPrint,
  Sparkles,
  Sword,
  User,
  X,
} from 'lucide-react';
import { GACHA_BANNERS, GACHA_ITEMS } from '../data/gachaCatalog';
import { getPortrait } from '../data/portraits';
import { playSfx } from '../engine/voiceEngine';
import { useGameStore } from '../store/gameStore';
import type { GachaItem, GachaPullRecord, Rarity } from '../types/game';

interface GachaShopModalProps {
  onOpenShop: () => void;
  onClose: () => void;
}

const RARITY_REVEAL_STYLE: Record<
  Rarity,
  {
    card: string;
    badge: string;
    aura: string;
    label: string;
  }
> = {
  UR: {
    card: 'border-amber-300 bg-gradient-to-br from-amber-500/30 via-pink-500/20 to-cyan-500/25',
    badge: 'bg-gradient-to-r from-amber-300 via-rose-300 to-cyan-300 text-slate-950',
    aura: 'shadow-[0_0_32px_rgba(251,191,36,0.55)]',
    label: 'UR',
  },
  SSR: {
    card: 'border-amber-400/80 bg-gradient-to-br from-amber-500/25 to-orange-950/50',
    badge: 'bg-amber-400 text-slate-950',
    aura: 'shadow-[0_0_22px_rgba(245,158,11,0.4)]',
    label: 'SSR',
  },
  SR: {
    card: 'border-violet-400/70 bg-gradient-to-br from-violet-500/20 to-indigo-950/50',
    badge: 'bg-violet-400 text-slate-950',
    aura: 'shadow-[0_0_16px_rgba(167,139,250,0.3)]',
    label: 'SR',
  },
  R: {
    card: 'border-sky-400/50 bg-slate-900/90',
    badge: 'bg-sky-400 text-slate-950',
    aura: '',
    label: 'R',
  },
};

function getItemPortrait(item: GachaItem): string | undefined {
  if (item.type !== 'character') return undefined;
  const lower = item.id.toLowerCase();
  const keys = ['orsted', 'rudeus', 'eris', 'roxy', 'sylphie', 'ruijerd', 'paul', 'zanoba', 'nanahoshi'];
  const key = keys.find((k) => lower.includes(k));
  return key ? getPortrait(key) : undefined;
}

export const GachaShopModal: React.FC<GachaShopModalProps> = ({
  onOpenShop,
  onClose,
}) => {
  const { state, rollGacha, equipItem } = useGameStore();
  const [selectedBannerId, setSelectedBannerId] = useState(GACHA_BANNERS[0].id);
  const [viewMode, setViewMode] = useState<'summon' | 'history'>('summon');
  const [revealPulls, setRevealPulls] = useState<GachaPullRecord[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const banner = useMemo(
    () => GACHA_BANNERS.find((b) => b.id === selectedBannerId) ?? GACHA_BANNERS[0],
    [selectedBannerId]
  );

  const featuredItems = useMemo(
    () =>
      banner.featuredIds
        .map((id) => GACHA_ITEMS.find((item) => item.id === id))
        .filter((item): item is GachaItem => Boolean(item)),
    [banner]
  );

  const highestRevealRarity = useMemo<Rarity>(() => {
    if (!revealPulls || revealPulls.length === 0) return 'R';
    if (revealPulls.some((p) => p.rarity === 'UR')) return 'UR';
    if (revealPulls.some((p) => p.rarity === 'SSR')) return 'SSR';
    if (revealPulls.some((p) => p.rarity === 'SR')) return 'SR';
    return 'R';
  }, [revealPulls]);

  const handleRoll = (count: 1 | 10) => {
    setErrorMsg(null);
    const res = rollGacha(banner.id, count);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Không thể triệu hồi.');
      playSfx('hit', state.audioEnabled);
      return;
    }

    const hasHigh = res.pulls.some((p) => p.rarity === 'UR' || p.rarity === 'SSR');
    playSfx(hasHigh ? 'gacha_ssr' : 'gacha_normal', state.audioEnabled);
    setRevealPulls(res.pulls);
  };

  const isEquipped = (item: GachaItem) => {
    if (item.type === 'character') return state.equippedCharacterId === item.id;
    if (item.type === 'pet') return state.equippedPetId === item.id;
    return state.equippedWeaponId === item.id;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-purple-400/40 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-purple-950/70 via-slate-900 to-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-400/50 bg-purple-500/20 text-purple-300">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-amber-200">
                Vòng Tròn Triệu Hồi Ma Pháp (Gacha 3D)
              </h2>
              <p className="text-xs text-slate-400">
                Triệu hồi Skin Anh Hùng, Thú Cưng 3D & Thánh Tích cộng dồn EXP / Kim Cương
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-slate-900 px-3 py-1.5 text-xs font-bold text-cyan-200">
              <Diamond className="h-3.5 w-3.5 text-cyan-400" />
              <span>{state.diamonds.toLocaleString('vi-VN')}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShop();
                }}
                className="ml-1 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950 hover:brightness-110 cursor-pointer"
              >
                + Nạp
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-purple-400/40 bg-slate-900 px-3 py-1.5 text-xs font-bold text-purple-200">
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
              <span>{state.starlightDust}</span>
            </div>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'summon' ? 'history' : 'summon'))}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                viewMode === 'history'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Lịch Sử ({state.gachaHistory.length})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-400 transition hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        {viewMode === 'history' ? (
          <div className="flex-1 overflow-y-auto p-5">
            <h3 className="font-display text-sm font-bold text-amber-200">
              Lịch Sử Triệu Hồi Gần Nhất (Tối đa 100 lượt)
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {state.gachaHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Bạn chưa thực hiện lượt triệu hồi nào.</p>
              ) : (
                state.gachaHistory.map((rec) => {
                  const item = GACHA_ITEMS.find((i) => i.id === rec.itemId);
                  const style = RARITY_REVEAL_STYLE[rec.rarity];
                  return (
                    <div
                      key={rec.id}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${style.card}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                          >
                            {rec.rarity}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-100">
                            {item?.nameVn ?? rec.itemId}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {new Date(rec.timestamp).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      {rec.isDuplicate && (
                        <span className="shrink-0 rounded-lg bg-purple-500/25 px-2 py-0.5 text-[10px] font-bold text-purple-200">
                          +{rec.dustGained} ✨
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-y-auto p-5">
            {/* Banner Tabs */}
            <div className="flex flex-wrap gap-2">
              {GACHA_BANNERS.map((b) => {
                const active = b.id === banner.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedBannerId(b.id);
                      setErrorMsg(null);
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                        : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {b.itemTypeFilter === 'character' ? (
                      <User className="h-3.5 w-3.5" />
                    ) : b.itemTypeFilter === 'pet' ? (
                      <PawPrint className="h-3.5 w-3.5" />
                    ) : (
                      <Sword className="h-3.5 w-3.5" />
                    )}
                    <span>{b.titleVn}</span>
                  </button>
                );
              })}
            </div>

            {/* Banner Hero Card */}
            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-slate-900 lg:col-span-7">
                <img
                  src={banner.bannerImage}
                  alt={banner.titleVn}
                  className="h-64 w-full object-cover sm:h-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-gradient-to-r from-amber-400 to-rose-400 px-3 py-0.5 text-[10px] font-extrabold uppercase text-slate-950">
                      Rate-Up Banner
                    </span>
                    <span className="rounded-full border border-purple-400/50 bg-purple-950/75 px-3 py-0.5 text-[10px] font-bold text-purple-200">
                      Bảo Hiểm UR: {state.gachaPityCounter} / {banner.pityLimit}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-extrabold text-white drop-shadow">
                    {banner.titleVn}
                  </h3>
                  <p className="mt-1 text-xs text-slate-200">{banner.subtitleVn}</p>

                  {/* Pity Progress */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-400 via-pink-400 to-amber-300 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((state.gachaPityCounter / banner.pityLimit) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Right: Rates, Featured & Summon Buttons */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                    <Info className="h-4 w-4 text-amber-400" />
                    <span>Tỉ Lệ Rơi & Nhân Vật / Trang Bị Tiêu Điểm</span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 py-1.5">
                      <div className="font-extrabold text-amber-300">UR</div>
                      <div className="text-slate-200">2.5%</div>
                    </div>
                    <div className="rounded-lg border border-orange-400/40 bg-orange-500/15 py-1.5">
                      <div className="font-extrabold text-orange-300">SSR</div>
                      <div className="text-slate-200">8.0%</div>
                    </div>
                    <div className="rounded-lg border border-violet-400/40 bg-violet-500/15 py-1.5">
                      <div className="font-extrabold text-violet-300">SR</div>
                      <div className="text-slate-200">25.0%</div>
                    </div>
                    <div className="rounded-lg border border-sky-400/40 bg-sky-500/15 py-1.5">
                      <div className="font-extrabold text-sky-300">R</div>
                      <div className="text-slate-200">64.5%</div>
                    </div>
                  </div>

                  <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                    {featuredItems.map((item) => {
                      const style = RARITY_REVEAL_STYLE[item.rarity];
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                            >
                              {item.rarity}
                            </span>
                            <span className="truncate font-semibold text-slate-100">
                              {item.nameVn}
                            </span>
                          </div>
                          <span className="shrink-0 text-[10px] text-emerald-300">
                            +{item.expBonusPct}% EXP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {errorMsg && (
                  <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
                    <span>{errorMsg}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenShop();
                      }}
                      className="ml-2 shrink-0 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
                    >
                      Nạp Ngay
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleRoll(1)}
                    className="flex flex-col items-center justify-center rounded-2xl border border-sky-400/50 bg-gradient-to-b from-sky-500/25 to-slate-900 py-3.5 transition hover:border-sky-300 hover:brightness-110 cursor-pointer"
                  >
                    <span className="font-display text-sm font-bold text-sky-100">
                      Triệu Hồi x1
                    </span>
                    <span className="mt-1 flex items-center gap-1 font-mono-code text-xs font-bold text-cyan-300">
                      <Diamond className="h-3.5 w-3.5" /> {banner.costSingle}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRoll(10)}
                    className="animate-gold-glow flex flex-col items-center justify-center rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 py-3.5 text-slate-950 transition hover:brightness-110 cursor-pointer"
                  >
                    <span className="font-display text-sm font-extrabold">
                      Triệu Hồi x10
                    </span>
                    <span className="mt-1 flex items-center gap-1 font-mono-code text-xs font-extrabold">
                      <Diamond className="h-3.5 w-3.5" />{' '}
                      {banner.costTen.toLocaleString('vi-VN')} (Bảo đảm SR+)
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dramatic Summon Reveal Overlay */}
        {revealPulls && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/95 p-5 backdrop-blur-xl">
            <div
              className={`mb-4 rounded-full px-5 py-1.5 text-xs font-extrabold uppercase tracking-widest ${
                RARITY_REVEAL_STYLE[highestRevealRarity].badge
              } ${RARITY_REVEAL_STYLE[highestRevealRarity].aura}`}
            >
              {highestRevealRarity === 'UR'
                ? '★ THIÊN THẠCH TỐI THƯỢNG UR XUẤT HIỆN! ★'
                : highestRevealRarity === 'SSR'
                  ? '✦ ÁNH SÁNG HUYỀN THOẠI SSR! ✦'
                  : 'Triệu Hồi Hoàn Tất'}
            </div>

            <div
              className={`grid w-full max-w-5xl gap-3 overflow-y-auto py-2 ${
                revealPulls.length === 1
                  ? 'max-w-sm grid-cols-1'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
              }`}
            >
              {revealPulls.map((pull) => {
                const item = GACHA_ITEMS.find((i) => i.id === pull.itemId);
                if (!item) return null;
                const style = RARITY_REVEAL_STYLE[pull.rarity];
                const portrait = getItemPortrait(item);
                const equipped = isEquipped(item);

                return (
                  <div
                    key={pull.id}
                    className={`animate-summon-reveal flex flex-col justify-between rounded-2xl border p-3 ${style.card} ${style.aura}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                        >
                          {pull.rarity}
                        </span>
                        {pull.isDuplicate ? (
                          <span className="rounded bg-purple-500/30 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                            Trùng +{pull.dustGained} ✨
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                            MỚI!
                          </span>
                        )}
                      </div>

                      <div
                        className={`mt-2.5 flex items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950/70 ${
                          revealPulls.length === 1 ? 'h-56' : 'h-32'
                        }`}
                      >
                        {portrait ? (
                          <img
                            src={portrait}
                            alt={item.nameVn}
                            className="h-full w-full object-contain"
                          />
                        ) : item.type === 'pet' ? (
                          <PawPrint className="h-8 w-8 text-purple-300" />
                        ) : (
                          <Sword className="h-8 w-8 text-amber-300" />
                        )}
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs font-bold text-slate-100">
                        {item.nameVn}
                      </p>
                      <p className="mt-0.5 text-[10px] text-emerald-300">
                        +{item.expBonusPct}% EXP • +{item.diamondBonusPct}% 💎
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={equipped}
                      onClick={() => {
                        equipItem(item.id);
                        playSfx('click', state.audioEnabled);
                      }}
                      className={`mt-2.5 flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                        equipped
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="h-3 w-3" /> Đang dùng
                        </>
                      ) : (
                        'Trang bị ngay'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setRevealPulls(null)}
              className="mt-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-8 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110 cursor-pointer"
            >
              Xác Nhận & Tiếp Tục
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
