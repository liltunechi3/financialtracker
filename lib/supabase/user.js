import { cache } from "react";
import { createClient } from "./server";

// Satu pengecekan login per permintaan: layout dan halaman memakai hasil yang sama,
// jadi tidak ada panggilan ke Supabase yang berulang.
export const getUser = cache(async () => {
  const { data: { user } } = await createClient().auth.getUser();
  return user;
});
