import { type NextRequest, NextResponse } from "next/server";
import {
	type LiveDictionaryResponse,
	type LiveEntry,
	normalizeLiveEntry,
	normalizeQuery,
} from "@/next/lib/dictionary";

/**
 * Live fallback for words outside Lexgrove's own corpus: proxies that_word's
 * `/search/data` JSON server-side (avoids CORS, keeps the browser off
 * that_word's rate limiter) and normalises it into the shared shape.
 * Responses are cacheable for a day — that_word definitions change rarely.
 */
const SOURCE =
	"that_word (tword.craole.cc) — definitions from Wiktionary (CC BY-SA 3.0) and Open English WordNet (CC BY 4.0)";

export async function GET(req: NextRequest) {
	const q = normalizeQuery(req.nextUrl.searchParams.get("q") ?? "");
	if (!q || q.length > 64 || !/^[a-z0-9][a-z0-9\s'-]*$/i.test(q)) {
		return NextResponse.json(
			{ error: "Enter a word to look up." },
			{ status: 400 },
		);
	}

	const base = (
		process.env.TWORD_BASE_URL ?? "https://tword.craole.cc"
	).replace(/\/$/, "");
	try {
		const upstream = await fetch(
			`${base}/search/data?query=${encodeURIComponent(q)}`,
			{
				headers: {
					"User-Agent": "Lexgrove-Dictionary/1.0",
					Accept: "application/json",
				},
				signal: AbortSignal.timeout(8000),
				next: { revalidate: 86_400 },
			},
		);
		if (upstream.status === 429) {
			return NextResponse.json(
				{
					error:
						"that_word is rate-limiting lookups right now — try again in a minute.",
				},
				{ status: 429 },
			);
		}
		if (!upstream.ok) {
			return NextResponse.json(
				{ error: `that_word lookup failed (${upstream.status}).` },
				{ status: 502 },
			);
		}
		const data = (await upstream.json().catch(() => null)) as {
			entries?: unknown[];
		} | null;
		const entries = (data?.entries ?? [])
			.map(normalizeLiveEntry)
			.filter((e): e is LiveEntry => e !== null);
		const body: LiveDictionaryResponse = { query: q, entries, source: SOURCE };
		return NextResponse.json(body, {
			headers: {
				"Cache-Control":
					"public, s-maxage=86400, stale-while-revalidate=604800",
			},
		});
	} catch {
		return NextResponse.json(
			{ error: "Could not reach that_word right now." },
			{ status: 502 },
		);
	}
}
