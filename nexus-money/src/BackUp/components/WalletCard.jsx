import React from "react";

const formatRupiah = (number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(number);
};

const WalletCard = ({ name, type, balance, isMain, onDelete, onCalibrate }) => {
  // Tentukan warna gradient
  const getGradient = () => {
    if (isMain)
      return "from-yellow-500/20 to-orange-500/20 border-yellow-500/50";
    if (type === "bank")
      return "from-blue-600/20 to-cyan-500/20 border-blue-500/50";
    if (type === "ewallet")
      return "from-purple-600/20 to-pink-500/20 border-purple-500/50";
    return "from-emerald-600/20 to-green-500/20 border-emerald-500/50";
  };

  const getIcon = () => {
    if (type === "bank") return "🏦";
    if (type === "ewallet") return "📱";
    return "💵";
  };

  return (
    <div
      // UBAH PADDING: p-6 biar lebih lega dan hover tidak terpotong
      className={`relative min-w-[320px] h-[190px] p-6 rounded-3xl border backdrop-blur-md bg-gradient-to-br ${getGradient()} shadow-xl mr-4 snap-center flex flex-col overflow-hidden group transition-transform hover:scale-[1.01]`}
    >
      {/* Background Effect (Orb Cahaya) */}
      <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

      {/* --- BAGIAN 1: INFORMASI UTAMA (MENYATU DI ATAS) --- */}
      <div className="z-10 relative">
        {/* Header: Badge & Icon */}
        <div className="flex justify-between items-start mb-2">
          <span className="inline-block px-2 py-0.5 rounded-md bg-black/20 text-[12px] font-mono text-slate-300 border border-white/5 uppercase tracking-widest backdrop-blur-sm">
            {isMain ? "MAIN VAULT" : type}
          </span>
          <div className="text-2xl filter drop-shadow-lg opacity-90">
            {getIcon()}
          </div>
        </div>

        {/* Nama Dompet */}
        <h3 className="text-white font-bold text-xl tracking-wide leading-tight truncate w-[220px] mb-1">
          {name}
        </h3>

        {/* Saldo (SEKARANG LEBIH DEKAT DENGAN JUDUL) */}
        <div>
          <p className="text-slate-400 text-[9px] font-mono uppercase mb-0.5 opacity-80">
            Current Balance
          </p>
          <p className="text-2xl font-mono font-bold text-white tracking-tighter drop-shadow-md">
            {formatRupiah(balance)}
          </p>
        </div>
      </div>

      {/* --- BAGIAN 2: TOMBOL KONTROL (DI BAWAH KANAN) --- */}
      {/* Gunakan mt-auto untuk mendorong tombol ke dasar kartu */}
      <div className="mt-auto flex justify-end items-center gap-2 z-20 relative pt-2">
        {/* A. TOMBOL HAPUS (TONG SAMPAH) */}
        {!isMain && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="h-9 px-4 rounded-full bg-black/20 border border-white/10 flex items-center gap-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/50 transition-all backdrop-blur-sm active:scale-95 group/btn"
            title="Delete Wallet"
          >
            <span className="text-xs group-hover transition-transform duration-300">
              🗑️
            </span>
            <span className="text-[10px] font-bold font-mono tracking-wider">
              Delete
            </span>
          </button>
        )}

        {/* B. TOMBOL CALIBRATE (OBENG) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onCalibrate();
          }}
          className="h-9 px-4 rounded-full bg-black/20 border border-white/10 flex items-center gap-2 text-slate-400 hover:text-yellow-400 hover:bg-yellow-500/10 hover:border-yellow-500/50 transition-all backdrop-blur-sm active:scale-95 group/btn"
          title="Calibrate Balance"
        >
          <span className="text-xs group-hover/btn:rotate-90 transition-transform duration-300">
            🔧
          </span>
          <span className="text-[10px] font-bold font-mono tracking-wider">
            SET BALANCE
          </span>
        </button>
      </div>

      {/* Hiasan Garis Tech di Paling Bawah */}
      <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
    </div>
  );
};

export default WalletCard;
