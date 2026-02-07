import React from "react";

// --- 1. Kita bawa fungsi pembantu ke sini biar mandiri ---
const formatRupiah = (number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(number);
};

const getCategoryIcon = (category) => {
  switch (category) {
    case "makanan":
      return "🍔";
    case "transport":
      return "🚗";
    case "belanja":
      return "🛍️";
    case "tagihan":
      return "💡";
    case "hiburan":
      return "🎬";
    case "kesehatan":
      return "🏥";
    case "gaji":
      return "💰";
    case "bonus":
      return "🎁";
    default:
      return "🔥";
  }
};

// --- 2. Ini Komponen Utamanya ---
const TransactionList = ({ transactions, onDelete, onEdit }) => {
  // Kalau data kosong, tampilkan pesan kosong
  if (transactions.length === 0) {
    return (
      <div className="text-center text-slate-500 py-10 glass-panel rounded-xl border border-slate-800/50">
        <p className="text-4xl mb-2">🍃</p>
        <p className="font-mono text-sm">Belum ada transaksi</p>
      </div>
    );
  }

  // Kalau ada data, tampilkan listnya
  return (
    <div className="space-y-3 pb-24">
      {transactions.map((t) => (
        <div
          key={t.id}
          onClick={() => onEdit(t)}
          className={`relative group overflow-hidden glass-panel p-4 rounded-xl flex justify-between items-start border border-slate-800/50 transition-all duration-300 cursor-pointer hover:bg-slate-800/80 hover:scale-[1.01] ${
            t.type === "income"
              ? "hover:border-cyber-green/30 hover:shadow-[0_0_15px_rgba(16,185,129,0.1)]"
              : "hover:border-cyber-red/30 hover:shadow-[0_0_15px_rgba(239,68,68,0.1)]"
          }`}
        >
          {/* Line Indicator Warna */}
          <div
            className={`absolute left-0 top-0 bottom-0 w-1 transition-all group-hover:w-1.5 ${
              t.type === "income"
                ? "bg-cyber-green shadow-[0_0_8px_#10b981]"
                : "bg-cyber-red shadow-[0_0_8px_#ef4444]"
            }`}
          ></div>

          {/* Bagian Kiri (Icon + Text) */}
          <div className="flex items-start gap-3 pl-3 overflow-hidden">
            <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-xl shrink-0 mt-1 transition-colors group-hover:border-slate-500">
              {getCategoryIcon(t.category)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-slate-200 truncate text-sm">
                  {t.description}
                </p>
                {t.wallets && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border border-slate-700 text-slate-400 bg-slate-900 uppercase tracking-wider group-hover:border-cyber-blue group-hover:text-cyber-blue transition-colors">
                    {t.wallets.name}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 font-mono mt-1 flex items-center gap-1">
                {t.category ? t.category.toUpperCase() : "UMUM"}
                <span className="text-slate-700">•</span>
                {new Date(t.created_at).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                })}
              </p>
            </div>
          </div>

          {/* Bagian Kanan (Harga + Tombol) */}
          <div className="text-right pl-2 flex flex-col items-end">
            <p
              className={`font-bold font-mono text-sm tracking-wide ${
                t.type === "income"
                  ? "text-cyber-green drop-shadow-[0_0_2px_rgba(16,185,129,0.5)]"
                  : "text-cyber-red drop-shadow-[0_0_2px_rgba(239,68,68,0.5)]"
              }`}
            >
              {t.type === "income" ? "+" : "-"} {formatRupiah(t.amount)}
            </p>

            <div className="flex justify-end gap-2 mt-2 opacity-60 group-hover:opacity-100 transition-opacity">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(t.id);
                }}
                className="px-2 py-1 rounded hover:bg-red-900/30 border border-transparent hover:border-red-500 text-[9px] text-cyber-red transition uppercase font-mono font-bold tracking-wider"
              >
                HAPUS
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(t);
                }}
                className="px-2 py-1 rounded hover:bg-blue-900/30 border border-transparent hover:border-cyber-blue text-[9px] text-cyber-blue transition uppercase font-mono font-bold tracking-wider"
              >
                EDIT
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default TransactionList;
