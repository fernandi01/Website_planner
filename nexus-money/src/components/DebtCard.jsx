// src/components/DebtCard.jsx
import React, { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

const DebtCard = () => {
  // --- STATE MANAGEMENT ---
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  // Tab Filter ('unpaid' atau 'paid')
  const [activeTab, setActiveTab] = useState("unpaid");

  // State Form & Editing
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState(null);

  // --- 1. LOGIKA UTAMA (CORE LOGIC) ---

  // FUNGSI GANTI TAB (ANTI-GLITCH / DATA HANTU) 👻🚫
  const handleSwitchTab = (tab) => {
    if (tab === activeTab) return;
    setDebts([]); // 1. Hapus data lama INSTAN
    setLoading(true); // 2. Nyalakan loading
    setActiveTab(tab); // 3. Pindah tab (trigger fetchDebts)
  };

  const fetchDebts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("debts")
      .select("*")
      .eq("status", activeTab)
      .order("created_at", { ascending: false });

    if (error) console.error("Error ambil data:", error);
    else setDebts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchDebts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // --- 2. ACTIONS (CRUD) ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !amount) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return alert("Login dulu!");

    try {
      if (editingId) {
        // Update
        const { error } = await supabase
          .from("debts")
          .update({ name: name, amount: parseFloat(amount) })
          .eq("id", editingId);
        if (error) throw error;
      } else {
        // Create
        const { error } = await supabase.from("debts").insert([
          {
            user_id: user.id,
            name: name,
            amount: parseFloat(amount),
            status: "unpaid",
          },
        ]);
        if (error) throw error;
      }
      resetForm();
      if (activeTab !== "unpaid")
        handleSwitchTab("unpaid"); // Paksa pindah ke unpaid
      else fetchDebts();
    } catch (error) {
      alert("Gagal simpan: " + error.message);
    }
  };

  const handleDelete = async (id) => {
    if (confirm("Hapus catatan ini selamanya?")) {
      const { error } = await supabase.from("debts").delete().eq("id", id);
      if (!error) fetchDebts();
    }
  };

  const handleLunas = async (id) => {
    if (confirm("Sudah lunas? Catatan akan dipindah ke Tab Riwayat.")) {
      await supabase.from("debts").update({ status: "paid" }).eq("id", id);
      fetchDebts();
    }
  };

  const handleRestore = async (id) => {
    if (confirm("Kembalikan ke daftar tagihan aktif?")) {
      await supabase.from("debts").update({ status: "unpaid" }).eq("id", id);
      fetchDebts();
    }
  };

  const handleEditClick = (debt) => {
    setEditingId(debt.id);
    setName(debt.name);
    setAmount(debt.amount);
    setShowForm(true);
  };

  const resetForm = () => {
    setName("");
    setAmount("");
    setEditingId(null);
    setShowForm(false);
  };

  const total = debts.reduce((acc, curr) => acc + (curr.amount || 0), 0);

  // --- 3. KOMPONEN TAMPILAN (RENDERERS) ---

  // HEADER (TAB & TOTAL)
  const renderHeader = () => (
    <div className="relative w-full h-10 mb-4 flex items-center justify-center">
      {/* TAB SWITCHER (CENTER) */}
      <div className="flex bg-slate-900/80 p-1 rounded-full border border-slate-700 backdrop-blur-md z-10 shadow-xl">
        <button
          onClick={() => handleSwitchTab("unpaid")}
          className={`text-[10px] font-mono font-bold tracking-widest uppercase px-4 py-1.5 rounded-full transition-all duration-300 ${
            activeTab === "unpaid"
              ? "bg-red-600 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)]"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          TAGIHAN
        </button>
        <button
          onClick={() => handleSwitchTab("paid")}
          className={`text-[10px] font-mono font-bold tracking-widest uppercase px-4 py-1.5 rounded-full transition-all duration-300 ${
            activeTab === "paid"
              ? "bg-emerald-600 text-white shadow-[0_0_15px_rgba(5,150,105,0.5)]"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          RIWAYAT
        </button>
      </div>

      {/* TOTAL AMOUNT (RIGHT - HANYA MUNCUL JIKA TIDAK LOADING) */}
      {activeTab === "unpaid" && !loading && total > 0 && (
        <div className="absolute right-0 top-1/2 -translate-y-1/2 animate-in fade-in slide-in-from-right-4 duration-500">
          <span className="text-red-400 text-[10px] font-mono font-bold bg-slate-900/90 px-3 py-1.5 rounded-lg border border-red-500/20 shadow-lg backdrop-blur-sm">
            Rp {total.toLocaleString("id-ID")}
          </span>
        </div>
      )}
    </div>
  );

  // TAMPILAN JIKA KOSONG (Empty State)
  if (!loading && debts.length === 0 && !showForm) {
    return (
      <div className="glass-panel p-6 rounded-2xl border border-dashed border-slate-700/50">
        <div className="mb-6 animate-in fade-in zoom-in duration-300">
          {renderHeader()}
          <div className="flex flex-col items-center justify-center text-center">
            <div className="text-4xl mb-2 grayscale opacity-50">
              {activeTab === "unpaid" ? "🤷‍♂️" : "📜"}
            </div>
            <p className="text-xs text-slate-500 font-mono mb-4">
              {activeTab === "unpaid"
                ? "Semua aman. Tidak ada yang ngutang."
                : "Belum ada sejarah pelunasan."}
            </p>
            {activeTab === "unpaid" && (
              <button
                onClick={() => setShowForm(true)}
                className="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-6 py-2 rounded-xl hover:text-white hover:border-cyber-blue hover:bg-slate-700 transition flex items-center gap-2"
              >
                📕 MULAI CATAT
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`glass-panel p-4 rounded-2xl border relative transition-colors duration-500 min-h-[150px] ${
        activeTab === "paid" ? "border-emerald-500/30" : "border-red-500/30"
      }`}
    >
      <div className="mb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {renderHeader()}

        {/* LOADING SKELETON (Muncul saat ganti tab) */}
        {loading && (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex justify-between items-center bg-slate-800/50 p-3 rounded-xl border border-slate-700/50"
              >
                <div className="flex gap-3 items-center">
                  <div className="w-10 h-10 rounded-full bg-slate-700"></div>
                  <div className="space-y-2">
                    <div className="h-3 w-20 bg-slate-700 rounded"></div>
                    <div className="h-2 w-12 bg-slate-700 rounded"></div>
                  </div>
                </div>
                <div className="h-4 w-16 bg-slate-700 rounded"></div>
              </div>
            ))}
          </div>
        )}

        {/* LIST DATA */}
        {!loading && !showForm && (
          <div className="space-y-3 animate-in fade-in duration-300">
            {debts.map((d) => (
              <div
                key={d.id}
                className="flex justify-between items-center bg-slate-900/50 p-3 rounded-xl border border-slate-800 hover:border-slate-700 transition-all"
              >
                {/* KIRI: Info */}
                <div className="flex gap-3 items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border shrink-0 shadow-lg ${
                      activeTab === "paid"
                        ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                        : "bg-slate-800 text-slate-400 border-slate-700"
                    }`}
                  >
                    {d.name.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <p
                      className={`text-sm font-bold capitalize leading-tight mb-1 ${
                        activeTab === "paid"
                          ? "text-slate-500 line-through decoration-slate-600"
                          : "text-slate-200"
                      }`}
                    >
                      {d.name}
                    </p>

                    {activeTab === "unpaid" ? (
                      <div className="flex items-center gap-2">
                        <p className="text-[9px] text-slate-500 font-mono">
                          {new Date(d.created_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                        <div className="w-[1px] h-2 bg-slate-700/50"></div>
                        <button
                          onClick={() => handleEditClick(d)}
                          className="text-[9px] text-blue-400/70 hover:text-blue-400 transition"
                        >
                          EDIT
                        </button>
                        <div className="w-[1px] h-2 bg-slate-700/50"></div>
                        <button
                          onClick={() => handleDelete(d.id)}
                          className="text-[9px] text-red-400/70 hover:text-red-400 transition"
                        >
                          HAPUS
                        </button>
                      </div>
                    ) : (
                      <p className="text-[9px] text-emerald-500/50 font-mono italic">
                        Lunas: {new Date().toLocaleDateString("id-ID")}
                      </p>
                    )}
                  </div>
                </div>

                {/* KANAN: Action */}
                <div className="text-right flex flex-col items-end gap-1">
                  <p
                    className={`text-xs font-mono font-bold ${
                      activeTab === "paid"
                        ? "text-emerald-500/70"
                        : "text-white"
                    }`}
                  >
                    Rp {d.amount.toLocaleString("id-ID")}
                  </p>

                  {activeTab === "unpaid" ? (
                    <button
                      onClick={() => handleLunas(d.id)}
                      className="text-[9px] font-bold px-3 py-1.5 bg-emerald-600 text-white rounded-lg shadow-[0_0_10px_rgba(5,150,105,0.3)] active:scale-95 transition hover:bg-emerald-500"
                    >
                      LUNAS
                    </button>
                  ) : (
                    <button
                      onClick={() => handleRestore(d.id)}
                      className="text-[8px] px-2 py-1 bg-slate-800 text-slate-400 rounded border border-slate-700 hover:text-white hover:border-slate-500 transition"
                    >
                      ↩ BALIKIN
                    </button>
                  )}
                </div>
              </div>
            ))}

            {activeTab === "unpaid" && (
              <button
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="w-full py-3 text-[10px] font-bold text-slate-500 border border-dashed border-slate-700 rounded-xl hover:text-white hover:border-cyber-blue hover:bg-slate-800/50 transition mt-2"
              >
                + TAMBAH BARU
              </button>
            )}
          </div>
        )}

        {/* FORM INPUT */}
        {showForm && !loading && (
          <form
            onSubmit={handleSubmit}
            className="animate-in zoom-in duration-200"
          >
            <h3 className="text-xs font-bold text-white mb-3 flex items-center gap-2">
              {editingId ? "✏️ EDIT CATATAN" : "📝 CATAT HUTANG BARU"}
            </h3>

            <div className="space-y-3 mb-4">
              <div>
                <label className="text-[9px] text-slate-400 uppercase font-mono block mb-1">
                  Nama
                </label>
                <input
                  autoFocus
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-red-500 transition"
                  placeholder="Siapa?"
                  required
                />
              </div>

              <div>
                <label className="text-[9px] text-slate-400 uppercase font-mono block mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-red-500 transition"
                  placeholder="0"
                  required
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 py-3 bg-slate-800 text-slate-400 text-xs font-bold rounded-xl hover:bg-slate-700 transition"
              >
                BATAL
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-red-600 text-white text-xs font-bold rounded-xl hover:bg-red-500 shadow-lg shadow-red-500/20 transition"
              >
                {editingId ? "UPDATE" : "SIMPAN"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default DebtCard;
