// src/components/LoginPage.jsx
import React, { useState } from "react";
import { supabase } from "../supabaseClient";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState(""); // <-- State buat nampung Kode OTP
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Mode sekarang ada 4: 'login', 'register', 'forgot', 'verify'
  const [mode, setMode] = useState("login");
  const [msg, setMsg] = useState(null);

  // --- 1. HANDLE REGISTER / LOGIN / LUPA PASSWORD ---
  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);

    try {
      // A. LUPA PASSWORD
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setMsg({
          type: "success",
          text: "CEK EMAIL: Link reset password telah dikirim.",
        });
      }

      // B. REGISTER (DAFTAR BARU)
      else if (mode === "register") {
        if (password !== confirmPassword)
          throw new Error("Password tidak sama!");
        if (password.length < 6)
          throw new Error("Password minimal 6 karakter.");

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });

        if (error) throw error;

        // SUKSES DAFTAR -> PINDAH KE HALAMAN INPUT OTP
        setMsg({
          type: "success",
          text: "KODE TERKIRIM! Cek email & masukkan 6 digit kode.",
        });
        setMode("verify"); // <--- Pindah ke mode Verify
      }

      // C. LOGIN BIASA
      else if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (error) {
      setMsg({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  };

  // --- 2. HANDLE VERIFIKASI OTP ---
  // --- 2. HANDLE VERIFIKASI OTP (VERSI PERBAIKAN) ---
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);

    // 1. Bersihkan Input (Hapus spasi yang gak sengaja kepaste)
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    try {
      // 2. Coba Verifikasi dengan Tipe 'signup'
      // PERUBAHAN: Hapus "data" dari dalam kurung kurawal {}, sisakan "error" saja
      const { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanOtp,
        type: "signup",
      });

      if (error) {
        // 3. JIKA GAGAL: Cek error aslinya di Console
        console.log("Error Verifikasi Signup:", error.message);

        // PERUBAHAN: Hapus "data: data2", ambil "error: error2" saja
        const { error: error2 } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanOtp,
          type: "email",
        });

        if (error2) throw error2; // Kalau masih gagal juga, baru nyerah
      }

      // Sukses Verifikasi
      setMsg({ type: "success", text: "VERIFIKASI SUKSES! Mengalihkan..." });
    } catch (error) {
      console.error("Gagal Verifikasi:", error); // <-- Cek Console Browser (F12) untuk liat error asli

      // Tampilkan pesan error asli dari Supabase biar kita tau kenapa
      // (Contoh: "Token has expired" atau "Token is invalid")
      setMsg({
        type: "error",
        text: error.message || "Kode salah atau kadaluarsa.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Background Hiasan */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-cyber-blue/20 rounded-full blur-[120px]"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-cyber-purple/20 rounded-full blur-[120px]"></div>

      <div className="glass-panel w-full max-w-sm p-8 rounded-2xl relative z-10 border border-slate-700/50 shadow-2xl animate-in zoom-in duration-300">
        <h1 className="text-3xl font-bold text-center mb-2 bg-clip-text text-transparent bg-linear-to-r from-cyber-blue to-cyber-purple tracking-wider">
          NEXUS MONEY
        </h1>

        {/* 2. TAGLINE BARU (Kita selipkan di sini, kecil saja warna biru neon) */}
        <p className="text-[10px] text-cyber-blue font-mono text-center tracking-[0.2em] mb-6 opacity-80">
          GAMIFIED BUDGET CONTROL
        </p>

        {/* --- PESAN STATUS (ERROR / SUCCESS) --- */}
        <p className="text-center text-slate-500 text-xs font-mono mb-8 uppercase tracking-widest">
          {mode === "login"
            ? "Identify Yourself"
            : mode === "register"
            ? "New Agent Registration"
            : mode === "verify"
            ? "Security Check"
            : "Recovery Mode"}
        </p>

        {msg && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs font-mono border ${
              msg.type === "error"
                ? "bg-red-900/20 border-red-500 text-red-300"
                : "bg-green-900/20 border-green-500 text-green-300"
            }`}
          >
            {msg.text}
          </div>
        )}

        {/* --- FORM UTAMA (LOGIN/REGISTER/FORGOT) --- */}
        {mode !== "verify" ? (
          <form onSubmit={handleAuth} className="space-y-4">
            {/* Input Nama (Hanya Register) */}
            {mode === "register" && (
              <div className="space-y-1 animate-in fade-in slide-in-from-top-2">
                <label className="text-[10px] text-slate-400 font-mono ml-1 uppercase">
                  Call Sign (Nama)
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-900/50 border border-slate-700 text-white p-3 rounded-xl focus:outline-none focus:border-cyber-blue transition font-mono text-sm"
                  placeholder="e.g. Commander X"
                  required
                />
              </div>
            )}

            {/* Input Email */}
            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 font-mono ml-1 uppercase">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-900/50 border border-slate-700 text-white p-3 rounded-xl focus:outline-none focus:border-cyber-blue transition font-mono text-sm"
                placeholder="name@email.com"
                required
              />
            </div>

            {/* Input Password (Kecuali Forgot) */}
            {mode !== "forgot" && (
              <div className="space-y-1 relative animate-in fade-in">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] text-slate-400 font-mono ml-1 uppercase">
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setMsg(null);
                      }}
                      className="text-[10px] text-cyber-purple hover:text-white transition font-mono"
                    >
                      LUPA PASSWORD?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-900/50 border border-slate-700 text-white p-3 rounded-xl focus:outline-none focus:border-cyber-purple transition font-mono text-sm pr-10"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[10px] text-cyber-blue font-mono hover:text-white tracking-wider"
                  >
                    {showPassword ? "[ HIDE ]" : "[ SHOW ]"}
                  </button>
                </div>
              </div>
            )}

            {/* Input Confirm Password (Hanya Register) */}
            {mode === "register" && (
              <div className="space-y-1 animate-in fade-in slide-in-from-top-2 relative">
                <label className="text-[10px] text-slate-400 font-mono ml-1 uppercase">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`w-full bg-slate-900/50 border text-white p-3 rounded-xl focus:outline-none transition font-mono text-sm ${
                    confirmPassword && password !== confirmPassword
                      ? "border-red-500 focus:border-red-500"
                      : "border-slate-700 focus:border-cyber-purple"
                  }`}
                  placeholder="••••••••"
                  required
                />
              </div>
            )}

            <button
              disabled={loading}
              className="w-full py-4 mt-2 bg-linear-to-r from-cyber-blue to-cyber-purple rounded-xl text-white font-bold tracking-wider shadow-lg hover:shadow-neon-blue transition transform active:scale-95 disabled:opacity-50"
            >
              {loading
                ? "PROCESSING..."
                : mode === "login"
                ? "MASUK"
                : mode === "register"
                ? "DAFTAR SEKARANG"
                : "KIRIM LINK RESET"}
            </button>
          </form>
        ) : (
          /* --- FORM KHUSUS OTP (VERIFY MODE) --- */
          <form
            onSubmit={handleVerifyOtp}
            className="space-y-6 animate-in zoom-in"
          >
            <div className="text-center space-y-2">
              <p className="text-sm text-slate-300">
                Masukkan 6 digit kode yang dikirim ke:
              </p>
              <p className="text-cyber-blue font-mono font-bold">{email}</p>
            </div>

            <div className="space-y-1">
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="w-full bg-slate-900/50 border border-cyber-blue text-white p-4 rounded-xl focus:outline-none text-center font-mono text-2xl tracking-[0.5em]"
                placeholder="000000"
                maxLength={6}
                required
                autoFocus
              />
            </div>

            <button
              disabled={loading}
              className="w-full py-4 bg-emerald-600 rounded-xl text-white font-bold tracking-wider shadow-lg hover:bg-emerald-500 transition transform active:scale-95 disabled:opacity-50"
            >
              {loading ? "VERIFYING..." : "VERIFIKASI KODE"}
            </button>

            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full text-xs text-slate-500 hover:text-white mt-4 underline"
            >
              Batal / Salah Email?
            </button>
          </form>
        )}

        {/* --- FOOTER LINK GANTI MODE --- */}
        {mode !== "verify" && (
          <div className="mt-6 text-center">
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setMsg(null);
                setConfirmPassword("");
              }}
              className="text-xs text-slate-400 hover:text-white transition font-mono underline decoration-cyber-blue underline-offset-4"
            >
              {mode === "login"
                ? "BELUM PUNYA AKUN? DAFTAR"
                : "KEMBALI KE LOGIN"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LoginPage;
