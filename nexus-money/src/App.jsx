// src/App.jsx
import { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import LoginPage from "./components/LoginPage";
import Dashboard from "./components/Dashboard"; // <-- Import baru

// --- APP UTAMA ---
function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Cek session saat pertama kali buka
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Mendengarkan event login/logout
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 1. Tampilan Loading Awal
  if (loading)
    return (
      <div className="min-h-screen bg-[#0F172A] flex items-center justify-center text-cyber-blue animate-pulse font-mono tracking-widest">
        INITIALIZING SYSTEM...
      </div>
    );

  // 2. Kalau belum login -> Tampilkan Login Page
  if (!session) {
    return <LoginPage />;
  }

  // 3. Kalau sudah login -> Tampilkan Dashboard
  return <Dashboard session={session} key={session.user.id} />;
}

export default App;
