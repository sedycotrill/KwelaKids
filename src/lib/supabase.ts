import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase frontend environment variables");
}

/**
 * Browser authentication settings:
 * - persistSession stores the session in browser local storage so it survives
 *   page reloads and normal browser restarts.
 * - autoRefreshToken refreshes access tokens while the app is active.
 * - detectSessionInUrl processes OAuth and supported auth callback URLs.
 *
 * These are Supabase's browser-oriented defaults, stated explicitly so the
 * persistence behavior is clear and is not accidentally disabled later.
 */
export const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
    },
});
