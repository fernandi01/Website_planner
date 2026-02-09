// src/components/Stats.jsx
import React, { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const Stats = ({ transactions }) => {
  // 1. STATE TAHUN (Agar dinamis)
  const [year, setYear] = useState(new Date().getFullYear());

  // 2. FUNGSI PEMBANTU FORMAT RUPIAH
  const formatRupiah = (number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(number);
  };

  // 3. LOGIKA AGREGASI DATA (THE BRAIN) - Pindah ke sini!
  const annualData = (() => {
    // Siapkan 12 bulan kosong
    const data = Array.from({ length: 12 }, (_, i) => ({
      name: new Date(0, i)
        .toLocaleString("id-ID", { month: "short" })
        .toUpperCase(),
      income: 0,
      expense: 0,
    }));

    transactions.forEach((t) => {
      const date = new Date(t.created_at);
      // Filter Tahun Sesuai Pilihan User
      if (date.getFullYear() === year) {
        const monthIndex = date.getMonth();

        if (t.type === "income") {
          data[monthIndex].income += t.amount;
        } else if (t.type === "expense") {
          // Abaikan kategori 'pindah' (Mutasi) & 'titipan'
          const isIgnored = ["pindah", "titipan"].includes(t.category);
          if (!isIgnored) {
            data[monthIndex].expense += t.amount;
          }
        }
      }
    });

    return data;
  })();

  // 4. HITUNG TOTAL TAHUNAN (SUMMARY)
  const totalIncome = annualData.reduce((acc, curr) => acc + curr.income, 0);
  const totalExpense = annualData.reduce((acc, curr) => acc + curr.expense, 0);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
      {/* HEADER TAHUN (Simple Navigation) */}
      <div className="flex items-center justify-center gap-4 py-4">
        <button
          onClick={() => setYear(year - 1)}
          className="p-2 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition"
        >
          ◀
        </button>
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white tracking-widest font-mono">
            {year}
          </h2>
          <p className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">
            ANNUAL REPORT
          </p>
        </div>
        <button
          onClick={() => setYear(year + 1)}
          disabled={year === new Date().getFullYear()} // Gak bisa lihat masa depan
          className="p-2 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
        >
          ▶
        </button>
      </div>

      {/* CHART AREA */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-700/50 shadow-2xl relative overflow-hidden">
        {/* Background Hiasan */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-cyber-blue/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="h-[320px] w-full relative z-10">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={annualData}
              margin={{ top: 20, right: 0, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#334155"
                vertical={false}
                opacity={0.5}
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 9, fill: "#64748b", fontFamily: "monospace" }}
                axisLine={false}
                tickLine={false}
                dy={10}
              />
              <YAxis
                tick={{ fontSize: 9, fill: "#64748b", fontFamily: "monospace" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) => `${val / 1000}k`}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.05)" }}
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "12px",
                  color: "#fff",
                  boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.5)",
                }}
                formatter={(value) => formatRupiah(value)}
                labelStyle={{
                  color: "#94a3b8",
                  fontSize: "12px",
                  marginBottom: "5px",
                }}
              />
              <Legend
                iconType="circle"
                wrapperStyle={{
                  fontSize: "10px",
                  paddingTop: "20px",
                  fontFamily: "monospace",
                }}
              />
              {/* Batang Income (Hijau) */}
              <Bar
                dataKey="income"
                name="INCOME"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                barSize={8}
                animationDuration={1500}
              />
              {/* Batang Expense (Merah) */}
              <Bar
                dataKey="expense"
                name="EXPENSE"
                fill="#ef4444"
                radius={[4, 4, 0, 0]}
                barSize={8}
                animationDuration={1500}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* SUMMARY CARDS (KARTU RINGKASAN) */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glass-panel p-5 rounded-2xl text-center border-t-4 border-emerald-500 relative overflow-hidden group">
          <div className="absolute inset-0 bg-emerald-500/5 group-hover:bg-emerald-500/10 transition"></div>
          <p className="text-[9px] text-slate-400 font-mono uppercase tracking-widest mb-1 relative z-10">
            TOTAL INCOME
          </p>
          <p className="text-lg md:text-xl font-bold text-emerald-400 font-mono relative z-10">
            {formatRupiah(totalIncome)}
          </p>
        </div>

        <div className="glass-panel p-5 rounded-2xl text-center border-t-4 border-red-500 relative overflow-hidden group">
          <div className="absolute inset-0 bg-red-500/5 group-hover:bg-red-500/10 transition"></div>
          <p className="text-[9px] text-slate-400 font-mono uppercase tracking-widest mb-1 relative z-10">
            TOTAL SPENDING
          </p>
          <p className="text-lg md:text-xl font-bold text-red-400 font-mono relative z-10">
            {formatRupiah(totalExpense)}
          </p>
        </div>
      </div>

      {/* NETT FLOW (SELISIH) */}
      <div
        className={`glass-panel p-4 rounded-xl text-center border border-dashed ${
          totalIncome - totalExpense >= 0
            ? "border-emerald-500/30 text-emerald-500"
            : "border-red-500/30 text-red-500"
        }`}
      >
        <span className="text-[10px] font-mono uppercase mr-2 text-slate-500">
          NET CASHFLOW:
        </span>
        <span className="font-bold font-mono text-lg">
          {totalIncome - totalExpense > 0 ? "+" : ""}{" "}
          {formatRupiah(totalIncome - totalExpense)}
        </span>
      </div>
    </div>
  );
};

export default Stats;
