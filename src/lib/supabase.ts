import { sessionStorage } from "./sessionStorage";
import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const configuredUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || "";
const supabaseUrl = /^https?:\/\//.test(configuredUrl) ? configuredUrl : "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

// Check if Supabase is configured
export const isSupabaseConfigured = !!(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseAnonKey !== "your-anon-key-here"
);
if (!isSupabaseConfigured) {
  console.warn(
    "⚠️  Supabase not configured!\n" +
      "Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env file.\n" +
      "See SUPABASE_SETUP.txt for instructions.",
  );
}

export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-key",
  {
    auth: {
      storage: Platform.OS === "web" ? AsyncStorage : sessionStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === "web",
      flowType: "pkce",
    },
  },
);
