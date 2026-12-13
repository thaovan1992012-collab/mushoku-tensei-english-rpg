import React from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  Diamond,
  Gem,
  GraduationCap,
  ShieldCheck,
  Shirt,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ARC_LIST } from '../data/storyArcs';
import { getPortrait } from '../data/portraits';
import { expRequiredForLevel, useGameStore } from '../store/gameStore';
import type { ArcId } from '../types/game';

export type ActiveModalType =
  | 'story'
  | 'grimoire'
  | 'wardrobe'
  | 'gacha'
  | 'shop'
  | 'admin'
  | 'placement'
  | null;

interface NavbarHUDProps {
  activeModal: ActiveModalType;
  onOpenModal: (modal: Exclude<ActiveModalType, null>) => void;
  onToggleAudio: () => void;
}

function getPortraitKeyFromCharacterId(charId: string): string {
  const lower = charId.toLowerCase();
  const keys = ['rudeus', 'roxy', 'eris', 'sylphie', 'paul', 'ruijerd', 'nanahoshi', 'zanoba', 'orsted'];
  const found = keys.find((k) => lower.includes(k));
  return found ?? 'rudeus';
}

export const NavbarHUD: React.FC<NavbarHUDProps> = ({
  activeModal,
  onOpenModal,
  onToggleAudio,
}) => {
  const { state, setArc } = useGameStore();
  const neededExp = expRequiredForLevel(state.level);
  const expPct = Math.min(100, Math.round((state.exp / Math.max(1, neededExp)) * 100));
  const portraitSrc = getPortrait(getPortraitKeyFromCharacterId(state.equippedCharacterId));
  const pendingOrdersCount = state.paymentOrders.filter((o) => o.status === 'pending').length;

  const navItems: {
    id: Exclude<ActiveModalType, null>;
    label: string;
    icon: React.ReactNode;
    highlight?: string;
    badge?: number;
  }[] = [
    {
      id: 'story',
      label: 'Cốt Truyện',
      icon: <BookOpen className="h-3.5 w-3.5" />,
      highlight: 'hover:border-sky-400/60 hover:text-sky-200',
    },
    {
      id: 'grimoire',
      label: 'Ma Pháp Thư',
      icon: <Sparkles className="h-3.5 w-3.5" />,
      highlight: 'hover:border-emerald-400/60 hover:text-emerald-200',
    },
    {
      id: 'wardrobe',
      label: 'Tủ Đồ 3D',
      icon: <Shirt className="h-3.5 w-3.5" />,
      highlight: 'hover:border-indigo-400/60 hover:text-indigo-200',
    },
    {
      id: 'gacha',
      label: 'Triệu Hồi',
      icon: <Crown className="h-3.5 w-3.5" />,
      highlight: 'hover:border-purple-400/60 hover:text-purple-200',
    },
    {
      id: 'shop',
      label: 'Shop 💎',
      icon: <Gem className="h-3.5 w-3.5" />,
      highlight: 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25',
    },
    {
      id: 'admin',
      label: 'Chủ Web',
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
      highlight: 'hover:border-rose-400/60 hover:text-rose-200',
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
    {
      id: 'placement',
      label: 'Test Trình Độ',
      icon: <GraduationCap className="h-3.5 w-3.5" />,
      highlight: 'hover:border-teal-400/60 hover:text-teal-200',
    },
  ];

  return (
    <header className="pointer-events-auto fixed inset-x-0 top-0 z-30 border-b border-amber-500/20 bg-slate-950/85 backdrop-blur-xl shadow-[0_6px_30px_rgba(0,0,0,0.6)]">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2">
        {/* Left: Player Profile + IELTS Band + 7 Worlds Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-700/70 bg-slate-900/80 px-2.5 py-1.5">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-amber-400/60 bg-slate-800 shadow-inner">
              {portraitSrc ? (
                <img
                  src={portraitSrc}
                  alt={state.playerName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-600 to-indigo-800 font-display text-sm font-bold text-white">
                  {state.playerName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 rounded bg-amber-500 px-1 text-[9px] font-bold text-slate-950">
                Lv.{state.level}
              </span>
            </div>

            <div className="min-w-[110px]">
              <div className="flex items-center gap-1.5">
                <span className="max-w-[115px] truncate text-xs font-bold text-slate-100">
                  {state.playerName}
                </span>
                {state.vipMonthlyActive && (
                  <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/40">
                    VIP
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all duration-300"
                    style={{ width: `${expPct}%` }}
                  />
                </div>
                <span className="font-mono-code text-[10px] text-slate-400">
                  {state.exp}/{neededExp}
                </span>
              </div>
            </div>
          </div>

          {/* Glowing IELTS Band Badge */}
          <div className="animate-mana-pulse flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-950/60 px-3 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
              IELTS Band
            </span>
            <span className="font-display text-base font-extrabold text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]">
              {state.estimatedIeltsBand.toFixed(1)}
            </span>
            <span className="text-[10px] text-slate-400">/ 8.5</span>
          </div>

          {/* 7 Worlds Arc Selector */}
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5">
            <Compass className="h-4 w-4 shrink-0 text-amber-400" />
            <select
              aria-label="Chọn thế giới 3D"
              value={state.currentArc}
              onChange={(e) => setArc(e.target.value as ArcId)}
              className="max-w-[215px] cursor-pointer bg-transparent text-xs font-semibold text-slate-100 outline-none"
            >
              {ARC_LIST.map((arc) => (
                <option key={arc.id} value={arc.id} className="bg-slate-900 text-slate-100">
                  {arc.order}. {arc.nameVn} ({arc.bandRange})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center/Right: Currencies + Audio + Quick Nav */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Diamonds & + Nap */}
          <div className="flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-slate-900/90 pl-2.5 pr-1 py-1">
            <Diamond className="h-3.5 w-3.5 text-cyan-400" />
            <span className="font-mono-code text-xs font-bold text-cyan-200">
              {state.diamonds.toLocaleString('vi-VN')}
            </span>
            <button
              type="button"
              onClick={() => onOpenModal('shop')}
              className="ml-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-2 py-0.5 text-[11px] font-bold text-slate-950 transition hover:brightness-110 cursor-pointer"
            >
              + Nạp
            </button>
          </div>

          {/* Starlight Dust */}
          <div
            title="Bụi Tinh Tú (nhận từ Gacha trùng hoặc tặng quà NPC)"
            className="flex items-center gap-1 rounded-xl border border-purple-500/35 bg-slate-900/90 px-2.5 py-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-purple-300" />
            <span className="font-mono-code text-xs font-bold text-purple-200">
              {state.starlightDust.toLocaleString('vi-VN')}
            </span>
          </div>

          {/* Audio/BGM Toggle */}
          <button
            type="button"
            onClick={onToggleAudio}
            title={state.audioEnabled && state.bgmEnabled ? 'Tắt âm thanh & nhạc nền' : 'Bật âm thanh & nhạc nền'}
            className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              state.audioEnabled && state.bgmEnabled
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            {state.audioEnabled && state.bgmEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden xl:inline">
              {state.audioEnabled && state.bgmEnabled ? 'BGM On' : 'Muted'}
            </span>
          </button>

          {/* Quick Nav Buttons */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => {
              const isActive = activeModal === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenModal(item.id)}
                  className={`relative flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                      : item.highlight ??
                        'border-slate-700/80 bg-slate-900/85 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
