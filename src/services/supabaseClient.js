import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isCloudConfigured = Boolean(url && publishableKey);

export const supabase = isCloudConfigured
  ? createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "plotscale.auth",
      },
    })
  : null;

// The OAuth SDK redirects before a disabled provider can return an in-app error.
export async function checkOAuthProvider(provider, label) {
  requireSupabase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let enabled;
  try {
    const response = await fetch(new URL("/auth/v1/settings", url), {
      headers: { apikey: publishableKey },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error();
    enabled = (await response.json()).external?.[provider];
    if (typeof enabled !== "boolean") throw new Error();
  } catch {
    throw new Error(`Could not check ${label} sign-in. Check your connection and try again.`);
  } finally {
    clearTimeout(timer);
  }
  if (!enabled) {
    throw new Error(`${label} sign-in isn't enabled for PlotScale yet. Use email and password to continue.`);
  }
}

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Cloud authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  return supabase;
}
