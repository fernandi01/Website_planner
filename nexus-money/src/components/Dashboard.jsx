// src/components/Dashboard.jsx
import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient"; // <-- Naik satu folder
import TransactionList from "./TransactionList"; // <-- Sesama folder components
import { walletService } from "../services/walletService";
import WalletCard from "../components/WalletCard";
import DebtCard from "./DebtCard"; // <--- DebtCard Komponen
import BillWidget from "./BillWidget"; // <--- Import BillWidget
import GoalWidget from "./GoalWidget"; // <--- Import GoalWidget
import Stats from "./Stats"; // <-- Tamu Baru Kita
import Header from "./Header"; // <-- Header Komponen
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

// --- KONFIGURASI KATEGORI (Kita pindahkan ke sini karena Form butuh ini) ---
const EXPENSE_CATS = [
  { id: "makanan", label: "Makanan", icon: "🍔", color: "#f59e0b" },
  { id: "transport", label: "Transport", icon: "🚀", color: "#3b82f6" },
  { id: "belanja", label: "Belanja", icon: "🛍️", color: "#ec4899" },
  { id: "game", label: "Hiburan", icon: "🎮", color: "#8b5cf6" },
  { id: "tagihan", label: "Tagihan", icon: "⚡", color: "#ef4444" },
  { id: "lainnya", label: "Lainnya", icon: "🔥", color: "#64748b" },
];

const INCOME_CATS = [
  { id: "gaji", label: "Gaji", icon: "💰", color: "#10b981" },
  { id: "freelance", label: "Freelance", icon: "💻", color: "#3b82f6" },
  { id: "hadiah", label: "Hadiah", icon: "🎁", color: "#ec4899" },
  { id: "lainnya", label: "Lainnya", icon: "🔥", color: "#64748b" },
];

const NON_BUDGET_CATS = [
  { id: "titipan", label: "Titipan / Amal", icon: "🤝", color: "#64748b" },
  { id: "pindah", label: "Pindah Saldo / ATM", icon: "🏧", color: "#94a3b8" },
];

const ALL_CATS = [...EXPENSE_CATS, ...NON_BUDGET_CATS, ...INCOME_CATS];

