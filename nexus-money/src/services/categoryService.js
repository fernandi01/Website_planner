// src/services/categoryService.js
import { supabase } from "../supabaseClient";

export const categoryService = {
  // 1. Ambil Semua Kategori
  getCategories: async () => {
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .order("type", { ascending: false }) // Income dulu, baru Expense
      .order("created_at", { ascending: true });

    if (error) throw error;
    return data;
  },

  // 2. Tambah Kategori Baru
  addCategory: async (name, type, icon, color) => {
    const user = (await supabase.auth.getUser()).data.user;
    const { data, error } = await supabase
      .from("categories")
      .insert([{ user_id: user.id, name, type, icon, color }])
      .select();

    if (error) throw error;
    return data[0];
  },

  // 3. Hapus Kategori
  deleteCategory: async (id) => {
    const { error } = await supabase.from("categories").delete().eq("id", id);

    if (error) throw error;
  },
};
