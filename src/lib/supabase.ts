import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
	return Boolean(
		process.env.NEXT_PUBLIC_SUPABASE_URL &&
			process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
	);
}

/** Browser client — only created when public env vars are present. The app runs in local demo mode otherwise. */
export function getSupabaseBrowser(): SupabaseClient | null {
	if (!isSupabaseConfigured()) return null;
	if (!browserClient) {
		const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
		const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
		// biome-ignore lint/style/noNonNullAssertion: isSupabaseConfigured() guarantees both are present
		browserClient = createClient(url!, key!);
	}
	return browserClient;
}

export function getSupabaseServer(): SupabaseClient | null {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
	const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
	if (!url || !key) return null;
	return createClient(url, key, { auth: { persistSession: false } });
}
