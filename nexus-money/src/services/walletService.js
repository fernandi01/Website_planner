import { supabase } from "../supabaseClient";

export const walletService = {
  // 1. Ambil Semua Dompet User
  getWallets: async () => {
    const { data, error } = await supabase
      .from("wallets")
      .select("*")
      .order("is_main", { ascending: false }) // Dompet Utama duluan
      .order("created_at", { ascending: true });

    if (error) throw error;
    return data;
  },

  // 2. Tambah Dompet Baru
  addWallet: async (name, type, balance, isMain = false) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("wallets")
      .insert([
        {
          user_id: user.id,
          name,
          type,
          balance,
          is_main: isMain,
        },
      ])
      .select();

    if (error) throw error;
    return data[0];
  },

  // 3. Update Saldo (Untuk Fitur Calibrate nanti)
  updateBalance: async (walletId, newBalance) => {
    const { data, error } = await supabase
      .from("wallets")
      .update({ balance: newBalance })
      .eq("id", walletId)
      .select();

    if (error) throw error;
    return data[0];
  },

  // 4. Hapus Dompet
  deleteWallet: async (id) => {
    const { error } = await supabase.from("wallets").delete().eq("id", id);

    if (error) throw error;
  },
};
