import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Lock,
  PawPrint,
  Shirt,
  Sparkles,
  Sword,
  X,
} from 'lucide-react';
import { GACHA_ITEMS } from '../data/gachaCatalog';
import { getPortrait } from '../data/portraits';
import { playSfx } from '../engine/voiceEngine';
import { useGameStore } from '../store/gameStore';
import type { GachaItem, GachaItemType, Rarity } from '../types/game';

interface WardrobeModalProps {
  onOpenGacha: () => void;
  onClose: () => void;
}

const RARITY_STYLE: Record<
  Rarity,
  { border: string; badge: string; glow: string; label: string }
> = {
  UR: {
    border: 'border-amber-400/70 bg-gradient-to-br from-amber-500/15 via-rose-500/10 to-purple-500/15',
    badge: 'bg-gradient-to-r from-amber-400 via-pink-400 to-cyan-300 text-slate-950',
    glow: 'shadow-[0_0_20px_rgba(251,191,36,0.28)]',
    label: 'UR • Tối Thượng',
  },
  SSR: {
    border: 'border-amber-500/50 bg-amber-950/20',
    badge: 'bg-amber-400 text-slate-950',
    glow: 'shadow-[0_0_15px_rgba(245,158,11,0.18)]',
    label: 'SSR • Huyền Thoại',
  },
  SR: {
    border: 'border-violet-400/50 bg-violet-950/20',
    badge: 'bg-violet-400 text-slate-950',
    glow: '',
    label: 'SR • Tinh Anh',
  },
  R: {
    border: 'border-sky-400/40 bg-slate-900/80',
    badge: 'bg-sky-400 text-slate-950',
    glow: '',
    label: 'R • Khởi Đầu',
  },
};

const RARITY_ORDER: Record<Rarity, number> = { UR: 0, SSR: 1, SR: 2, R: 3 };

function getCharacterPreviewPortrait(item: GachaItem): string | undefined {
  if (item.type !== 'character') return undefined;
  const lower = item.id.toLowerCase();
  const keys = ['orsted', 'rudeus', 'eris', 'roxy', 'sylphie', 'ruijerd', 'paul', 'zanoba', 'nanahoshi'];
  const key = keys.find((k) => lower.includes(k));
  return key ? getPortrait(key) : undefined;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  onOpenGacha,
  onClose,
}) => {
  const { state, equippedBonuses, equipItem } = useGameStore();
  const [activeTab, setActiveTab] = useState<GachaItemType>('character');

  const items = useMemo(() => {
    const ownedSet = new Set(state.ownedItemIds);
    return GACHA_ITEMS.filter((item) => item.type === activeTab).sort((a, b) => {
      const aOwned = ownedSet.has(a.id) ? 0 : 1;
      const bOwned = ownedSet.has(b.id) ? 0 : 1;
      if (aOwned !== bOwned) return aOwned - bOwned;
      return RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];
    });
  }, [activeTab, state.ownedItemIds]);

  const equippedIdForTab =
    activeTab === 'character'
      ? state.equippedCharacterId
      : activeTab === 'pet'
        ? state.equippedPetId
        : state.equippedWeaponId;

  const tabs: { id: GachaItemType; label: string; icon: React.ReactNode }[] = [
    { id: 'character', label: 'Nhân Vật & Skin', icon: <Shirt className="h-4 w-4" /> },
    { id: 'pet', label: 'Thú Cưng 3D', icon: <PawPrint className="h-4 w-4" /> },
    { id: 'weapon', label: 'Vũ Khí Ma Pháp', icon: <Sword className="h-4 w-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-md">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-indigo-400/35 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-indigo-950/70 via-slate-900 to-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/40 bg-indigo-500/20 text-indigo-300">
              <Shirt className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-amber-200">
                Tủ Đồ 3D & Trang Bị Chuyển Sinh
              </h2>
              <p className="text-xs text-slate-400">
                Trang bị thay đổi trực tiếp mô hình 3D trong thế giới & cộng dồn chỉ số IELTS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-xs">
              <span className="text-slate-300">Tổng Bonus đang bật: </span>
              <span className="font-bold text-emerald-300">+{equippedBonuses.expBonusPct}% EXP</span>
              <span className="mx-1.5 text-slate-600">•</span>
              <span className="font-bold text-cyan-300">+{equippedBonuses.diamondBonusPct}% 💎</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-400 transition hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/60 px-5 py-3">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGacha();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-purple-400/50 bg-purple-500/20 px-3 py-2 text-xs font-bold text-purple-200 transition hover:bg-purple-500/30 cursor-pointer"
          >
            <Crown className="h-3.5 w-3.5" />
            <span>Mở Triệu Hồi Gacha</span>
          </button>
        </div>

        {/* Item Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const isOwned = state.ownedItemIds.includes(item.id);
              const isEquipped = equippedIdForTab === item.id;
              const style = RARITY_STYLE[item.rarity];
              const portrait = getCharacterPreviewPortrait(item);

              return (
                <div
                  key={item.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-4 transition ${style.border} ${style.glow} ${
                    !isOwned ? 'opacity-70 grayscale-[35%]' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${style.badge}`}
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {style.label}
                      </span>
                      {isEquipped && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                          <Check className="h-3 w-3" /> Đang Trang Bị
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-900">
                        {portrait ? (
                          <img
                            src={portrait}
                            alt={item.nameVn}
                            className="h-full w-full object-cover"
                          />
                        ) : item.type === 'pet' ? (
                          <PawPrint className="h-6 w-6 text-purple-300" />
                        ) : item.type === 'weapon' ? (
                          <Sword className="h-6 w-6 text-amber-300" />
                        ) : (
                          <span className="font-display text-lg font-bold text-sky-300">
                            {item.name.slice(0, 1)}
                          </span>
                        )}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-100">{item.nameVn}</h3>
                        <p className="text-[11px] text-slate-400">{item.name}</p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-slate-300">
                      {item.descriptionVn}
                    </p>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="rounded-xl border border-slate-700/70 bg-slate-950/70 px-3 py-2 text-[11px] font-semibold text-emerald-300">
                      {item.passiveBonusVn}
                    </div>

                    {isOwned ? (
                      <button
                        type="button"
                        disabled={isEquipped}
                        onClick={() => {
                          equipItem(item.id);
                          playSfx('click', state.audioEnabled);
                        }}
                        className={`w-full rounded-xl py-2 text-xs font-bold transition ${
                          isEquipped
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 cursor-default'
                            : 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white hover:brightness-110 cursor-pointer'
                        }`}
                      >
                        {isEquipped ? 'Đang Hiển Thị Trong Thế Giới 3D' : 'Trang Bị Ngay'}
                      </button>
                    ) : (
                      <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <Lock className="h-3.5 w-3.5 text-slate-500" />
                          Chưa sở hữu
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenGacha();
                          }}
                          className="font-bold text-purple-300 hover:underline cursor-pointer"
                        >
                          Triệu Hồi →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
