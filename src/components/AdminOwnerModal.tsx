import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Ticket,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { BANK_INFO } from '../data/gachaCatalog';
import { playSfx } from '../engine/voiceEngine';
import { useGameStore } from '../store/gameStore';

interface AdminOwnerModalProps {
  onClose: () => void;
}

export const AdminOwnerModal: React.FC<AdminOwnerModalProps> = ({ onClose }) => {
  const {
    state,
    approveOrder,
    rejectOrder,
    generateVoucher,
    exportSaveCode,
    importSaveCode,
    resetProgress,
  } = useGameStore();

  const [pinInput, setPinInput] = useState('');
  const [unlockedPin, setUnlockedPin] = useState<string | null>(null);
  const [pinError, setPinError] = useState('');

  const [voucherDiamonds, setVoucherDiamonds] = useState(500);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saveCodeInput, setSaveCodeInput] = useState('');
  const [exportedCode, setExportedCode] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const revenueStats = useMemo(() => {
    let pendingVnd = 0;
    let approvedVnd = 0;
    let pendingCount = 0;
    let approvedCount = 0;

    for (const order of state.paymentOrders) {
      if (order.status === 'pending') {
        pendingVnd += order.amountVnd;
        pendingCount += 1;
      } else if (order.status === 'approved') {
        approvedVnd += order.amountVnd;
        approvedCount += 1;
      }
    }
    return { pendingVnd, approvedVnd, pendingCount, approvedCount };
  }, [state.paymentOrders]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === BANK_INFO.ownerPin) {
      setUnlockedPin(pinInput.trim());
      setPinError('');
      playSfx('victory', state.audioEnabled);
    } else {
      setPinError('Mã PIN không chính xác! Vui lòng kiểm tra lại.');
      playSfx('hit', state.audioEnabled);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatusMessage(`Đã sao chép ${label}!`);
    } catch {
      setStatusMessage(`Mã của bạn: ${text}`);
    }
  };

  const handleApprove = (orderId: string) => {
    if (!unlockedPin) return;
    const res = approveOrder(orderId, unlockedPin);
    if (res.ok) {
      playSfx('levelup', state.audioEnabled);
      setStatusMessage('Đã duyệt đơn chuyển khoản và cộng Kim Cương cho người chơi!');
    } else {
      setStatusMessage(res.error ?? 'Lỗi duyệt đơn.');
    }
  };

  const handleReject = (orderId: string) => {
    if (!unlockedPin) return;
    const res = rejectOrder(orderId, unlockedPin);
    if (res.ok) {
      playSfx('click', state.audioEnabled);
      setStatusMessage('Đã từ chối đơn hàng.');
    } else {
      setStatusMessage(res.error ?? 'Lỗi từ chối đơn.');
    }
  };

  const handleCreateVoucher = () => {
    if (!unlockedPin) return;
    const res = generateVoucher(voucherDiamonds, unlockedPin);
    if (res.ok && res.voucher) {
      playSfx('gacha_normal', state.audioEnabled);
      setStatusMessage(`Đã tạo Giftcode ${res.voucher.code} (+${res.voucher.diamonds} 💎)`);
    } else {
      setStatusMessage(res.error ?? 'Không thể tạo Giftcode.');
    }
  };

  const handleExport = () => {
    const code = exportSaveCode();
    setExportedCode(code);
    void handleCopy(code, 'Save Code tiến trình');
  };

  const handleImport = () => {
    if (!saveCodeInput.trim()) return;
    const res = importSaveCode(saveCodeInput);
    if (res.ok) {
      playSfx('victory', state.audioEnabled);
      setStatusMessage('Khôi phục tiến trình thành công!');
      setSaveCodeInput('');
    } else {
      setStatusMessage(res.error ?? 'Save Code không hợp lệ.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-rose-400/35 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-rose-950/60 via-slate-900 to-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-amber-200">
                Bảng Điều Khiển Chủ Sở Hữu — {BANK_INFO.accountHolder}
              </h2>
              <p className="text-xs text-slate-400">
                Quản lý đơn nạp VietQR {BANK_INFO.bankName} ({BANK_INFO.accountNumber}) • Phát hành Giftcode
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-400 transition hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {!unlockedPin ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <form
              onSubmit={handleUnlock}
              className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-slate-900/90 p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                <Lock className="h-7 w-7" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-100">
                Xác Thực Chủ Website (Owner PIN)
              </h3>
              <p className="mt-1.5 text-xs text-slate-400">
                Nhập mã PIN quản trị của chủ tài khoản {BANK_INFO.accountHolder} để duyệt đơn chuyển khoản & tạo mã nạp.
              </p>

              <div className="mt-5">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Nhập mã PIN (gợi ý demo: 8585)"
                  autoFocus
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-center font-mono-code text-lg tracking-[0.35em] text-amber-200 outline-none focus:border-amber-400"
                />
                {pinError && (
                  <p className="mt-2 text-xs font-semibold text-rose-400">{pinError}</p>
                )}
              </div>

              <button
                type="submit"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3 text-sm font-bold text-slate-950 transition hover:brightness-110 cursor-pointer"
              >
                <KeyRound className="h-4 w-4" />
                <span>Mở Khóa Bảng Quản Trị</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {statusMessage && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
                <span>{statusMessage}</span>
                <button
                  type="button"
                  onClick={() => setStatusMessage(null)}
                  className="text-emerald-300 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Revenue Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/25 p-4">
                <div className="flex items-center gap-2 text-xs text-emerald-300">
                  <Wallet className="h-4 w-4" />
                  <span>Doanh Thu Đã Duyệt</span>
                </div>
                <p className="mt-2 font-mono-code text-2xl font-extrabold text-emerald-200">
                  {revenueStats.approvedVnd.toLocaleString('vi-VN')}đ
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {revenueStats.approvedCount} đơn thành công
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/35 bg-amber-950/25 p-4">
                <div className="flex items-center gap-2 text-xs text-amber-300">
                  <Ticket className="h-4 w-4" />
                  <span>Đơn Chờ Kiểm Tra</span>
                </div>
                <p className="mt-2 font-mono-code text-2xl font-extrabold text-amber-200">
                  {revenueStats.pendingVnd.toLocaleString('vi-VN')}đ
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {revenueStats.pendingCount} đơn đang chờ duyệt
                </p>
              </div>

              <div className="rounded-2xl border border-sky-500/35 bg-sky-950/25 p-4">
                <div className="flex items-center gap-2 text-xs text-sky-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Tài Khoản Nhận Tiền</span>
                </div>
                <p className="mt-2 font-mono-code text-base font-bold text-sky-200">
                  MB Bank • {BANK_INFO.accountNumber}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  Chủ TK: {BANK_INFO.accountHolder}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Orders List */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                <h3 className="font-display text-sm font-bold text-amber-200">
                  Danh Sách Đơn Chuyển Khoản VietQR
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Đối chiếu nội dung chuyển khoản trên app MB Bank rồi bấm Duyệt để cộng Kim Cương.
                </p>

                <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {state.paymentOrders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-500">
                      Chưa có đơn nạp nào được tạo. Khách hàng có thể tạo đơn trong mục Shop 💎.
                    </div>
                  ) : (
                    state.paymentOrders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-code text-xs font-bold text-amber-300">
                                {order.transferCode}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  order.status === 'approved'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : order.status === 'rejected'
                                      ? 'bg-rose-500/20 text-rose-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {order.status === 'approved'
                                  ? 'Đã duyệt'
                                  : order.status === 'rejected'
                                    ? 'Từ chối'
                                    : 'Chờ duyệt'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-semibold text-slate-200">
                              {order.packageTitle} • +{order.diamondsTotal.toLocaleString('vi-VN')} 💎
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {order.amountVnd.toLocaleString('vi-VN')}đ •{' '}
                              {new Date(order.createdAt).toLocaleString('vi-VN')}
                            </p>
                          </div>

                          {order.status === 'pending' && (
                            <div className="flex shrink-0 gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleApprove(order.id)}
                                className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Duyệt
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReject(order.id)}
                                className="flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Huỷ
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Generate Voucher / Giftcode */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                <h3 className="font-display text-sm font-bold text-purple-200">
                  Tạo Mã Nạp / Giftcode Cho Khách Hàng
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Tạo mã RANOA-XXXX-XXXX để gửi cho người chơi đã chuyển khoản từ thiết bị khác.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {[180, 500, 1200, 2500, 7000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVoucherDiamonds(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        voucherDiamonds === preset
                          ? 'border-purple-400 bg-purple-500/25 text-purple-200'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {preset} 💎
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={voucherDiamonds}
                    onChange={(e) => setVoucherDiamonds(Number(e.target.value))}
                    className="w-32 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono-code text-sm text-cyan-200 outline-none focus:border-purple-400"
                  />
                  <button
                    type="button"
                    onClick={handleCreateVoucher}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 px-4 py-2 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
                  >
                    <Ticket className="h-4 w-4" />
                    Phát Hành Giftcode
                  </button>
                </div>

                <div className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1">
                  {state.generatedVouchers.map((v) => (
                    <div
                      key={v.code}
                      className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-950 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono-code font-bold text-amber-300">{v.code}</span>
                        <span className="ml-2 text-cyan-300">+{v.diamonds} 💎</span>
                        {v.redeemedAt && (
                          <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                            Đã dùng
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(v.code, v.code)}
                        className="flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Backup & Restore + Reset */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-sky-200">
                    Sao Lưu & Khôi Phục Tiến Trình (Cross-Device Save Code)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Xuất mã lưu trữ để chuyển dữ liệu học IELTS & nhân vật sang máy tính/điện thoại khác.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Xuất & Copy Save Code
                  </button>

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Toàn Bộ Dữ Liệu
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          resetProgress();
                          setConfirmReset(false);
                          setStatusMessage('Đã reset toàn bộ tiến trình về trạng thái khởi đầu.');
                        }}
                        className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Xác Nhận Reset!
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {exportedCode && (
                <textarea
                  readOnly
                  value={exportedCode}
                  rows={2}
                  className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 font-mono-code text-[11px] text-slate-300"
                />
              )}

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={saveCodeInput}
                  onChange={(e) => setSaveCodeInput(e.target.value)}
                  placeholder="Dán mã MTIELTS1:... vào đây để khôi phục..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono-code text-xs text-slate-200 outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={handleImport}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Khôi Phục
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
