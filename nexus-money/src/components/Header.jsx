// src/components/Header.jsx
import React from "react";

const Header = ({ userName, transactions, onSecurityClick, onLogoutClick }) => {
  // --- LOGIKA GAME (LEVEL UP SYSTEM) ---
  // 1. Hitung XP: Setiap transaksi bernilai 10 XP
  const totalXP = transactions.length * 10;

  // 2. Hitung Level: Naik level setiap 100 XP (10 Transaksi)
  const currentLevel = Math.floor(totalXP / 100) + 1;

  // 3. Hitung Progress Bar: Sisa XP menuju level berikutnya (0-99%)
  const xpProgress = totalXP % 100;

  // 4. Tentukan Pangkat (Rank) & Warna Badge
  let rank = {
    label: "ROOKIE",
    color: "text-slate-400",
    border: "border-slate-500",
    bg: "bg-slate-500",
    glow: "",
  };

  if (currentLevel >= 5)
    rank = {
      label: "HUSTLER",
      color: "text-cyan-400",
      border: "border-cyan-500",
      bg: "bg-cyan-500",
      glow: "shadow-[0_0_10px_rgba(34,211,238,0.5)]",
    };
  if (currentLevel >= 15)
    rank = {
      label: "BOSS",
      color: "text-purple-400",
      border: "border-purple-500",
      bg: "bg-purple-500",
      glow: "shadow-[0_0_15px_rgba(168,85,247,0.6)]",
    };
  if (currentLevel >= 30)
    rank = {
      label: "WHALE",
      color: "text-yellow-400",
      border: "border-yellow-500",
      bg: "bg-yellow-500",
      glow: "shadow-[0_0_20px_rgba(250,204,21,0.7)]",
    };
  if (currentLevel >= 50)
    rank = {
      label: "NEXUS",
      color: "text-emerald-400",
      border: "border-emerald-500",
      bg: "bg-emerald-500",
      glow: "shadow-[0_0_25px_rgba(16,185,129,0.8)]",
    };

  return (
    <div className="p-6 flex justify-between items-start tech-border z-20 bg-[#0F172A]/80 backdrop-blur-md sticky top-0 border-b border-white/5 shadow-2xl transition-all duration-300">
      <div className="flex-1">
        {/* BARIS 1: WELCOME BACK */}
        <p className="text-[10px] text-slate-400 font-mono mb-1 tracking-widest uppercase">
          WELCOME BACK,
        </p>

        {/* BARIS 2: NAMA & BADGE PANGKAT */}
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <h1 className="text-xl font-bold tracking-wider text-white uppercase truncate max-w-[150px] sm:max-w-none">
            {userName} <span className="text-cyber-blue">.</span>
          </h1>
          {/* Badge Pangkat Keren */}
          <div
            className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold border ${rank.border} ${rank.color} bg-black/40 backdrop-blur-sm ${rank.glow} flex items-center gap-1 transition-all duration-500`}
          >
            <span>LVL {currentLevel}</span>
            <span className="w-[1px] h-2 bg-white/20"></span>
            <span>{rank.label}</span>
          </div>
        </div>

        {/* BARIS 3: XP PROGRESS BAR */}
        <div className="w-full max-w-[200px] group cursor-default mt-1">
          <div className="flex justify-between text-[8px] text-slate-500 font-mono mb-1">
            {/* Tambahkan key={totalXP} supaya angka berkedip setiap XP nambah */}
            <span
              key={totalXP}
              className="animate-in zoom-in duration-300 text-cyber-blue font-bold"
            >
              XP: {totalXP}
            </span>
            <span className="opacity-70">NEXT: {currentLevel * 100}</span>
          </div>

          {/* BAR UTAMA (Sudah ada animasi halusnya) */}
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden border border-white/5 shadow-inner relative">
            <div
              className={`h-full transition-all duration-1000 ease-out ${rank.bg} shadow-[0_0_8px_currentColor]`}
              style={{ width: `${xpProgress}%` }}
            ></div>
            {/* Efek Kilau Kita Perkuat Sedikit */}
            <div className="absolute top-0 bottom-0 right-0 w-10 bg-white/20 skew-x-12 blur-[4px] animate-pulse"></div>
          </div>
        </div>
      </div>

      {/* TOMBOL MENU KANAN (KEMBALI KE VERSI TEKS) */}
      <div className="flex gap-2 ml-2">
        <button
          onClick={onSecurityClick}
          className="text-[10px] border border-slate-700 text-cyber-blue px-3 py-1.5 rounded hover:bg-cyber-blue/20 hover:border-cyber-blue transition font-mono tracking-wider"
        >
          Reset Password
        </button>
        <button
          onClick={onLogoutClick}
          className="text-[10px] border border-slate-700 text-red-500 px-3 py-1.5 rounded hover:bg-red-900/20 hover:border-red-500 transition font-mono tracking-wider"
        >
          EXIT
        </button>
      </div>
    </div>
  );
};

export default Header;
