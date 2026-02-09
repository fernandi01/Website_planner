// src/components/GoalWidget.jsx
import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "../supabaseClient";

// --- 1. ICONS (SVG) ---
const IconTrash = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 6h18"></path>
    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
  </svg>
);

const IconPlus = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 5v14"></path>
    <path d="M5 12h14"></path>
  </svg>
);

const IconPencil = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
  </svg>
);

const formatRupiah = (num) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(num);

const GoalWidget = ({ wallets, onUpdate, updateTrigger }) => {
  const [goals, setGoals] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [loading, setLoading] = useState(false);

  // State Form
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [icon, setIcon] = useState("🚀");
  const [color, setColor] = useState("#3b82f6");

  // State Top Up
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [sourceWalletId, setSourceWalletId] = useState("");

  const fetchGoals = useCallback(async () => {
    const { data } = await supabase
      .from("goals")
      .select("*")
      .order("created_at");
    if (data) setGoals(data);
  }, []);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals, updateTrigger]);

  // --- ACTIONS ---
  const openNewModal = () => {
    setEditingId(null);
    setName("");
    setTargetAmount("");
    setIcon("🚀");
    setColor("#3b82f6");
    setShowModal(true);
  };

  const openEditModal = (g) => {
    setEditingId(g.id);
    setName(g.name);
    setTargetAmount(g.target_amount);
    setIcon(g.icon);
    setColor(g.color);
    setShowModal(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setLoading(true);
    const user = (await supabase.auth.getUser()).data.user;
    const goalData = {
      name,
      target_amount: parseFloat(targetAmount),
      icon,
      color,
    };

    let error;
    if (editingId) {
      const { error: updateError } = await supabase
        .from("goals")
        .update(goalData)
        .eq("id", editingId);
      error = updateError;
    } else {
      goalData.user_id = user.id;
      goalData.current_amount = 0;
      const { error: insertError } = await supabase
        .from("goals")
        .insert(goalData);
      error = insertError;
    }

    if (!error) {
      setShowModal(false);
      fetchGoals();
    } else {
      alert("Gagal menyimpan: " + error.message);
    }
    setLoading(false);
  };

  const handleTopUp = async (e) => {
    e.preventDefault();
    if (!selectedGoal || !sourceWalletId || !topUpAmount) return;

    setLoading(true);
    const amount = parseFloat(topUpAmount);

    if (amount <= 0) {
      alert("Nominal tidak valid!");
      setLoading(false);
      return;
    }

    try {
      const { data: freshWallet } = await supabase
        .from("wallets")
        .select("balance")
        .eq("id", sourceWalletId)
        .single();
      if (!freshWallet || freshWallet.balance < amount) {
        alert("Saldo dompet tidak cukup!");
        setLoading(false);
        return;
      }

      const user = (await supabase.auth.getUser()).data.user;
      await supabase.from("transactions").insert({
        user_id: user.id,
        description: `Tabungan: ${selectedGoal.name}`,
        amount: amount,
        type: "expense",
        category: "lainnya",
        wallet_id: sourceWalletId,
      });

      const { data: freshGoal } = await supabase
        .from("goals")
        .select("current_amount")
        .eq("id", selectedGoal.id)
        .single();
      const current = freshGoal
        ? freshGoal.current_amount
        : selectedGoal.current_amount;

      await supabase
        .from("goals")
        .update({ current_amount: current + amount })
        .eq("id", selectedGoal.id);

      alert(`🎉 Berhasil menabung ${formatRupiah(amount)}!`);
      setShowTopUpModal(false);
      setTopUpAmount("");
      fetchGoals();
      onUpdate();
    } catch (error) {
      alert("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Hapus target ini?")) {
      await supabase.from("goals").delete().eq("id", id);
      fetchGoals();
    }
  };

  return (
    <div className="my-8">
      {/* HEADER WIDGET */}
      <div className="flex justify-between items-center mb-5 px-1">
        <div>
          <h2 className="text-white text-sm font-bold tracking-wide">
            JEJAK MIMPI
          </h2>
          <p className="text-[10px] text-slate-500 font-mono mt-0.5">
            Wujudkan mimpimu, satu per satu.
          </p>
        </div>
        <button
          onClick={openNewModal}
          className="text-[10px] flex items-center gap-1.5 bg-slate-800 text-white border border-slate-700 px-3 py-2 rounded-xl hover:bg-slate-700 hover:border-slate-500 transition-all active:scale-95 shadow-sm"
        >
          <IconPlus /> TARGET
        </button>
      </div>

      {/* LIST GOALS */}
      <div className="space-y-4">
        {goals.map((g) => {
          const progress = Math.min(
            (g.current_amount / g.target_amount) * 100,
            100,
          );
          const isCompleted = progress >= 100;

          return (
            <div
              key={g.id}
              className="group backdrop-blur-md rounded-2xl p-5 relative overflow-hidden transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5"
              style={{
                background: `linear-gradient(135deg, ${g.color}15 0%, rgba(15, 23, 42, 0.6) 100%)`,
                border: `1px solid ${g.color}30`,
              }}
            >
              {/* Efek Glow Halus saat Selesai */}
              {isCompleted && (
                <div className="absolute inset-0 bg-emerald-500/10 pointer-events-none animate-pulse"></div>
              )}

              {/* === HEADER KARTU (Nama & Tombol) === */}
              <div className="flex justify-between items-start mb-4 relative z-10">
                {/* BAGIAN KIRI: Icon & Info */}
                <div className="flex items-start gap-3 flex-1 min-w-0 mr-2">
                  <div className="relative shrink-0 mt-0.5">
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl text-xl shadow-inner transition-transform group-hover:scale-105"
                      style={{
                        backgroundColor: `${g.color}20`,
                        border: `1px solid ${g.color}40`,
                      }}
                    >
                      {g.icon}
                    </div>
                  </div>

                  <div className="min-w-0 break-words flex-1">
                    <h3 className="text-white font-bold text-sm tracking-wide leading-tight">
                      {g.name}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">
                      Target:{" "}
                      <span className="text-slate-300 font-bold">
                        {formatRupiah(g.target_amount)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* BAGIAN KANAN: Tombol Aksi */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => openEditModal(g)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-black/20 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                    title="Edit"
                  >
                    <IconPencil />
                  </button>
                  <button
                    onClick={() => handleDelete(g.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-black/20 text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    title="Hapus"
                  >
                    <IconTrash />
                  </button>
                  {!isCompleted && (
                    <button
                      onClick={() => {
                        setSelectedGoal(g);
                        setShowTopUpModal(true);
                      }}
                      className="ml-1 flex items-center gap-1 bg-slate-800 border border-slate-700 text-white px-3 py-1.5 rounded-full text-[10px] font-bold hover:bg-slate-700 hover:border-slate-500 transition-all shadow-sm active:scale-95 whitespace-nowrap"
                    >
                      <IconPlus /> ISI
                    </button>
                  )}
                </div>
              </div>

              {/* === PROGRESS BAR (MODERN PILL) === */}
              {/* Container Bar: Rounded Full (Pill Shape) + Border Halus */}
              <div className="relative h-7 w-full bg-slate-900/50 rounded-full overflow-hidden border border-white/5 shadow-inner">
                {/* 1. Bar Pengisi (Gradient & Glow) */}
                <div
                  className="h-full relative transition-all duration-1000 ease-out"
                  style={{
                    width: `${progress}%`,
                    // Gradient Dinamis: Lebih terang di atas (efek tabung kaca)
                    background: isCompleted
                      ? `linear-gradient(to bottom, #34d399, #10b981)` // Hijau kalau selesai
                      : `linear-gradient(to bottom, ${g.color}, ${g.color}CC)`, // Warna User
                    boxShadow: `0 0 15px ${g.color}60`, // Neon Glow
                  }}
                >
                  {/* Efek Kilau Kaca (Shine) di setengah atas */}
                  <div className="absolute top-0 left-0 right-0 h-[40%] bg-white/20"></div>
                </div>

                {/* 2. Teks Info (CENTERED & Drop Shadow Kuat) */}
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold text-white z-10 tracking-wider">
                  {/* Shadow Teks agar terbaca di warna terang */}
                  <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                    {g.current_amount > 0 ? (
                      <>
                        {formatRupiah(g.current_amount)}
                        <span className="opacity-90 ml-1.5 font-normal">
                          ({progress.toFixed(0)}%)
                        </span>
                      </>
                    ) : (
                      <span className="opacity-60 text-slate-400">0%</span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {goals.length === 0 && (
          <div
            onClick={openNewModal}
            className="flex flex-col items-center justify-center py-10 border border-dashed border-slate-700 rounded-2xl cursor-pointer hover:bg-slate-800/30 hover:border-slate-600 transition group"
          >
            <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition text-xl">
              ✨
            </div>
            <p className="text-slate-400 text-xs font-bold">
              Belum ada target impian.
            </p>
          </div>
        )}
      </div>

      {/* MODAL FORM */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-white font-bold mb-6 text-lg">
              {editingId ? "✏️ Edit Target" : "✨ Target Baru"}
            </h3>
            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div>
                <label className="text-[10px] text-slate-400 mb-1 block ml-1 uppercase font-bold">
                  Nama Target
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Misal: iPhone 16"
                  className="w-full bg-black/40 border border-slate-700 rounded-xl p-3 text-white text-sm outline-none focus:border-indigo-500 transition-colors"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 mb-1 block ml-1 uppercase font-bold">
                  Butuh Dana
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono">
                    Rp
                  </span>
                  <input
                    type="number"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="0"
                    className="w-full bg-black/40 border border-slate-700 rounded-xl p-3 pl-10 text-white text-lg font-mono outline-none focus:border-indigo-500 transition-colors"
                    required
                  />
                </div>
              </div>
              <div className="flex gap-3 p-1">
                <div className="flex-1">
                  <label className="text-[10px] text-slate-400 mb-1 block text-center">
                    Ikon
                  </label>
                  <input
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="🚀"
                    maxLength={2}
                    className="w-full text-center bg-black/40 border border-slate-700 rounded-xl h-[54px] text-3xl outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-slate-400 mb-1 block text-center">
                    Warna
                  </label>
                  <div
                    className="relative w-full h-[54px] rounded-xl border border-slate-700 overflow-hidden cursor-pointer group hover:border-indigo-500 transition-all"
                    style={{ backgroundColor: color }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center gap-2 text-white/90 font-bold text-xs pointer-events-none drop-shadow-md">
                      <span>🎨</span> Ubah
                    </div>
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
              <button
                disabled={loading}
                className="w-full bg-indigo-600 py-3.5 rounded-xl text-white font-bold text-sm hover:bg-indigo-500 disabled:opacity-50 transition-all mt-2"
              >
                {loading
                  ? "Menyimpan..."
                  : editingId
                    ? "SIMPAN PERUBAHAN"
                    : "SIMPAN TARGET"}
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-full py-3 text-slate-400 text-xs hover:text-white transition"
              >
                Batal
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TOP UP */}
      {showTopUpModal && selectedGoal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="text-center mb-6">
              <div
                className="w-16 h-16 mx-auto bg-slate-800 rounded-2xl flex items-center justify-center text-4xl mb-3 shadow-inner"
                style={{ color: selectedGoal.color }}
              >
                {selectedGoal.icon}
              </div>
              <h3 className="text-white font-bold text-lg">
                Nabung: {selectedGoal.name}
              </h3>
            </div>
            <form onSubmit={handleTopUp} className="space-y-4">
              <div>
                <label className="text-[10px] text-slate-500 uppercase font-bold ml-1">
                  Sumber Dana
                </label>
                <select
                  value={sourceWalletId}
                  onChange={(e) => setSourceWalletId(e.target.value)}
                  className="w-full bg-black/40 border border-slate-700 rounded-xl p-3 text-white text-sm outline-none cursor-pointer focus:border-emerald-500"
                  required
                >
                  <option value="">-- Pilih Dompet --</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} (Rp {w.balance.toLocaleString("id-ID")})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-500 uppercase font-bold ml-1">
                  Nominal
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500 font-mono font-bold">
                    Rp
                  </span>
                  <input
                    type="number"
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                    placeholder="0"
                    className="w-full bg-black/40 border border-slate-700 rounded-xl p-3 pl-10 text-white text-xl font-mono outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>
              <button
                disabled={loading}
                className="w-full bg-emerald-600 py-3.5 rounded-xl text-white font-bold text-sm hover:bg-emerald-500 shadow-lg shadow-emerald-900/20 mt-2"
              >
                {loading ? "Memproses..." : "KONFIRMASI ALOKASI"}
              </button>
              <button
                type="button"
                onClick={() => setShowTopUpModal(false)}
                className="w-full py-3 text-slate-400 text-xs hover:text-white transition"
              >
                Batal
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GoalWidget;
