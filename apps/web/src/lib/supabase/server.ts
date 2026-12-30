import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getSupabaseConfig } from "./config";

export async function createSupabase() {
  const config = getSupabaseConfig();
  if (!config) return null;

  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) {
            store.set(name, value, options);
          }
        } catch {
          // Server Components are read-only. The proxy refreshes their cookies.
        }
      },
    },
  });
}

export const getSessionUser = cache(async () => {
  const supabase = await createSupabase();
  if (!supabase) return null;

  const { data: { user }, error } = await supabase.auth.getUser();
  return user && !error ? { supabase, user } : null;
});

export async function requireUser() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  return session;
}
