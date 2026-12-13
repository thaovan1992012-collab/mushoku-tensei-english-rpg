import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Diamond,
  Gift,
  History,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import { BANK_INFO, DIAMOND_PACKAGES } from '../data/gachaCatalog';
import { playSfx } from '../engine/voiceEngine';
import { useGameStore } from '../store/gameStore';
import type { PaymentOrder } from '../types/game';

interface DiamondShopModalProps {
  onOpenAdmin: () => void;
  onClose: () => void;
}

export const DiamondShopModal: React.FC<DiamondShopModalProps> = ({
  onOpenAdmin,
  onClose,
}) => {
  const { state, createVietQrOrder, redeemVoucher } = useGameStore();

  const [selectedPkgId, setSelectedPkgId] = useState<string>(
    DIAMOND_PACKAGES[2]?.id ?? DIAMOND_PACKAGES[0].id
  );
  const [showOriginalQr, setShowOriginalQr] = useState(false);
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [latestOrder, setLatestOrder] = useState<PaymentOrder | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [orderMessage, setOrderMessage] = useState<string | null>(null);

  const [voucherCode, setVoucherCode] = useState('');
  const [voucherFeedback, setVoucherFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const selectedPkg = useMemo(
    () => DIAMOND_PACKAGES.find((p) => p.id === selectedPkgId) ?? DIAMOND_PACKAGES[0],
    [selectedPkgId]
  );

  const displayTransferCode = useMemo(() => {
    if (latestOrder && latestOrder.packageId === selectedPkg.id) {
      return latestOrder.transferCode;
    }
    const suffix = Math.round(selectedPkg.priceVnd / 1000)
      .toString()
      .padStart(4, '0');
    return `MT85-${suffix}`;
  }, [latestOrder, selectedPkg]);

  const vietQrUrl = useMemo(() => {
    return `https://img.vietqr.io/image/${BANK_INFO.bankId}-${BANK_INFO.accountNumber}-compact2.png?amount=${selectedPkg.priceVnd}&addInfo=${encodeURIComponent(
      displayTransferCode
    )}&accountName=HOANG%20ANH%20TUAN`;
  }, [selectedPkg.priceVnd, displayTransferCode]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      playSfx('click', state.audioEnabled);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(key);
    }
  };

  const handleCreateOrder = () => {
    const res = createVietQrOrder(selectedPkg.id);
    if (res.ok && res.order) {
      setLatestOrder(res.order);
      setOrderMessage(
        `Đã tạo đơn ${res.order.transferCode} (${res.order.diamondsTotal.toLocaleString(
          'vi-VN'
        )} 💎). Vui lòng chuyển khoản đúng nội dung ${res.order.transferCode} và báo Chủ Web duyệt PIN 8585!`
      );
      playSfx('victory', state.audioEnabled);
    } else {
      setOrderMessage(res.error ?? 'Không thể tạo đơn nạp.');
    }
  };

  const handleRedeemVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const res = redeemVoucher(voucherCode);
    if (res.ok) {
      playSfx('gacha_ssr', state.audioEnabled);
      setVoucherFeedback({
        ok: true,
        text: `Nhận thành công +${res.diamonds?.toLocaleString('vi-VN')} Kim Cương!`,
      });
      setVoucherCode('');
    } else {
      playSfx('hit', state.audioEnabled);
      setVoucherFeedback({
        ok: false,
        text: res.error ?? 'Mã Giftcode không hợp lệ.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/20 text-amber-300">
              <Diamond className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-amber-200">
                Thương Hội Ma Thạch — Nạp Kim Cương VietQR MB Bank
              </h2>
              <p className="text-xs text-slate-400">
                Thanh toán trực tiếp tới {BANK_INFO.bankName} • Chủ TK: {BANK_INFO.accountHolder}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-950/40 px-3 py-1.5 text-xs font-bold text-cyan-200">
              <Diamond className="h-4 w-4 text-cyan-400" />
              <span>{state.diamonds.toLocaleString('vi-VN')} 💎</span>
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

        {/* Main Content */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Packages + Voucher */}
          <div className="space-y-5 lg:col-span-7">
            <div>
              <h3 className="font-display text-sm font-bold text-amber-200">
                1. Chọn Gói Kim Cương Hoặc Thẻ Tháng VIP
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {DIAMOND_PACKAGES.map((pkg) => {
                  const isSelected = pkg.id === selectedPkg.id;
                  const total = pkg.diamonds + pkg.bonusDiamonds;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setSelectedPkgId(pkg.id);
                        setQrImgFailed(false);
                        setOrderMessage(null);
                      }}
                      className={`relative flex flex-col justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-amber-400 bg-gradient-to-br from-amber-500/20 to-orange-500/10 shadow-[0_0_20px_rgba(245,158,11,0.25)]'
                          : pkg.isMonthlyPass
                            ? 'border-purple-400/45 bg-purple-950/25 hover:border-purple-400'
                            : 'border-slate-700/80 bg-slate-900/75 hover:border-slate-500'
                      }`}
                    >
                      {pkg.badgeVn && (
                        <span
                          className={`mb-2 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            pkg.isMonthlyPass
                              ? 'bg-gradient-to-r from-purple-400 to-amber-300 text-slate-950'
                              : 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                          }`}
                        >
                          {pkg.isMonthlyPass && <Crown className="h-3 w-3" />}
                          {pkg.badgeVn}
                        </span>
                      )}

                      <div>
                        <p className="text-sm font-bold text-slate-100">{pkg.titleVn}</p>
                        <div className="mt-1.5 flex items-baseline gap-1.5">
                          <span className="font-mono-code text-xl font-extrabold text-cyan-300">
                            {total.toLocaleString('vi-VN')} 💎
                          </span>
                          <span className="text-[11px] text-emerald-300">
                            ({pkg.diamonds} + {pkg.bonusDiamonds} tặng)
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-700/60 pt-2">
                        <span className="font-mono-code text-sm font-extrabold text-amber-300">
                          {pkg.priceVnd.toLocaleString('vi-VN')}đ
                        </span>
                        {isSelected && (
                          <span className="flex items-center gap-1 text-[11px] font-bold text-amber-200">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Đang chọn
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Giftcode / Voucher Box */}
            <div className="rounded-2xl border border-purple-400/35 bg-purple-950/20 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4 text-purple-300" />
                  <h3 className="font-display text-sm font-bold text-purple-200">
                    Nhập Giftcode / Mã Nạp Kim Cương
                  </h3>
                </div>
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono-code text-[11px] font-bold text-amber-200">
                  Mã tân thủ: MUSHOKU85 (+320 💎)
                </span>
              </div>

              <form onSubmit={handleRedeemVoucher} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value)}
                  placeholder="Nhập mã ví dụ: MUSHOKU85 hoặc RANOA-XXXX-XXXX"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono-code text-xs uppercase text-slate-100 outline-none focus:border-purple-400"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-110 cursor-pointer"
                >
                  Đổi Mã
                </button>
              </form>

              {voucherFeedback && (
                <p
                  className={`mt-2 text-xs font-semibold ${
                    voucherFeedback.ok ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {voucherFeedback.text}
                </p>
              )}
            </div>

            {/* Order History */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-slate-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Lịch Sử Đơn Nạp VietQR
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdmin();
                  }}
                  className="text-[11px] font-semibold text-amber-300 hover:underline cursor-pointer"
                >
                  Chủ Web duyệt đơn (PIN 8585) →
                </button>
              </div>

              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                {state.paymentOrders.length === 0 ? (
                  <p className="text-xs text-slate-500">Chưa có giao dịch nào.</p>
                ) : (
                  state.paymentOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono-code font-bold text-amber-300">
                          {ord.transferCode}
                        </span>
                        <span className="mx-2 text-slate-600">•</span>
                        <span className="text-slate-200">{ord.packageTitle}</span>
                        <span className="ml-2 text-cyan-300">
                          (+{ord.diamondsTotal.toLocaleString('vi-VN')} 💎)
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          ord.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : ord.status === 'rejected'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {ord.status === 'approved'
                          ? 'Đã nhận 💎'
                          : ord.status === 'rejected'
                            ? 'Từ chối'
                            : 'Chờ duyệt'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right: Live VietQR MB Bank Panel */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-amber-400/40 bg-gradient-to-b from-slate-900 to-slate-950 p-5 shadow-xl">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-amber-200">
                    2. Quét Mã VietQR MB Bank
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowOriginalQr((prev) => !prev)}
                    className="flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {showOriginalQr ? 'Xem QR Tự Điền Số Tiền' : 'Xem ảnh QR gốc MB Bank'}
                  </button>
                </div>

                {/* QR Frame */}
                <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-700 bg-white p-3">
                  <img
                    src={showOriginalQr || qrImgFailed ? './assets/vietqr-mb.jpg' : vietQrUrl}
                    alt="VietQR MB Bank HOANG ANH TUAN"
                    onError={() => setQrImgFailed(true)}
                    className="max-h-64 w-auto rounded-xl object-contain"
                  />
                  <p className="mt-2 text-center text-[11px] font-bold text-slate-700">
                    {showOriginalQr || qrImgFailed
                      ? 'Ảnh QR Gốc MB Bank — HOANG ANH TUAN'
                      : `QR Tự Điền ${selectedPkg.priceVnd.toLocaleString('vi-VN')}đ • ${displayTransferCode}`}
                  </p>
                </div>

                {/* Bank Details with Copy Buttons */}
                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
                    <span className="text-slate-400">Ngân hàng</span>
                    <span className="font-bold text-slate-100">{BANK_INFO.bankName}</span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
                    <span className="text-slate-400">Số tài khoản</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code font-bold text-amber-300">
                        {BANK_INFO.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('stk', BANK_INFO.accountNumber)}
                        className="rounded-md border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:text-white cursor-pointer"
                      >
                        {copiedKey === 'stk' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
                    <span className="text-slate-400">Chủ tài khoản</span>
                    <span className="font-bold text-slate-100">{BANK_INFO.accountHolder}</span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
                    <span className="text-slate-400">Số tiền</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code font-bold text-emerald-300">
                        {selectedPkg.priceVnd.toLocaleString('vi-VN')}đ
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('amount', String(selectedPkg.priceVnd))}
                        className="rounded-md border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:text-white cursor-pointer"
                      >
                        {copiedKey === 'amount' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 py-2">
                    <span className="text-amber-200">Nội dung CK</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code font-extrabold text-amber-300">
                        {displayTransferCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('code', displayTransferCode)}
                        className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                      >
                        {copiedKey === 'code' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                </div>

                {orderMessage && (
                  <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3 text-xs leading-relaxed text-emerald-200">
                    {orderMessage}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>Tôi Đã Chuyển Khoản — Tạo Đơn Chờ Duyệt</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
