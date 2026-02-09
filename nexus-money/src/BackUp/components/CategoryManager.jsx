// src/components/CategoryManager.jsx
import React, { useState, useEffect } from "react";
import { categoryService } from "../services/categoryService";

const CategoryManager = ({ onClose, onUpdate }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  // State Form
  const [name, setName] = useState("");
  const [type, setType] = useState("expense"); // expense | income
  const [icon, setIcon] = useState("✨");
  const [color, setColor] = useState("#ec4899");

  // Load Data saat dibuka
  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const data = await categoryService.getCategories();
      setCategories(data);
    } catch (err) {
      alert("Gagal load kategori: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name) return;
    setLoading(true);
    try {
      await categoryService.addCategory(name, type, icon, color);
      setName("");
      setIcon("✨"); // Reset form
      loadCategories(); // Refresh list internal
      if (onUpdate) onUpdate(); // Signal ke Dashboard untuk refresh
    } catch (err) {
      alert("Gagal tambah: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, isDefault) => {
    if (isDefault) {
      alert(
        "⚠️ Kategori bawaan sistem tidak bisa dihapus (demi keamanan data).",
      );
      return;
    }
    if (
      confirm(
        "Hapus kategori ini? Pastikan tidak ada transaksi yang menggunakannya.",
      )
    ) {
      try {
        await categoryService.deleteCategory(id);
        loadCategories();
        if (onUpdate) onUpdate();
      } catch (err) {
        alert("Gagal hapus: " + err.message);
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl flex flex-col max-h-[90vh] shadow-2xl">
        {/* HEADER */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-800/50 rounded-t-2xl">
          <h2 className="text-white font-bold text-lg tracking-wide">
            🔧 THE ARCHITECT
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition"
          >
            ✕
          </button>
        </div>

        {/* CONTENT SCROLLABLE */}
        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
          {/* 1. FORM TAMBAH */}
          <div className="bg-slate-800/40 rounded-xl p-4 mb-6 border border-slate-700/50">
            <h3 className="text-xs text-slate-400 font-bold uppercase mb-3">
              Buat Kategori Baru
            </h3>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="flex gap-2">
                {/* TIPE (Income/Expense) */}
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="bg-black/30 border border-slate-600 text-white text-xs rounded-lg px-2 outline-none focus:border-indigo-500"
                >
                  <option value="expense">Pengeluaran 💸</option>
                  <option value="income">Pemasukan 💰</option>
                </select>

                {/* NAMA */}
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama (ex: Skincare)"
                  className="flex-1 bg-black/30 border border-slate-600 text-white text-sm rounded-lg p-2 outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="flex gap-2">
                {/* ICON */}
                <div className="w-1/4">
                  <input
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="Emoji"
                    className="w-full text-center bg-black/30 border border-slate-600 text-white text-xl rounded-lg p-2 outline-none focus:border-indigo-500"
                  />
                </div>

                {/* COLOR PICKER CUSTOM */}
                <div
                  className="flex-1 relative h-[46px] rounded-lg border border-slate-600 overflow-hidden cursor-pointer group"
                  style={{ backgroundColor: color }}
                >
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] text-white/80 font-bold pointer-events-none group-hover:bg-black/10">
                    🎨 PILIH WARNA
                  </div>
                </div>

                <button
                  disabled={loading}
                  className="w-1/4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold text-xl flex items-center justify-center transition-all disabled:opacity-50"
                >
                  +
                </button>
              </div>
            </form>
          </div>

          {/* 2. LIST KATEGORI */}
          <h3 className="text-xs text-slate-400 font-bold uppercase mb-3">
            Daftar Kategori
          </h3>
          <div className="grid grid-cols-1 gap-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="group flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-600 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-xl shadow-inner"
                    style={{
                      backgroundColor: `${cat.color}20`,
                      border: `1px solid ${cat.color}40`,
                    }}
                  >
                    {cat.icon}
                  </div>
                  <div>
                    <h4 className="text-white text-sm font-bold">{cat.name}</h4>
                    <p
                      className="text-[10px] font-mono"
                      style={{
                        color: cat.type === "income" ? "#34d399" : "#f87171",
                      }}
                    >
                      {cat.type === "income" ? "Pemasukan" : "Pengeluaran"}
                    </p>
                  </div>
                </div>

                {/* Tombol Hapus (Cuma muncul kalau bukan default) */}
                {!cat.is_default && (
                  <button
                    onClick={() => handleDelete(cat.id, cat.is_default)}
                    className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                  >
                    🗑️
                  </button>
                )}
                {cat.is_default && (
                  <span className="text-[9px] text-slate-600 bg-slate-800 px-2 py-1 rounded border border-slate-700">
                    BAWAAN
                  </span>
                )}
              </div>
            ))}

            {categories.length === 0 && !loading && (
              <div className="text-center text-slate-500 text-xs py-4">
                Data kosong. Refresh coba.
              </div>
            )}
          </div>
        </div>

        {/* FOOTER */}
        <div className="p-4 border-t border-slate-800 bg-slate-800/30 rounded-b-2xl">
          <button
            onClick={onClose}
            className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-sm font-bold transition"
          >
            SELESAI MENGATUR
          </button>
        </div>
      </div>
    </div>
  );
};

export default CategoryManager;
