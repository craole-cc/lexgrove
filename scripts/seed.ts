/**
 * Lexgrove seed script — `pnpm db:seed`
 *
 * Without Supabase credentials it validates the bundled content and reports
 * counts (demo mode). With NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 * (or a plain SUPABASE_URL) it idempotently upserts all words, examples,
 * translations and decks into Postgres.
 */
import { createClient } from "@supabase/supabase-js";
import { ALL_WORDS, CONTENT_COUNTS, DECKS } from "../src/lib/data/content";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function assertCounts() {
  const problems: string[] = [];
  if (CONTENT_COUNTS.phrasal < 200)
    problems.push(`phrasal verbs: ${CONTENT_COUNTS.phrasal} < 200`);
  if (CONTENT_COUNTS.vocab < 300)
    problems.push(`vocabulary words: ${CONTENT_COUNTS.vocab} < 300`);
  if (CONTENT_COUNTS.idioms < 50)
    problems.push(`idioms: ${CONTENT_COUNTS.idioms} < 50`);
  for (const w of ALL_WORDS) {
    if (!w.headword || !w.definition || !w.examples.length)
      problems.push(`incomplete entry: ${w.id}`);
  }
  if (problems.length)
    throw new Error(
      `Content validation failed:\n- ${problems.slice(0, 20).join("\n- ")}`,
    );
}

async function main() {
  assertCounts();
  console.log(
    `Content OK: ${CONTENT_COUNTS.phrasal} phrasal verbs, ${CONTENT_COUNTS.vocab} vocabulary words, ${CONTENT_COUNTS.idioms} idioms (${CONTENT_COUNTS.total} total), ${DECKS.length} decks.`,
  );

  if (!url || !serviceKey) {
    console.log(
      [
        "",
        "No Supabase credentials found — running in DEMO MODE.",
        "The app serves this exact content from the bundle and stores learner",
        "progress in the browser, so it works with zero configuration.",
        "",
        "To seed a real Supabase project:",
        "  1. Create a project at https://supabase.com",
        "  2. Run supabase/migrations/20261229000000_init.sql (SQL editor or `supabase db push`)",
        "  3. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local",
        "  4. Re-run: pnpm db:seed",
      ].join("\n"),
    );
    return;
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
  const wordIdBySlug = new Map<string, string>();

  // Words (batched upserts on slug = idempotent)
  for (let i = 0; i < ALL_WORDS.length; i += 100) {
    const batch = ALL_WORDS.slice(i, i + 100).map((w) => ({
      slug: w.id,
      headword: w.headword,
      type: w.type,
      ipa: w.ipa ?? null,
      pos: w.pos,
      definition: w.definition,
      cefr_level: w.cefr,
      topic: w.topic,
      is_phrasal: w.isPhrasal,
      separable: w.separable ?? null,
      transitive: w.transitive ?? null,
      register: w.register === "neutral" ? "neutral" : (w.register ?? null),
      usage_note: w.usageNote,
      origin: w.origin ?? null,
      published: w.published,
    }));
    const { data, error } = await supabase
      .from("words")
      .upsert(batch, { onConflict: "slug" })
      .select("id, slug");
    if (error) throw new Error(`words upsert failed: ${error.message}`);
    for (const row of data ?? []) wordIdBySlug.set(row.slug, row.id);
    console.log(
      `words: ${Math.min(i + 100, ALL_WORDS.length)}/${ALL_WORDS.length}`,
    );
  }

  // Examples + translations (replace per word for idempotency)
  let exampleCount = 0;
  let translationCount = 0;
  for (const w of ALL_WORDS) {
    const uuid = wordIdBySlug.get(w.id);
    if (!uuid) continue;
    await supabase.from("word_examples").delete().eq("word_id", uuid);
    const { error: exErr } = await supabase
      .from("word_examples")
      .insert(
        w.examples.map((sentence, idx) => ({
          word_id: uuid,
          sentence,
          is_primary: idx === 0,
          sort_order: idx,
        })),
      );
    if (exErr) throw new Error(`examples failed for ${w.id}: ${exErr.message}`);
    exampleCount += w.examples.length;

    const translations = Object.entries(w.translations).filter(([, t]) => t);
    if (translations.length) {
      const { error: trErr } = await supabase.from("word_translations").upsert(
        translations.map(([language, translation]) => ({
          word_id: uuid,
          language,
          translation,
        })),
        { onConflict: "word_id,language" },
      );
      if (trErr)
        throw new Error(`translations failed for ${w.id}: ${trErr.message}`);
      translationCount += translations.length;
    }
  }
  console.log(`examples: ${exampleCount}, translations: ${translationCount}`);

  // Decks + membership
  for (const deck of DECKS) {
    const { data, error } = await supabase
      .from("decks")
      .upsert(
        {
          slug: deck.id,
          name: deck.name,
          description: deck.description,
          category: deck.category,
          cefr_level: deck.cefr && deck.cefr !== "all" ? deck.cefr : null,
          goal:
            deck.goal &&
            ["exam", "work", "travel", "general"].includes(deck.goal)
              ? deck.goal
              : null,
          published: true,
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();
    if (error || !data)
      throw new Error(`deck ${deck.id} failed: ${error?.message}`);
    await supabase.from("deck_words").delete().eq("deck_id", data.id);
    const rows = deck.wordIds
      .map((slug, idx) => ({
        deck_id: data.id,
        word_id: wordIdBySlug.get(slug),
        sort_order: idx,
      }))
      .filter((r) => r.word_id);
    if (rows.length) {
      const { error: dwErr } = await supabase.from("deck_words").insert(rows);
      if (dwErr)
        throw new Error(`deck_words ${deck.id} failed: ${dwErr.message}`);
    }
  }
  console.log(`decks: ${DECKS.length} seeded. Done.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
