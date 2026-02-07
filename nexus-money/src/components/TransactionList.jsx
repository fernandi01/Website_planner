// src/components/TransactionList.jsx
import React from "react";

// --- 1. FUNGSI IKON (BURGER, MOBIL, DLL) ---
const getCategoryIcon = (category, type) => {
  if (type === "transfer" || category === "pindah") return "⇆";
  if (type === "income") return "💰";

  switch (category) {
    case "makanan":
      return "🍔";
    case "transport":
      return "🚗";
    case "belanja":
      return "🛍️";
    case "tagihan":
      return "💡";
    case "game":
      return "🎮";
    case "kesehatan":
      return "🏥";
    case "ibadah":
      return "🙏";
    case "pendidikan":
      return "🎓";
    default:
      return "🔥";
  }
};

const formatRupiah = (number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(number);
};

const TransactionList = ({ transactions, onDelete, onEdit }) => {
  if (transactions.length === 0) {
    return (
      <div className="text-center text-slate-500 py-10 glass-panel rounded-xl border border-slate-800/50">
        <p className="text-4xl mb-2">🍃</p>
        <p className="font-mono text-xs">Belum ada transaksi bulan ini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-20">
      {transactions.map((t) => {
        // LOGIKA WARNA & TIPE
        const isTransfer = t.type === "transfer" || t.category === "pindah";
        const isIncome = t.type === "income";

        let colorClass = "";
        let bgClass = "";
        let sign = "";

        if (isTransfer) {
          colorClass = "text-blue-400";
          bgClass = "bg-blue-500/10 text-blue-500 border-blue-500/20";
          sign = "⇆";
        } else if (isIncome) {
          colorClass = "text-emerald-400";
          bgClass = "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
          sign = "+";
        } else {
          colorClass = "text-rose-400";
          bgClass = "bg-rose-500/10 text-rose-500 border-rose-500/20";
          sign = "-";
        }

        return (
          <div
            key={t.id}
            onClick={() => onEdit(t)} // Klik kartu untuk Edit
            className="group flex justify-between items-center bg-slate-900/40 p-3 rounded-2xl border border-slate-800 hover:border-slate-600 hover:bg-slate-800/60 transition cursor-pointer relative overflow-hidden active:scale-[0.98]"
          >
            {/* KIRI: Ikon & Info */}
            <div className="flex items-center gap-4">
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center text-xl shadow-lg border ${bgClass}`}
              >
                {getCategoryIcon(t.category, isTransfer ? "transfer" : t.type)}
              </div>

              <div>
                <p className="font-bold text-slate-200 text-sm mb-0.5 line-clamp-1">
                  {t.description}
                </p>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded border uppercase ${isTransfer ? "bg-blue-900/30 text-blue-400 border-blue-500/30" : "bg-slate-800 text-slate-500 border-slate-700"}`}
                  >
                    {isTransfer ? "MUTASI" : t.category || "UMUM"}
                  </span>
                  <span className="text-[9px] text-slate-500 font-mono">
                    {new Date(t.created_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                    })}
                    {" • "}
                    {t.wallets?.name || "Dompet"}
                  </span>
                </div>
              </div>
            </div>

            {/* KANAN: Nominal & Tombol Hapus */}
            <div className="flex flex-col items-end gap-1">
              <p
                className={`font-bold font-mono text-sm tracking-wide ${colorClass}`}
              >
                {sign} {formatRupiah(t.amount)}
              </p>

              {/* 🔥 TOMBOL HAPUS KITA KEMBALIKAN (TAPI MINIMALIS) 🔥 */}
              <button
                onClick={(e) => {
                  e.stopPropagation(); // Agar tidak membuka modal edit saat klik hapus
                  onDelete(t.id);
                }}
                className="text-[9px] font-bold text-slate-600 bg-slate-800/50 px-2 py-0.5 rounded border border-transparent hover:border-red-500 hover:text-red-500 hover:bg-red-500/10 transition"
              >
                HAPUS
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default TransactionList;
