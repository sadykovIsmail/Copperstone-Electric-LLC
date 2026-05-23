import { createClient } from "@supabase/supabase-js";

function normalizeEnvValue(value, keyName) {
  const raw = String(value ?? "").trim().replace(/^['\"]|['\"]$/g, "");
  const prefix = `${keyName}=`;
  return raw.startsWith(prefix) ? raw.slice(prefix.length).trim() : raw;
}

const supabaseUrl = normalizeEnvValue(import.meta.env.VITE_SUPABASE_URL, "VITE_SUPABASE_URL");
const supabaseAnonKey = normalizeEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY, "VITE_SUPABASE_ANON_KEY");

const isValidSupabaseUrl = /^https?:\/\//i.test(supabaseUrl);

export const hasSupabaseConfig = Boolean(isValidSupabaseUrl && supabaseAnonKey);

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
