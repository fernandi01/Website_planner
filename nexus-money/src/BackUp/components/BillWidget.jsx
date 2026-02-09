// src/components/BillWidget.jsx
import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

const formatRupiah = (num) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(num);

const BillWidget = ({ wallets, onUpdate, setFullScreenMode }) => {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [notif, setNotif] = useState(null);

  // Form State
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("1");
  const [type, setType] = useState("subscription");
  const [selectedWalletId, setSelectedWalletId] = useState(""); // PILIH DOMPET

  // State Khusus Cicilan
  const [instCurrent, setInstCurrent] = useState("");
  const [instTotal, setInstTotal] = useState("");

  useEffect(() => {
    fetchBills();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallets]);

  // FUNGSI BUKA TUTUP MODAL
  const toggleModal = (isOpen) => {
    setShowModal(isOpen);
    if (setFullScreenMode) {
      setFullScreenMode(isOpen);
    }
  };

  const fetchBills = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("bills")
      .select("*")
      .order("due_date", { ascending: true });

    if (!error) {
      setBills(data);
      checkAutoPay(data);
    }
    setLoading(false);
  };

  // --- 🧠 LOGIKA AUTO-PAY CERDAS ---
  const checkAutoPay = async (billsData) => {
    if (!wallets || wallets.length === 0) return;

    const today = new Date();
    const currentDay = today.getDate();
    const currentMonthKey = `${today.getFullYear()}-${today.getMonth() + 1}`;
    const lastDayOfThisMonth = new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0,
    ).getDate();

    let autoPaidCount = 0;

    for (const bill of billsData) {
      const effectiveDueDate = Math.min(bill.due_date, lastDayOfThisMonth);

      if (
        bill.is_active &&
        currentDay >= effectiveDueDate &&
        bill.last_paid_month !== currentMonthKey
      ) {
        // 1. Tentukan Dompet Target
        let targetWallet = null;

        if (bill.wallet_id) {
          targetWallet = wallets.find((w) => w.id === bill.wallet_id);
        }

        if (!targetWallet) {
          // Backup: Main -> Bank -> Pertama
          targetWallet =
            wallets.find((w) => w.is_main) ||
            wallets.find((w) => w.type === "bank") ||
            wallets[0];
        }

        if (targetWallet) {
          console.log(`⚡ AUTO-PAY: ${bill.name} via ${targetWallet.name}`);

          // A. Potong Saldo
          await supabase
            .from("wallets")
            .update({ balance: targetWallet.balance - bill.amount })
            .eq("id", targetWallet.id);

          // B. Catat Transaksi
          await supabase.from("transactions").insert({
            user_id: (await supabase.auth.getUser()).data.user.id,
            description: `[AUTO] ${bill.name} ${
              bill.type === "installment"
                ? `(${bill.installment_current + 1}/${bill.installment_total})`
                : ""
            }`,
            amount: bill.amount,
            type: "expense",
            category: "tagihan",
            wallet_id: targetWallet.id,
            created_at: new Date().toISOString(),
          });

          // C. Update Status Tagihan
          const updatePayload = { last_paid_month: currentMonthKey };
          if (bill.type === "installment") {
            const nextInst = bill.installment_current + 1;
            updatePayload.installment_current = nextInst;
            if (nextInst >= bill.installment_total) {
              updatePayload.is_active = false;
            }
          }

          await supabase.from("bills").update(updatePayload).eq("id", bill.id);
          autoPaidCount++;
        }
      }
    }

    if (autoPaidCount > 0) {
      setNotif(`⚡ ${autoPaidCount} Tagihan terbayar otomatis!`);
      setTimeout(() => setNotif(null), 5000);
      onUpdate();
    }
  };

  // --- LOGIKA TAMPILAN WIDGET ---
  const today = new Date();
  const currentDay = today.getDate();
  const currentMonthIdx = today.getMonth();
  const currentYear = today.getFullYear();
  const lastDayOfThisMonth = new Date(
    currentYear,
    currentMonthIdx + 1,
    0,
  ).getDate();

  const upcomingBill = bills.find((b) => b.is_active);

  let displayDate = "-";
  let displayMonth = "-";
  let daysLeftText = "";

  if (upcomingBill) {
    const effectiveDue = Math.min(upcomingBill.due_date, lastDayOfThisMonth);
    let targetMonth = currentMonthIdx;
    let targetYear = currentYear;

    if (currentDay > effectiveDue) {
      targetMonth = currentMonthIdx + 1;
      if (targetMonth > 11) {
        targetMonth = 0;
        targetYear++;
      }
    }

    const targetDateObj = new Date(targetYear, targetMonth, effectiveDue);
    displayDate = effectiveDue;
    displayMonth = targetDateObj
      .toLocaleDateString("id-ID", { month: "short" })
      .toUpperCase();

    const diffTime = targetDateObj - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    daysLeftText =
      diffDays === 0
        ? "HARI INI!"
        : diffDays < 0
          ? "LUNAS"
          : `${diffDays} Hari Lagi`;
  }

  const handleSave = async (e) => {
    e.preventDefault();
    const user = (await supabase.auth.getUser()).data.user;

    const payload = {
      user_id: user.id,
      name,
      amount: parseFloat(amount),
      due_date: parseInt(dueDate),
      type,
      wallet_id: selectedWalletId || null,
    };

    if (type === "installment") {
      payload.installment_current = parseInt(instCurrent) || 0;
      payload.installment_total = parseInt(instTotal) || 12;
    }

    const { error } = await supabase.from("bills").insert(payload);
    if (!error) {
      resetForm();
      fetchBills();
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Hapus jadwal ini?")) {
      await supabase.from("bills").delete().eq("id", id);
      fetchBills();
    }
  };

  const resetForm = () => {
    setName("");
    setAmount("");
    setDueDate("1");
    setType("subscription");
    setInstCurrent("");
    setInstTotal("");
    setSelectedWalletId("");
    toggleModal(false);
  };

  const totalMonthlyBill = bills
    .filter((b) => b.is_active)
    .reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <>
      {/* WIDGET UTAMA */}
      <div className="relative z-10 my-6">
        {notif && (
          <div className="absolute -top-10 left-0 right-0 bg-emerald-500 text-white text-[10px] font-bold py-2 px-4 rounded-full shadow-lg animate-bounce text-center z-20">
            {notif}
          </div>
        )}

        <div
          onClick={() => toggleModal(true)}
          className="group relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 border border-slate-700 shadow-lg cursor-pointer transition-all hover:border-cyber-blue active:scale-95"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

          <div className="flex items-stretch min-h-[80px]">
            {/* KIRI */}
            <div className="w-20 bg-indigo-900/20 flex flex-col items-center justify-center border-r border-indigo-500/20 p-2">
              <span className="text-[9px] text-indigo-300 font-mono uppercase tracking-wider mb-1">
                NEXT
              </span>
              <span className="text-2xl font-bold text-white leading-none">
                {upcomingBill ? displayDate : "-"}
              </span>
              <span className="text-[10px] font-bold text-indigo-400 uppercase mt-1">
                {upcomingBill ? displayMonth : "-"}
              </span>
            </div>

            {/* KANAN */}
            <div className="flex-1 p-3 flex flex-col justify-center relative">
              <div className="flex justify-between items-start mb-1">
                <div>
                  <h4 className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">
                    AGENDA TAGIHAN
                  </h4>
                  {bills.length === 0 ? (
                    <p className="text-sm font-bold text-slate-500 mt-1">
                      Belum ada data.
                    </p>
                  ) : (
                    <p className="text-sm font-bold text-white mt-1 line-clamp-1">
                      {upcomingBill ? upcomingBill.name : "Semua Lunas! 🎉"}
                    </p>
                  )}
                </div>
                {upcomingBill && (
                  <div className="text-right">
                    <p className="font-mono font-bold text-sm text-emerald-400">
                      {formatRupiah(upcomingBill.amount)}
                    </p>
                    <p className="text-[9px] text-slate-500">{daysLeftText}</p>
                  </div>
                )}
              </div>

              {upcomingBill && upcomingBill.type === "installment" && (
                <div className="mt-2">
                  <div className="flex justify-between text-[9px] text-slate-400 mb-1">
                    <span>Cicilan ke-{upcomingBill.installment_current}</span>
                    <span>{upcomingBill.installment_total} Bln</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{
                        width: `${
                          (upcomingBill.installment_current /
                            upcomingBill.installment_total) *
                          100
                        }%`,
                      }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL POPUP */}
      {showModal && (
        <div className="fixed inset-0 bg-black/95 z-[100] flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full sm:max-w-md bg-slate-900 border-t sm:border border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl h-[90vh] sm:h-auto sm:max-h-[85vh] flex flex-col relative">
            <div className="flex justify-between items-center p-5 border-b border-white/5 bg-slate-900 sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-lg text-white flex items-center gap-2">
                  📑 MANAJER TAGIHAN
                </h3>
                {/* Info Total Beban */}
                <p className="text-[10px] text-slate-400 mt-1 font-mono">
                  Beban Bulan Ini:{" "}
                  <span className="text-emerald-400 font-bold">
                    {formatRupiah(totalMonthlyBill)}
                  </span>
                </p>
              </div>

              <button
                onClick={() => toggleModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {!loading &&
                bills.map((b) => (
                  <div
                    key={b.id}
                    className={`flex justify-between items-start p-4 rounded-xl border transition ${
                      b.is_active
                        ? "bg-slate-800/50 border-slate-700"
                        : "bg-slate-900 border-slate-800 opacity-60"
                    }`}
                  >
                    {/* BAGIAN KIRI: Info Utama */}
                    <div>
                      <p className="font-bold text-white text-sm">{b.name}</p>

                      {/* Baris Detail: Tanggal & Dompet */}
                      <div className="flex flex-wrap gap-2 text-[10px] text-slate-400 font-mono mt-1 mb-1">
                        <span className="bg-slate-700 px-1.5 py-0.5 rounded text-white">
                          Tgl {b.due_date}
                        </span>
                        {b.wallet_id &&
                          wallets.find((w) => w.id === b.wallet_id) && (
                            <span className="bg-blue-900/50 border border-blue-500/30 px-1.5 py-0.5 rounded text-blue-200">
                              via{" "}
                              {wallets.find((w) => w.id === b.wallet_id).name}
                            </span>
                          )}
                      </div>

                      {/* 👇 INI LANGKAH 3: INFO SISA HUTANG (YANG TADI BINGUNG) 👇 */}
                      <div className="text-[10px] text-slate-500">
                        {b.type === "installment" ? (
                          <div className="flex flex-col">
                            <span className="text-yellow-500">
                              ⏳ Cicilan ke-{b.installment_current} dari{" "}
                              {b.installment_total}
                            </span>
                            <span className="text-red-400 font-bold">
                              Sisa Hutang:{" "}
                              {formatRupiah(
                                (b.installment_total - b.installment_current) *
                                  b.amount,
                              )}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-600">
                            ♾️ Langganan Bulanan
                          </span>
                        )}
                      </div>
                    </div>

                    {/* BAGIAN KANAN: Nominal & Tombol */}
                    <div className="text-right">
                      <p className="font-mono font-bold text-sm text-white mb-2">
                        {formatRupiah(b.amount)}
                      </p>
                      <button
                        onClick={() => handleDelete(b.id)}
                        className="text-[9px] text-red-400 hover:text-red-300 border border-red-500/30 px-2 py-1 rounded"
                      >
                        HAPUS
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            <div className="p-5 bg-slate-900 border-t border-slate-700">
              <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest mb-3">
                TAMBAH BARU
              </p>
              <form onSubmit={handleSave} className="space-y-3">
                {/* 1. NAMA & TANGGAL (VERSI SIMPLE) */}
                <div className="flex gap-3">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Tagihan (ex: WiFi)"
                    className="flex-[2] bg-black/40 border border-slate-700 rounded-xl p-3 text-xs text-white focus:border-indigo-500 outline-none"
                    required
                  />

                  {/* KEMBALI KE DROPDOWN SIMPLE */}
                  <select
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="flex-1 bg-black/40 border border-slate-700 rounded-xl p-3 text-xs text-white outline-none text-center cursor-pointer"
                  >
                    {[...Array(31)].map((_, i) => (
                      <option key={i} value={i + 1}>
                        Tgl {i + 1}
                      </option>
                    ))}
                  </select>
                </div>

                {/* DISCLAIMER (DIPERTAHANKAN) */}
                <p className="text-[9px] text-slate-500 italic px-1 -mt-1">
                  *Jika bulan pendek (Feb), tgl 31 otomatis maju ke tgl 28.
                </p>

                {/* 2. NOMINAL & TIPE */}
                <div className="flex gap-3">
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Rp Nominal"
                    className="flex-[2] bg-black/40 border border-slate-700 rounded-xl p-3 text-xs text-white focus:border-indigo-500 outline-none font-mono"
                    required
                  />
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="flex-1 bg-black/40 border border-slate-700 rounded-xl p-3 text-xs text-white outline-none cursor-pointer"
                  >
                    <option value="subscription">♾️ Subs</option>
                    <option value="installment">⏳ Cicil</option>
                  </select>
                </div>

                {/* 3. SUMBER DANA */}
                <div className="relative mb-3">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg">
                    💳
                  </span>
                  <select
                    value={selectedWalletId}
                    onChange={(e) => setSelectedWalletId(e.target.value)}
                    className="w-full pl-10 bg-black/40 border border-slate-700 rounded-xl p-3 text-xs text-white outline-none focus:border-indigo-500 appearance-none"
                  >
                    <option value="">-- Pilih Sumber Dana (Otomatis) --</option>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (Rp {w.balance.toLocaleString("id-ID")})
                      </option>
                    ))}
                  </select>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                    ▼
                  </span>
                </div>

                {/* 4. CICILAN (ANTI MINUS) */}
                {type === "installment" && (
                  <div className="flex gap-3 animate-in fade-in slide-in-from-top-2">
                    <div className="flex-1 relative">
                      <span className="absolute top-1/2 -translate-y-1/2 left-3 text-[10px] text-slate-500">
                        Ke-
                      </span>
                      <input
                        type="number"
                        placeholder="1"
                        value={instCurrent}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          if (val < 1) return;
                          setInstCurrent(val);
                        }}
                        className="w-full pl-8 bg-black/40 border border-indigo-500/30 rounded-xl p-3 text-xs text-white"
                        min="1"
                      />
                    </div>
                    <div className="flex-1 relative">
                      <span className="absolute top-1/2 -translate-y-1/2 left-3 text-[10px] text-slate-500">
                        Dari
                      </span>
                      <input
                        type="number"
                        placeholder="12"
                        value={instTotal}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          if (val < 1) return;
                          setInstTotal(val);
                        }}
                        className="w-full pl-10 bg-black/40 border border-indigo-500/30 rounded-xl p-3 text-xs text-white"
                        min="1"
                      />
                    </div>
                  </div>
                )}

                <button className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl shadow-lg transition active:scale-[0.98]">
                  SIMPAN JADWAL
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default BillWidget;