// --- KOMPONEN DASHBOARD ---
const Dashboard = ({ session }) => {
  // --- 1. INISIALISASI WAKTU (THE TIMEKEEPER) ---
  const now = new Date();
  const currentMonth = now.getMonth(); // 0 = Jan, 1 = Feb, dst
  const currentYear = now.getFullYear();

  // Format Nama Bulan (Contoh: "JANUARI 2026")
  const currentPeriodLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  })
    .format(now)
    .toUpperCase();

  // --- 2. STATE MANAGEMENT ---
  const [transactions, setTransactions] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [targetWalletId, setTargetWalletId] = useState(""); // Untuk transfer
  const [selectedWalletId, setSelectedWalletId] = useState("");
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("lainnya");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [goalsUpdateTrigger, setGoalsUpdateTrigger] = useState(0);
  // State untuk Dropdown Jenis Pengeluaran
  // Default string kosong "" supaya user dipaksa milih
  // STATE BARU: BUDGET LIMITER
  const [budgetLimit, setBudgetLimit] = useState(0); // Default 0 dulu
  const [showBudgetModal, setShowBudgetModal] = useState(false); // Buat popup edit budget
  // State untuk Fitur Calibrate
  const [showCalibrateModal, setShowCalibrateModal] = useState(false); // Tampilkan popup calibrate
  const [calibrateWallet, setCalibrateWallet] = useState(null); // Dompet yang sedang diedit
  const [totalWealth, setTotalWealth] = useState(0); // Total Kekayaan Semua Dompet
  const [showWalletModal, setShowWalletModal] = useState(false); // Buat popup tambah/edit dompet
  // --- STATE NAVIGASI ---
  const [activeTab, setActiveTab] = useState("home"); // Pilihannya: 'home' atau 'stats'
  // --- HELPER: SORTING STABIL ---
  const processWallets = (data) => {
    return data.sort((a, b) => {
      // Aturan 1: Dompet Utama (is_main) WAJIB paling kiri
      if (a.is_main) return -1;
      if (b.is_main) return 1;

      // Aturan 2: Urutkan berdasarkan Tanggal Dibuat (Lama -> Baru)
      // Ini kuncinya biar gak lompat saat saldo berubah
      return new Date(a.created_at) - new Date(b.created_at);
    });
  };

  const fetchAndSortWallets = async () => {
    try {
      const data = await walletService.getWallets();
      const sorted = processWallets(data); // Pakai helper sorting
      setWallets(sorted);

      // Hitung Total Kekayaan
      const total = sorted.reduce((acc, curr) => acc + (curr.balance || 0), 0);
      setTotalWealth(total);

      // Set default selected wallet jika belum ada
      if (sorted.length > 0 && selectedWalletId === "") {
        setSelectedWalletId(sorted[0].id);
      }
      return sorted;
    } catch (error) {
      console.error("Gagal load wallet:", error);
      return [];
    }
  };

  // 2. FUNGSI REFRESH DATA (AKAN DIPAKAI OLEH BILL WIDGET)
  const refreshData = () => {
    fetchAndSortWallets(); // Refresh Dompet (Saldo berkurang)
    getTransactions(); // Refresh Transaksi (Muncul di list)
    getBudget(); // Refresh Budget
    setGoalsUpdateTrigger((prev) => prev + 1);
  };

  // --- STATE BARU: CHART HISTORY & DRILL-DOWN ---
  const [chartDate, setChartDate] = useState(new Date()); // Default: Hari ini
  const [detailCategory, setDetailCategory] = useState(null); // Kategori yg diklik
  const [showDetailModal, setShowDetailModal] = useState(false); // Popup detail

  // --- LOGIKA INTELEJEN KEUANGAN (DENGAN MESIN WAKTU) ---

  // 1. Tentukan Bulan & Tahun yang sedang dilihat di Chart
  const viewMonth = chartDate.getMonth();
  const viewYear = chartDate.getFullYear();
  const viewLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  })
    .format(chartDate)
    .toUpperCase();

  // 2. Filter Transaksi Berdasarkan Bulan Pilihan (View)
  const viewTransactions = transactions.filter((t) => {
    const tDate = new Date(t.created_at);
    return tDate.getMonth() === viewMonth && tDate.getFullYear() === viewYear;
  });

  // 3. Hitung Pengeluaran Real (Spending)
  const realExpense = viewTransactions
    .filter((t) => {
      const isExpense = t.type === "expense";
      const isNotTransfer = t.type !== "transfer" && t.category !== "pindah";
      const isNotTitipan = t.category !== "titipan";
      return isExpense && isNotTransfer && isNotTitipan;
    })
    .reduce((acc, t) => acc + t.amount, 0);

  // 4. Hitung Pemasukan
  const monthlyIncome = viewTransactions
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + t.amount, 0);

  // 5. Hitung Sisa & Burn Rate (Disini tempat deklarasinya!)
  const isCurrentMonth =
    viewMonth === now.getMonth() && viewYear === now.getFullYear();

  const monthlySavings = monthlyIncome - realExpense;

  const currentDay = now.getDate();
  const burnRate =
    isCurrentMonth && currentDay > 0 ? realExpense / currentDay : 0;

  // 6. Siapkan Data Kategori (CategoryTotals & Map) - WAJIB ADA SEBELUM CHART
  const categoryTotals = viewTransactions
    .filter((t) => {
      // Filter yang sama persis agar Pie Chart tidak menampilkan 'Pindah Saldo'
      const isExpense = t.type === "expense";
      const isNotTransfer = t.type !== "transfer" && t.category !== "pindah";
      const isNotTitipan = t.category !== "titipan";
      return isExpense && isNotTransfer && isNotTitipan;
    })
    .reduce((acc, t) => {
      const catId = t.category || "lainnya";
      if (!acc[catId]) acc[catId] = 0;
      acc[catId] += t.amount;
      return acc;
    }, {});

  const categoryMap = ALL_CATS.reduce((acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  }, {});

  // 7. Buat Data Chart Akhir
  const chartData = Object.keys(categoryTotals)
    .map((catId) => {
      const config = categoryMap[catId] || {
        label: "Lainnya",
        color: "#64748b",
        icon: "❓",
      };
      return {
        name: config.label,
        value: categoryTotals[catId],
        color: config.color,
        id: catId,
        icon: config.icon,
      };
    })
    .sort((a, b) => b.value - a.value);

  // ✅ TAMBAHKAN INI AGAR TOMBOL PANAH BERFUNGSI
  const changeMonth = (direction) => {
    const newDate = new Date(chartDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setChartDate(newDate);
  };

  // State Ganti Password
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState(null);
  const [limitHistory, setLimitHistory] = useState(5); // Batasi History cuma 5 biji di awal
  const [isFullScreenMode, setIsFullScreenMode] = useState(false); // Mode Layar Penuh

  const userName =
    session.user.user_metadata.full_name || session.user.email.split("@")[0];

  // 1. AMBIL BUDGET DARI SUPABASE
  const getBudget = async () => {
    const { data, error } = await supabase
      .from("financial_goals")
      .select("monthly_limit")
      .eq("user_id", session.user.id)
      .single();

    if (error && error.code !== "PGRST116") {
      // PGRST116 itu error kalau data belum ada (wajar)
      console.log("Error ambil budget:", error);
    } else if (data) {
      setBudgetLimit(data.monthly_limit);
    }
  };

  // 2. SIMPAN BUDGET KE SUPABASE
  const saveBudget = async (amount) => {
    const { error } = await supabase.from("financial_goals").upsert({
      user_id: session.user.id,
      monthly_limit: parseFloat(amount),
    });

    if (error) alert("Gagal simpan budget: " + error.message);
    else {
      setBudgetLimit(parseFloat(amount));
      setShowBudgetModal(false);
    }
  };

  // --- FITUR CALIBRATE SALDO ---
  const openCalibrateModal = (wallet) => {
    setCalibrateWallet(wallet); // Simpan data dompet yang mau diedit
    setShowCalibrateModal(true); // Buka popup
  };

  const handleCalibrate = async (e) => {
    e.preventDefault();
    const newBalance = parseFloat(e.target.newBalance.value);

    if (!calibrateWallet) return;

    try {
      setLoading(true);
      // Panggil Service Update
      await walletService.updateBalance(calibrateWallet.id, newBalance);

      // Refresh Data Dompet di Layar
      const updatedWallets = await walletService.getWallets();
      setWallets(processWallets(updatedWallets));
      setTotalWealth(
        updatedWallets.reduce((acc, curr) => acc + (curr.balance || 0), 0),
      );

      setShowCalibrateModal(false); // Tutup popup
      alert("✅ SISTEM DIKALIBRASI. Saldo telah diperbarui.");
    } catch (error) {
      alert("Gagal update saldo: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getTransactions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("transactions")
      .select("*, wallets:wallets!transactions_wallet_id_fkey(name, type)")
      .order("created_at", { ascending: false });

    if (error) console.log("Error:", error);
    else setTransactions(data);
    setLoading(false);
  };

  // --- LOGIKA BARU: PAKAI WALLET SERVICE ---
  // --- USE EFFECT UTAMA (VERSI BERSIH) ---
  useEffect(() => {
    // Cukup panggil refreshData() karena isinya sudah mencakup semuanya
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- [PATCH BARU] AUTO-FIX PILIHAN DOMPET ---
  // Mencegah error saat dompet aktif dihapus & bikin baru
  useEffect(() => {
    if (wallets.length > 0) {
      // Cek apakah dompet yang dipilih sekarang masih ada di daftar?
      const isSelectedValid = wallets.find((w) => w.id === selectedWalletId);

      // Jika TIDAK valid (misal baru dihapus), paksa pilih dompet pertama yg ada
      if (!isSelectedValid) {
        setSelectedWalletId(wallets[0].id);
      }
    } else {
      // Jika semua dompet habis, kosongkan pilihan
      setSelectedWalletId("");
    }
  }, [wallets, selectedWalletId]);

  const openNewModal = () => {
    setDesc("");
    setAmount("");
    setType("expense");
    setCategory("lainnya");
    setEditingId(null);
    setShowModal(true);
  };

  const openEditModal = (t) => {
    setDesc(t.description);
    setAmount(t.amount);
    setType(t.type);
    setCategory(t.category || "lainnya");
    setEditingId(t.id);
    setShowModal(true);
    setSelectedWalletId(t.wallet_id);

    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!desc || !amount) return; // (Cek validasi sederhana)

    setLoading(true);

    try {
      // Tentukan Data yang mau dikirim ke Supabase
      const transactionData = {
        description: desc,
        amount: parseFloat(amount),
        type: type,
        // Kalau transfer, kategorinya otomatis 'pindah'. Kalau bukan, pakai kategori yang dipilih.
        category: type === "transfer" ? "pindah" : category,
        wallet_id: selectedWalletId,

        // 👇👇👇 INI DIA BARIS SAKTINYA 👇👇👇
        // Kalau tipe transfer, kirim ID tujuan. Kalau bukan, kirim null.
        target_wallet_id: type === "transfer" ? targetWalletId : null,
      };

      if (editingId) {
        // --- LOGIKA UPDATE (EDIT) ---
        const { error } = await supabase
          .from("transactions")
          .update(transactionData) // <--- Pakai data yang sudah disiapkan di atas
          .eq("id", editingId);

        if (error) throw error;
      } else {
        // --- LOGIKA INSERT (BARU) ---
        const { error } = await supabase
          .from("transactions")
          .insert([transactionData]); // <--- Pakai data yang sama

        if (error) throw error;
      }

      // --- Refresh Data ---
      await getTransactions();

      // Update Saldo Dompet Otomatis
      const updatedWallets = await walletService.getWallets();
      setWallets(processWallets(updatedWallets));
      setTotalWealth(
        updatedWallets.reduce((acc, curr) => acc + (curr.balance || 0), 0),
      );

      setShowModal(false);
    } catch (error) {
      alert("Gagal menyimpan: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- FUNGSI HAPUS YANG BARU (DENGAN REFUND OTOMATIS) ---
  // --- FUNGSI HAPUS CERDAS (AUTO-SYNC GOALS) ---
  // --- FUNGSI HAPUS CERDAS (VERSI FINAL - FIX CONFIRM & ALERT) ---
  const deleteTransaction = async (id) => {
    // 1. Konfirmasi User (KEMBALIKAN BARIS INI)
    if (
      !confirm(
        "Yakin hapus? Saldo dompet akan kembali, dan progress Goals akan dikurangi.",
      )
    )
      return;
    setLoading(true);

    try {
      // A. AMBIL DATA TRANSAKSI DULU (Sebelum dihapus)
      const { data: t, error: fetchError } = await supabase
        .from("transactions")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;

      // B. CEK APAKAH INI TRANSAKSI TABUNGAN?
      if (t.description.startsWith("Tabungan: ")) {
        const goalName = t.description.replace("Tabungan: ", "");

        const { data: goal } = await supabase
          .from("goals")
          .select("*")
          .eq("name", goalName)
          .single();

        if (goal) {
          const newAmount = Math.max(0, goal.current_amount - t.amount);

          await supabase
            .from("goals")
            .update({ current_amount: newAmount })
            .eq("id", goal.id);

          console.log(`✅ Progress Goal '${goalName}' telah dikurangi.`);
        }
      }

      // C. BARU HAPUS TRANSAKSINYA
      const { error: deleteError } = await supabase
        .from("transactions")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      // D. REFRESH SEMUA (HAPUS ALERT DI SINI)
      refreshData();
      // alert("..."); <--- SUDAH SAYA HAPUS BIAR TIDAK BERISIK
    } catch (err) {
      alert("Gagal hapus: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) setMsg({ type: "error", text: error.message });
    else {
      setMsg({ type: "success", text: "PASSWORD BERHASIL DIUBAH." });
      setNewPassword("");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // Prediksi Akhir Bulan (Opsional: Kalau terus begini, habis berapa?)
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const projectedExpense = burnRate * daysInMonth;

  const formatRupiah = (num) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(num);

  return (
    <div className="max-w-md mx-auto min-h-screen relative pb-32 text-slate-200 font-sans overflow-hidden">
      {/* --- EFEK CAHAYA AMBIENT (V4 Compatible) --- */}
      {/* Lampu Biru Kiri Atas */}
      <div className="fixed -top-40 -left-40 w-96 h-96 bg-cyber-blue rounded-full blur-[120px] opacity-20 pointer-events-none z-0 mix-blend-screen animate-pulse"></div>
      {/* Lampu Ungu Kanan Bawah */}
      <div className="fixed top-1/2 -right-40 w-96 h-96 bg-cyber-purple rounded-full blur-[140px] opacity-20 pointer-events-none z-0 mix-blend-screen"></div>
      {/* HEADER BARU (GAMIFIED VERSION) */}
      {!isFullScreenMode && (
        <Header
          userName={userName}
          transactions={transactions}
          onSecurityClick={() => setShowProfile(true)}
          onLogoutClick={handleLogout}
        />
      )}

      <main className="p-6 space-y-6 relative z-10">
        {/* ================= TAB 1: HOME ================= */}
        {activeTab === "home" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
            {/* --- SECTION BARU: WALLET CAROUSEL --- */}
            <div className="mb-6 py-4 border-y border-white/5 bg-white/[0.02] -mx-6 px-6 rounded-2xl shadow-xl relative overflow-hidden">
              <div className="flex justify-between items-end px-1 mb-3">
                <h2 className="text-slate-400 text-[10px] font-mono font-bold tracking-widest uppercase">
                  ASSET VAULTS
                </h2>
                <span className="text-cyber-blue text-xs font-mono font-bold">
                  NET WORTH:{" "}
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: "IDR",
                    maximumFractionDigits: 0,
                  }).format(totalWealth)}
                </span>
              </div>

              {/* Area Geser (Scrollable) */}
              <div className="flex overflow-x-auto pb-4 snap-x snap-mandatory hide-scrollbar">
                {/* 1. Render Kartu Dompet */}
                {wallets.length > 0 ? (
                  wallets.map((wallet) => (
                    <WalletCard
                      key={wallet.id}
                      name={wallet.name}
                      type={wallet.type}
                      balance={wallet.balance}
                      isMain={wallet.is_main}
                      onCalibrate={() => openCalibrateModal(wallet)}
                      onDelete={async () => {
                        try {
                          await walletService.deleteWallet(wallet.id);
                          // Refresh setelah hapus
                          const updated = await walletService.getWallets();
                          setWallets(processWallets(updated));
                        } catch (err) {
                          // 👇 INI BAGIAN TERJEMAHANNYA 👇
                          if (
                            err.message.includes("foreign key constraint") ||
                            err.message.includes("violates")
                          ) {
                            alert(
                              "⚠️ TIDAK BISA DIHAPUS!\n\nDompet ini masih mencatat riwayat transaksi. Hapus dulu semua transaksi yang menggunakan dompet ini.",
                            );
                          } else {
                            alert("Gagal hapus: " + err.message);
                          }
                        }
                      }}
                    />
                  ))
                ) : (
                  <div className="text-slate-500 text-xs font-mono py-4">
                    Scanning vaults...
                  </div>
                )}

                {/* 2. Tombol Tambah Dompet (Placeholder Dulu) */}
                <button
                  onClick={() => setShowWalletModal(true)}
                  className="min-w-[60px] h-[160px] rounded-2xl border border-dashed border-slate-700 flex items-center justify-center text-slate-600 hover:text-cyber-blue hover:border-cyber-blue transition-colors snap-center ml-2"
                >
                  <span className="text-2xl font-thin">+</span>
                </button>
              </div>
            </div>
            {/* --- END SECTION --- */}

            <BillWidget
              wallets={wallets}
              onUpdate={refreshData}
              setFullScreenMode={setIsFullScreenMode}
            />

            <GoalWidget
              wallets={wallets}
              onUpdate={refreshData}
              updateTrigger={goalsUpdateTrigger}
            />

            <DebtCard />

            {/* CHART CARD: KOMPOSISI PENGELUARAN (INTERAKTIF MOBILE) */}
            <div className="glass-panel rounded-2xl p-6 text-center shadow-neon-blue relative overflow-hidden transition-all hover:shadow-[0_0_30px_rgba(59,130,246,0.15)]">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-cyber-blue/10 rounded-full blur-3xl"></div>

              {/* HEADER: NAVIGASI BULAN (MESIN WAKTU) */}
              <div className="relative z-10 mb-4 flex items-center justify-between bg-slate-900/50 rounded-full p-1 border border-white/5">
                <button
                  onClick={() => changeMonth(-1)}
                  className="w-10 h-10 flex items-center justify-center rounded-full active:bg-white/20 text-slate-400 active:text-white transition"
                >
                  ◀
                </button>
                <div className="text-[10px] text-slate-300 font-mono font-bold tracking-widest uppercase">
                  {viewLabel}
                </div>
                <button
                  onClick={() => changeMonth(1)}
                  disabled={isCurrentMonth} // Gak bisa lihat masa depan
                  className="w-10 h-10 flex items-center justify-center rounded-full active:bg-white/20 text-slate-400 active:text-white transition disabled:opacity-30"
                >
                  ▶
                </button>
              </div>

              {/* TOTAL ANGKA */}
              <h2 className="text-3xl font-bold font-mono text-white mb-2 drop-shadow-lg relative z-10">
                {formatRupiah(realExpense)}
              </h2>
              <p className="text-[9px] text-slate-500 font-mono mb-4 flex items-center justify-center gap-1 animate-pulse">
                <span>👆</span> TAP KATEGORI UNTUK DETAIL
              </p>

              {/* PIE CHART AREA */}
              <div className="h-48 w-full flex justify-center items-center relative z-10">
                {chartData.length === 0 ? (
                  <div className="flex flex-col items-center justify-center opacity-50">
                    <span className="text-4xl mb-2">😴</span>
                    <span className="text-xs text-slate-500 font-mono">
                      DATA KOSONG
                    </span>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                        onClick={(data) => {
                          setDetailCategory(data);
                          setShowDetailModal(true);
                        }}
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "rgba(15, 23, 42, 0.8)",
                          backdropFilter: "blur(8px)",
                          borderColor: "rgba(255, 255, 255, 0.1)",
                          borderRadius: "12px",
                          padding: "12px",
                          boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
                        }}
                        itemStyle={{
                          color: "#fff",
                          fontWeight: "bold",
                          fontSize: "12px",
                          fontFamily: "monospace",
                        }} // Teks Putih
                        formatter={(value) => formatRupiah(value)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* LEGEND BUTTONS (THUMB FRIENDLY) */}
              <div className="flex flex-wrap justify-center gap-2 mt-6 w-full relative z-10">
                {chartData.length > 0 &&
                  chartData.map((d, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setDetailCategory(d);
                        setShowDetailModal(true);
                      }}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/50 border border-slate-700/50 active:bg-slate-700 active:border-cyber-blue transition-all active:scale-95 group"
                    >
                      <div
                        className="w-2 h-2 rounded-full shadow-[0_0_5px_currentColor]"
                        style={{ backgroundColor: d.color }}
                      ></div>
                      <span className="text-[10px] font-mono text-slate-300 group-active:text-white">
                        {d.name}
                      </span>
                      <span className="text-[10px] font-bold text-white ml-1">
                        {Math.round((d.value / realExpense) * 100)}%
                      </span>
                    </button>
                  ))}
              </div>
            </div>

            {/* --- FITUR: MONTHLY COMMAND CENTER (THE BRAIN + RAPOR) --- */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-700/50 relative overflow-hidden group">
              {/* BAGIAN 1: BUDGET LIMITER & BAR */}
              <div className="relative z-10">
                {/* Header: Judul & Tombol Edit */}
                <div className="flex justify-between items-end mb-3">
                  <div>
                    <p className="text-[10px] text-slate-400 font-mono uppercase tracking-widest mb-1">
                      LIMIT PENGELUARAN ({currentPeriodLabel})
                    </p>
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-lg font-bold text-white font-mono">
                        {budgetLimit > 0
                          ? formatRupiah(budgetLimit)
                          : "BELUM DISET"}
                      </h3>
                      <button
                        onClick={() => setShowBudgetModal(true)}
                        className="text-[10px] text-cyber-blue hover:text-white transition underline decoration-dashed underline-offset-4"
                      >
                        [ EDIT ]
                      </button>
                    </div>
                  </div>

                  {/* Persentase di Kanan */}
                  {/* Persentase & Sisa Limit di Kanan */}
                  <div className="text-right flex flex-col items-end">
                    {/* 1. Angka Persen Besar */}
                    <span
                      className={`text-2xl font-bold font-mono ${
                        (realExpense / budgetLimit) * 100 > 100
                          ? "text-red-500 animate-pulse"
                          : (realExpense / budgetLimit) * 100 > 75
                            ? "text-yellow-400"
                            : "text-cyber-blue"
                      }`}
                    >
                      {budgetLimit > 0
                        ? Math.min(
                            Math.round((realExpense / budgetLimit) * 100),
                            999,
                          )
                        : 0}
                      %
                    </span>

                    {/* 2. Sisa Rupiah (Fitur Baru) */}
                    <span
                      className={`text-[10px] font-mono font-bold tracking-wider ${
                        budgetLimit - realExpense < 0
                          ? "text-red-400"
                          : "text-slate-400"
                      }`}
                    >
                      {budgetLimit > 0
                        ? budgetLimit - realExpense < 0
                          ? "OVER: "
                          : "SISA: "
                        : "SISA: "}

                      {/* Tampilkan Angka */}
                      {budgetLimit > 0
                        ? formatRupiah(Math.abs(budgetLimit - realExpense))
                        : "Rp 0"}
                    </span>
                  </div>
                </div>

                {/* THE BAR (Visualisasi Nyawa) */}
                <div className="h-4 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
                  <div
                    className={`h-full transition-all duration-1000 ease-out relative ${
                      (realExpense / budgetLimit) * 100 > 90
                        ? "bg-red-500 shadow-[0_0_15px_#ef4444]"
                        : (realExpense / budgetLimit) * 100 > 60
                          ? "bg-yellow-400 shadow-[0_0_10px_#facc15]"
                          : "bg-cyber-blue shadow-[0_0_10px_#3b82f6]"
                    }`}
                    style={{
                      width: `${
                        budgetLimit > 0
                          ? Math.min((realExpense / budgetLimit) * 100, 100)
                          : 0
                      }%`,
                    }}
                  >
                    <div className="absolute top-0 bottom-0 right-0 w-10 bg-white/20 skew-x-12 blur-sm"></div>
                  </div>
                </div>

                {/* AI Snark (Komentar Pedas) */}
                <p className="text-[10px] font-mono mt-3 text-slate-400 text-center uppercase tracking-wide mb-6">
                  {budgetLimit === 0
                    ? "⚠️ SET LIMIT DULU BIAR GAK BONCOS!"
                    : realExpense > budgetLimit
                      ? "🚨 DARURAT! REM BLONG! STOP JAJAN!"
                      : (realExpense / budgetLimit) * 100 > 75
                        ? "⚠️ WARNING: DOMPET MULAI TIPIS..."
                        : "✅ STATUS AMAN. LANJUTKAN KOMANDAN."}
                </p>
              </div>

              {/* PEMISAH (GARIS TIPIS) */}
              <div className="border-t border-slate-700/50 -mx-5 mb-5"></div>

              {/* BAGIAN 2: STATISTIK BULANAN (RAPOR) - SEKARANG DI DALAM KARTU */}
              <div className="relative z-10">
                <div className="grid grid-cols-3 gap-2">
                  {/* 1. PEMASUKAN */}
                  <div className="bg-slate-900/40 p-2 rounded-xl border border-slate-700/30 flex flex-col items-center justify-center">
                    <span className="text-[8px] text-slate-500 font-mono uppercase tracking-widest mb-1">
                      PEMASUKAN (
                      {now
                        .toLocaleString("id-ID", { month: "short" })
                        .toUpperCase()}
                      )
                    </span>
                    <span className="text-xs font-bold text-emerald-400 font-mono">
                      {formatRupiah(monthlyIncome)}
                    </span>
                  </div>

                  {/* 2. SISA / SAVINGS */}
                  <div
                    className={`p-2 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                      monthlySavings >= 0
                        ? "border-emerald-500/20 bg-emerald-900/10"
                        : "border-red-500/20 bg-red-900/10"
                    }`}
                  >
                    <span className="text-[8px] text-slate-500 font-mono uppercase tracking-widest mb-1">
                      SISA UANG/BULAN
                    </span>
                    <span
                      className={`text-xs font-bold font-mono ${
                        monthlySavings >= 0
                          ? "text-emerald-400"
                          : "text-red-400"
                      }`}
                    >
                      {monthlySavings >= 0 ? "+" : ""}
                      {formatRupiah(monthlySavings)}
                    </span>
                  </div>

                  {/* 3. BURN RATE */}
                  <div className="bg-slate-900/40 p-2 rounded-xl border border-slate-700/30 flex flex-col items-center justify-center relative overflow-hidden">
                    {burnRate > 100000 && (
                      <div className="absolute bottom-0 w-full h-0.5 bg-red-500 shadow-[0_0_5px_#ef4444]"></div>
                    )}
                    <span className="text-[8px] text-slate-500 font-mono uppercase tracking-widest mb-1">
                      RATA² / HARI
                    </span>
                    <span className="text-xs font-bold text-orange-400 font-mono">
                      {formatRupiah(burnRate)}
                    </span>
                  </div>
                </div>

                {/* PREDIKSI (Footer) */}
                {/* PREDIKSI (Footer) - Label Diperjelas */}
                <div className="text-center mt-4 pt-3 border-t border-dashed border-slate-800/50">
                  <p className="text-[9px] text-slate-500 font-mono mb-1">
                    JIKA TERUS SEPERTI INI, TOTAL PENGELUARANMU AKAN MENJADI:
                  </p>
                  <p
                    className={`text-sm font-bold font-mono ${
                      projectedExpense > budgetLimit
                        ? "text-red-500"
                        : "text-cyber-blue"
                    }`}
                  >
                    {formatRupiah(projectedExpense)}
                  </p>
                </div>
              </div>

              {/* Hiasan Background (Satu untuk semua) */}
              <div className="absolute -right-5 -bottom-10 w-32 h-32 bg-cyber-blue/5 rounded-full blur-xl group-hover:bg-cyber-blue/10 transition-colors pointer-events-none"></div>
            </div>

            {/* LOADING & LIST */}
            {/* --- FITUR 5: TRANSAKSI (DIBATASI & TOMBOL LIHAT SEMUA) --- */}
            <div className="space-y-3">
              <div className="flex justify-between items-end px-1">
                <h3 className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">
                  RIWAYAT TERAKHIR
                </h3>

                {/* 👇 INI DIA! Kita pakai setLimitHistory di sini */}
                <button
                  onClick={() => setLimitHistory(limitHistory === 5 ? 100 : 5)}
                  className="text-[10px] text-cyber-blue hover:text-white transition"
                >
                  {/* 👇 Kita pakai limitHistory di sini untuk cek kondisi */}
                  {limitHistory === 5 ? "LIHAT SEMUA ➜" : "TUTUP ✕"}
                </button>
              </div>

              {!loading && (
                <TransactionList
                  transactions={transactions.slice(0, limitHistory)}
                  onDelete={deleteTransaction}
                  onEdit={openEditModal}
                />
              )}

              {/* Tombol Tambahan (Opsional) */}
              {transactions.length > 5 && limitHistory === 5 && (
                <button
                  onClick={() => setLimitHistory(100)}
                  className="w-full py-3 text-xs text-slate-500 bg-slate-900/50 rounded-xl hover:bg-slate-800 transition border border-dashed border-slate-800"
                >
                  TAMPILKAN LEBIH BANYAK...
                </button>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: STATS ================= */}
        {activeTab === "stats" && <Stats transactions={transactions} />}
      </main>

      {/* FAB ADD BUTTON */}
      {/* ================= NAVIGATION BAR (DOCK) ================= */}
      {!isFullScreenMode && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 w-[90%] max-w-sm z-40">
          <div className="glass-panel rounded-full p-2 flex justify-between items-center shadow-2xl border border-white/10 backdrop-blur-xl bg-black/60">
            {/* 1. TOMBOL HOME */}
            <button
              onClick={() => setActiveTab("home")}
              className={`flex-1 flex flex-col items-center justify-center py-2 rounded-full transition-all duration-300 ${
                activeTab === "home"
                  ? "text-cyber-blue bg-white/5 shadow-[inset_0_0_10px_rgba(59,130,246,0.1)]"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className="text-xl mb-0.5">🏠</span>
              <span className="text-[8px] font-mono font-bold tracking-widest uppercase">
                Home
              </span>
            </button>

            {/* 2. TOMBOL TAMBAH (Floating di Tengah) */}
            <div className="relative -top-6">
              <button
                onClick={openNewModal}
                className="bg-gradient-to-r from-blue-600 to-purple-600 w-16 h-16 rounded-full flex items-center justify-center text-3xl text-white shadow-[0_0_20px_rgba(59,130,246,0.5)] border-4 border-[#0F172A] hover:scale-110 transition-transform active:scale-95"
              >
                +
              </button>
            </div>

            {/* 3. TOMBOL STATS */}
            <button
              onClick={() => setActiveTab("stats")}
              className={`flex-1 flex flex-col items-center justify-center py-2 rounded-full transition-all duration-300 ${
                activeTab === "stats"
                  ? "text-purple-500 bg-white/5 shadow-[inset_0_0_10px_rgba(168,85,247,0.1)]"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className="text-xl mb-0.5">📊</span>
              <span className="text-[8px] font-mono font-bold tracking-widest uppercase">
                Stats
              </span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL INPUT & SECURITY */}
      {/* (Bagian Modal Input dan Modal Security ini sama persis dengan yang lama) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl p-6 border-t-2 border-cyber-blue shadow-2xl animate-in fade-in zoom-in duration-200 overflow-y-auto max-h-[90vh]">
            <h3 className="font-bold text-xl mb-6 text-white tracking-wide">
              <span className="text-cyber-blue">&gt;</span>{" "}
              {editingId ? "EDIT DATA" : "ENTRI BARU"}
            </h3>
            <form onSubmit={handleSave} className="space-y-5">
              {/* TOMBOL TOGGLE (TRINITY) */}
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-900/50 rounded-xl mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setType("expense");
                    setCategory("");
                  }}
                  className={`py-3 rounded-xl font-bold text-[10px] md:text-sm transition-all ${
                    type === "expense"
                      ? "bg-red-500/20 text-red-500 border border-red-500"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  PENGELUARAN
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setType("income");
                    setCategory("");
                  }}
                  className={`py-3 rounded-xl font-bold text-[10px] md:text-sm transition-all ${
                    type === "income"
                      ? "bg-emerald-500/20 text-emerald-500 border border-emerald-500"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  PEMASUKAN
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setType("transfer");
                    setCategory("pindah");
                  }}
                  className={`py-3 rounded-xl font-bold text-[10px] md:text-sm transition-all ${
                    type === "transfer"
                      ? "bg-blue-500/20 text-blue-500 border border-blue-500"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  MUTASI / ATM
                </button>
              </div>

              {/* --- FORMULIR DINAMIS BARU --- */}
              <div className="space-y-4">
                {/* A. SUMBER DANA (DARI MANA?) - SELALU MUNCUL PALING ATAS */}
                <div className="space-y-2 group">
                  <label className="text-[10px] text-cyber-blue font-mono uppercase ml-1 tracking-widest block">
                    {type === "income"
                      ? "MASUK KE DOMPET"
                      : "SUMBER DANA (DARI)"}
                  </label>
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-cyber-blue transition-colors z-10 pointer-events-none text-lg">
                      {wallets.find((w) => w.id == selectedWalletId)?.type ===
                      "cash"
                        ? "💵"
                        : "💳"}
                    </div>
                    <select
                      // 1. Pastikan value dibaca sebagai String agar cocok dengan HTML
                      value={selectedWalletId ? String(selectedWalletId) : ""}
                      // 2. Saat dipilih, ubah paksa jadi ANGKA (parseInt)
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setSelectedWalletId(val);
                      }}
                      className="w-full bg-slate-900/50 backdrop-blur-md border border-slate-700 text-white pl-12 pr-10 py-4 rounded-xl font-mono text-sm appearance-none focus:outline-none focus:border-cyber-blue focus:ring-1 focus:ring-cyber-blue transition-all shadow-lg hover:border-slate-500 cursor-pointer"
                    >
                      {wallets.map((wallet) => (
                        <option
                          key={wallet.id}
                          // 3. Pastikan value opsi juga dibaca String
                          value={String(wallet.id)}
                          className="bg-slate-900 text-slate-300 py-2"
                        >
                          {wallet.name} — Rp{" "}
                          {wallet.balance.toLocaleString("id-ID")}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none text-xs">
                      ▼
                    </div>
                  </div>
                </div>

                {/* B. LOGIKA TRANSFER (KHUSUS MUTASI) - Muncul Dropdown Kedua */}
                {type === "transfer" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                    <div className="flex justify-center text-slate-500 text-xl my-1">
                      ⬇️
                    </div>{" "}
                    {/* Panah Visual */}
                    <label className="text-[10px] text-blue-400 font-mono uppercase ml-1 block tracking-widest">
                      TUJUAN TRANSFER (KE)
                    </label>
                    <div className="relative">
                      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500 z-10 pointer-events-none text-lg">
                        🏦
                      </div>
                      <select
                        value={targetWalletId}
                        onChange={(e) => setTargetWalletId(e.target.value)}
                        className="w-full bg-slate-900 border border-blue-500/50 text-white pl-12 pr-10 py-4 rounded-xl font-mono text-sm shadow-[0_0_10px_rgba(59,130,246,0.2)] focus:outline-none focus:border-blue-400 appearance-none cursor-pointer"
                        required
                      >
                        <option value="">-- PILIH DOMPET TUJUAN --</option>
                        {wallets
                          .filter((w) => w.id != selectedWalletId) // Jangan tampilkan dompet asal
                          .map((w) => (
                            <option
                              key={w.id}
                              value={w.id}
                              className="bg-slate-900"
                            >
                              {w.name} ({w.type.toUpperCase()})
                            </option>
                          ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none text-xs">
                        ▼
                      </div>
                    </div>
                  </div>
                )}

                {/* C. LOGIKA KATEGORI (HANYA UNTUK INCOME & EXPENSE) */}
                {type !== "transfer" && (
                  <div>
                    {/* SKENARIO 1: PEMASUKAN (INCOME) */}
                    {type === "income" && (
                      <div>
                        <label className="text-[10px] text-slate-400 font-mono uppercase ml-1 mb-2 block">
                          Kategori Pemasukan
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {INCOME_CATS.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setCategory(cat.id)}
                              className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all ${
                                category === cat.id
                                  ? "bg-cyber-blue/20 border-cyber-blue text-white shadow-neon-blue"
                                  : "bg-slate-900/50 border-slate-800 text-slate-500 hover:border-slate-600 hover:text-slate-300"
                              }`}
                            >
                              <span className="text-xl mb-1">{cat.icon}</span>
                              <span className="text-[9px] font-mono uppercase text-center leading-tight">
                                {cat.label}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* SKENARIO 2: PENGELUARAN (EXPENSE) - LANGSUNG KATEGORI */}
                    {type === "expense" && (
                      <div className="animate-in fade-in slide-in-from-top-2">
                        <label className="text-[10px] text-slate-400 font-mono uppercase ml-1 mb-2 block tracking-wider">
                          Kategori Pengeluaran
                        </label>

                        {/* GRID ICON LANGSUNG (Tanpa Dropdown Basa-basi) */}
                        <div className="grid grid-cols-3 gap-2">
                          {EXPENSE_CATS.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setCategory(cat.id)}
                              className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all ${
                                category === cat.id
                                  ? "bg-cyber-blue/20 border-cyber-blue text-white shadow-neon-blue"
                                  : "bg-slate-900/50 border-slate-800 text-slate-500 hover:border-slate-600 hover:text-slate-300"
                              }`}
                            >
                              <span className="text-xl mb-1">{cat.icon}</span>
                              <span className="text-[9px] font-mono uppercase text-center leading-tight">
                                {cat.label}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* INPUT KETERANGAN */}
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-700 text-white p-4 rounded-xl font-mono text-sm focus:outline-none focus:border-cyber-blue"
                required
                placeholder="Keterangan (Wajib)"
              />

              {/* INPUT NOMINAL */}
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-700 text-white p-4 rounded-xl font-mono text-xl font-bold focus:outline-none focus:border-cyber-purple"
                required
                placeholder="0"
              />

              {/* TOMBOL ACTION (BATAL/SIMPAN) */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-6 py-4 bg-slate-800 rounded-xl text-slate-400 font-mono text-sm hover:bg-slate-700"
                >
                  BATAL
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => deleteTransaction(editingId)}
                    className="px-6 py-4 bg-red-900/20 border border-red-500 text-red-500 rounded-xl font-mono text-sm hover:bg-red-500 hover:text-white"
                  >
                    HAPUS
                  </button>
                )}
                {/* --- TOMBOL CERDAS (SMART BUTTON) --- */}
                {(() => {
                  // Cek validasi: Apakah semua data sudah diisi?
                  const isFormValid = desc && amount && category;

                  return (
                    <button
                      type="submit"
                      // Matikan tombol jika Loading ATAU Form belum lengkap
                      disabled={loading || !isFormValid}
                      className={`flex-1 py-4 rounded-xl font-bold tracking-wider flex justify-center items-center transition-all ${
                        // Ganti Warna: Abu-abu (Mati) vs Neon (Hidup)
                        loading || !isFormValid
                          ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700 opacity-70"
                          : "bg-linear-to-r from-cyber-blue to-cyber-purple text-white shadow-neon-blue hover:shadow-neon-purple cursor-pointer transform hover:scale-[1.02] active:scale-95"
                      }`}
                    >
                      {/* Logika Teks Tombol Berubah-ubah */}
                      {loading ? (
                        <span className="animate-pulse">PROSES...</span>
                      ) : !category ? (
                        <span className="text-[10px] animate-pulse">
                          PILIH KATEGORI DULU
                        </span>
                      ) : !desc ? (
                        <span className="text-[10px]">ISI KETERANGAN</span>
                      ) : !amount ? (
                        <span className="text-[10px]">ISI NOMINAL</span>
                      ) : editingId ? (
                        "UPDATE DATA"
                      ) : (
                        "SIMPAN DATA"
                      )}
                    </button>
                  );
                })()}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL EDIT BUDGET --- */}
      {showBudgetModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-60 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-2xl p-6 border border-cyber-blue shadow-2xl animate-in zoom-in duration-200">
            <h3 className="font-bold text-lg text-white mb-4 tracking-wide font-mono">
              SET TARGET BULANAN
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveBudget(e.target.budgetInput.value);
              }}
            >
              <div className="mb-4">
                <label className="text-[10px] text-slate-400 uppercase font-mono mb-1 block">
                  Maksimal Pengeluaran (Rp)
                </label>
                <input
                  name="budgetInput"
                  type="number"
                  defaultValue={budgetLimit}
                  className="w-full bg-slate-900 border border-slate-600 text-white p-3 rounded-xl font-mono text-lg focus:border-cyber-blue focus:outline-none"
                  autoFocus
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(false)}
                  className="flex-1 py-3 bg-slate-800 text-slate-400 rounded-xl font-mono text-xs hover:bg-slate-700"
                >
                  BATAL
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-cyber-blue text-slate-900 font-bold rounded-xl font-mono text-xs hover:bg-blue-400"
                >
                  SIMPAN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showProfile && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-2xl p-6 border-t-2 border-cyber-purple shadow-2xl animate-in fade-in zoom-in duration-200">
            <h3 className="font-bold text-xl mb-4 text-white tracking-wide">
              PENGATURAN KEAMANAN
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              Masukkan password baru untuk akun ini.
            </p>
            {msg && (
              <div
                className={`mb-4 p-2 rounded text-[10px] font-mono border ${
                  msg.type === "error"
                    ? "border-red-500 text-red-300"
                    : "border-green-500 text-green-300"
                }`}
              >
                {msg.text}
              </div>
            )}
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] text-cyber-purple font-mono ml-1 uppercase">
                  Password Baru
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700 text-white p-3 rounded-xl font-mono text-sm focus:outline-none focus:border-cyber-purple"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-cyber-purple/20 border border-cyber-purple text-cyber-purple rounded-xl font-bold hover:bg-cyber-purple hover:text-white transition"
              >
                UPDATE PASSWORD
              </button>
            </form>
            <button
              onClick={() => {
                setShowProfile(false);
                setMsg(null);
              }}
              className="w-full py-3 mt-2 text-slate-500 text-xs hover:text-white"
            >
              TUTUP
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL TAMBAH DOMPET (BARU) --- */}
      {showWalletModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-2xl p-6 border border-emerald-500/50 shadow-2xl animate-in zoom-in duration-200">
            <h3 className="font-bold text-lg text-white mb-4 tracking-wide font-mono">
              <span className="text-emerald-500">+</span> NEW VAULT
            </h3>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.target;
                const name = form.walletName.value;
                const type = form.walletType.value;
                const balance = parseFloat(form.initialBalance.value);

                try {
                  // Panggil Service
                  await walletService.addWallet(name, type, balance);

                  // Refresh Data Dompet
                  const updatedWallets = await walletService.getWallets();
                  setWallets(processWallets(updatedWallets));

                  // Refresh Transaksi (biar dropdown update juga)
                  getTransactions();

                  // Tutup Modal
                  setShowWalletModal(false);
                } catch (error) {
                  alert("Gagal membuat dompet: " + error.message);
                }
              }}
            >
              {/* Input Nama */}
              <div className="mb-4 space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-mono">
                  Nama Dompet
                </label>
                <input
                  name="walletName"
                  type="text"
                  placeholder="Contoh: BCA / Dompet Saku"
                  className="w-full bg-slate-900 border border-slate-600 text-white p-3 rounded-xl font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              {/* Input Tipe */}
              <div className="mb-4 space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-mono">
                  Tipe Aset
                </label>
                <select
                  name="walletType"
                  className="w-full bg-slate-900 border border-slate-600 text-white p-3 rounded-xl font-mono text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="cash">💵 Cash / Tunai</option>
                  <option value="bank">🏦 Bank Transfer</option>
                  <option value="ewallet">📱 E-Wallet (GoPay/OVO)</option>
                </select>
              </div>

              {/* Input Saldo Awal */}
              <div className="mb-6 space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-mono">
                  Saldo Saat Ini
                </label>
                <input
                  name="initialBalance"
                  type="number"
                  placeholder="0"
                  className="w-full bg-slate-900 border border-slate-600 text-white p-3 rounded-xl font-mono text-lg font-bold focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              {/* Tombol Aksi */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowWalletModal(false)}
                  className="flex-1 py-3 bg-slate-800 text-slate-400 rounded-xl font-mono text-xs hover:bg-slate-700"
                >
                  BATAL
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl font-mono text-xs hover:bg-emerald-500 shadow-lg shadow-emerald-500/20"
                >
                  CREATE
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL CALIBRATE (POPUP TEKNIS) --- */}
      {showCalibrateModal && calibrateWallet && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-2xl p-6 border border-yellow-500/50 shadow-[0_0_30px_rgba(234,179,8,0.2)] animate-in zoom-in duration-200">
            {/* Header Peringatan */}
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-yellow-500/20 text-yellow-500 rounded-full flex items-center justify-center text-2xl mx-auto mb-2 border border-yellow-500">
                ⚠️
              </div>
              <h3 className="font-bold text-lg text-white tracking-wide font-mono uppercase">
                SYSTEM CALIBRATION
              </h3>
              <p className="text-[10px] text-slate-400 font-mono mt-1">
                MEMAKSA UBAH SALDO:{" "}
                <span className="text-white font-bold">
                  {calibrateWallet.name}
                </span>
              </p>
            </div>

            <form onSubmit={handleCalibrate}>
              <div className="mb-6 space-y-2">
                <label className="text-[10px] text-yellow-500 uppercase font-mono tracking-widest">
                  Saldo Sebenarnya (Real Count)
                </label>
                <input
                  name="newBalance"
                  type="number"
                  defaultValue={calibrateWallet.balance}
                  className="w-full bg-slate-900 border border-yellow-500/30 text-white p-4 rounded-xl font-mono text-2xl font-bold focus:border-yellow-500 focus:outline-none text-center"
                  autoFocus
                />
                <p className="text-[9px] text-slate-500 text-center italic">
                  *Perubahan ini tidak akan dicatat di riwayat transaksi.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCalibrateModal(false)}
                  className="flex-1 py-3 bg-slate-800 text-slate-400 rounded-xl font-mono text-xs hover:bg-slate-700"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-yellow-600 text-white font-bold rounded-xl font-mono text-xs hover:bg-yellow-500 shadow-lg shadow-yellow-500/20 tracking-wider"
                >
                  OVERRIDE SYSTEM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL DETAIL KATEGORI (DRILL-DOWN MOBILE) */}
      {showDetailModal && detailCategory && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[70] flex items-end justify-center sm:items-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="glass-panel w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border-t sm:border border-cyber-blue/30 shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[80vh] slide-in-from-bottom-10 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-300">
            {/* DRAG HANDLE (Hiasan Mobile) */}
            <div className="w-full flex justify-center pt-3 pb-1 sm:hidden">
              <div className="w-12 h-1.5 bg-slate-700 rounded-full"></div>
            </div>

            {/* HEADER MODAL */}
            <div className="p-5 border-b border-white/10 bg-slate-900/50 flex justify-between items-start">
              <div>
                <p className="text-[9px] text-slate-400 font-mono uppercase tracking-widest mb-1">
                  INSPEKSI: {viewLabel}
                </p>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <span className="text-2xl">{detailCategory.icon}</span>
                  {detailCategory.name}
                </h3>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* TOTAL SPEND */}
            <div className="p-6 text-center bg-gradient-to-b from-slate-800/50 to-transparent">
              <span className="text-[10px] text-slate-400 font-mono uppercase">
                TOTAL TERBUANG
              </span>
              <div className="text-3xl font-bold font-mono text-white mt-1 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">
                {formatRupiah(detailCategory.value)}
              </div>
            </div>

            {/* DAFTAR DOSA (SCROLLABLE) */}
            <div className="overflow-y-auto p-4 space-y-2 flex-1 custom-scrollbar pb-10">
              {viewTransactions
                .filter((t) => (t.category || "lainnya") === detailCategory.id)
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                .map((t) => (
                  <div
                    key={t.id}
                    className="flex justify-between items-center p-3 rounded-xl bg-slate-900/60 border border-slate-800 active:border-cyber-blue transition"
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-200">
                        {t.description}
                      </span>
                      <span className="text-[9px] text-slate-500 font-mono">
                        {new Date(t.created_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <span className="text-sm font-bold font-mono text-red-400">
                      -{formatRupiah(t.amount)}
                    </span>
                  </div>
                ))}
              {viewTransactions.filter(
                (t) => (t.category || "lainnya") === detailCategory.id,
              ).length === 0 && (
                <div className="text-center py-8 text-slate-500 text-xs font-mono">
                  Data tidak ditemukan.
                </div>
              )}
            </div>

            {/* FOOTER (TOMBOL TUTUP BESAR) */}
            <div className="p-4 border-t border-white/5 bg-slate-900/80 backdrop-blur-md pb-8 sm:pb-4">
              <button
                onClick={() => setShowDetailModal(false)}
                className="w-full py-4 bg-slate-800 rounded-xl text-xs font-bold text-slate-300 active:bg-slate-700 transition shadow-lg"
              >
                TUTUP LAPORAN
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
