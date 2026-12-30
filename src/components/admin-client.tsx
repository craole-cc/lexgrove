"use client";
import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Input,
  Label,
  Select,
  Textarea,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/controls";
import { Badge } from "@/components/ui/card";
import { PageHeader, CefrBadge } from "@/components/shared";
import { useStore } from "@/lib/store";
import { ALL_WORDS } from "@/lib/data/content";
import { adminWordSchema, validateCsvRow } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import type { Cefr, WordEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CsvRow {
  fields: Record<string, string>;
  errors: string[];
  line: number;
}

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const clean = rows.filter((r) => r.some((c) => c.trim()));
  if (!clean.length) return [];
  const headers = clean[0].map((h) => h.trim().toLowerCase());
  return clean
    .slice(1)
    .map((r) =>
      Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])),
    );
}

const emptyForm = {
  headword: "",
  type: "phrasal" as WordEntry["type"],
  ipa: "",
  pos: "phrasal verb",
  definition: "",
  cefr: "B1" as Cefr,
  topic: "general",
  example: "",
  published: true,
};

export function AdminClient() {
  const {
    profile,
    state,
    signInDemo,
    addCustomWord,
    updateCustomWord,
    deleteWord,
    addCustomDeck,
  } = useStore();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ ...emptyForm });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<WordEntry | null>(null);
  const [csvText, setCsvText] = useState("");
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [deckName, setDeckName] = useState("");
  const [deckDesc, setDeckDesc] = useState("");
  const [deckCategory, setDeckCategory] = useState("Phrasal verbs");
  const [deckSearch, setDeckSearch] = useState("");
  const [deckWordIds, setDeckWordIds] = useState<string[]>([]);

  const adminWords = useMemo(() => {
    const custom = new Map(state.customWords.map((w) => [w.id, w]));
    const base = ALL_WORDS.filter(
      (w) => !state.deletedWords.includes(w.id),
    ).map((w) => custom.get(w.id) ?? w);
    const extra = state.customWords.filter(
      (w) => !ALL_WORDS.some((b) => b.id === w.id),
    );
    return [...base, ...extra];
  }, [state.customWords, state.deletedWords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? adminWords.filter((w) =>
          `${w.headword} ${w.definition} ${w.topic}`.toLowerCase().includes(q),
        )
      : adminWords;
    return list.slice(0, 60);
  }, [adminWords, search]);

  const mostMissed = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of state.reviews)
      if (!r.correct) counts.set(r.wordId, (counts.get(r.wordId) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, n]) => ({ word: adminWords.find((w) => w.id === id), n }));
  }, [state.reviews, adminWords]);

  const reviewsToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return state.reviews.filter((r) => r.reviewedAt.slice(0, 10) === today)
      .length;
  }, [state.reviews]);

  if (!profile) return null;

  if (profile.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto size-12 text-warning" aria-hidden />
        <h1 className="mt-3 font-display text-3xl font-semibold">
          Admins only
        </h1>
        <p className="mt-2 text-muted-foreground">
          The admin area is protected by role (Supabase{" "}
          <code>profiles.role</code> + Row Level Security in hosted mode). Your
          account ({profile.email}) is a learner account.
        </p>
        <Button
          className="mt-5"
          onClick={() => {
            signInDemo("Demo Admin", "admin@lexgrove.demo", "admin");
            document.cookie =
              "lg-role=admin; path=/; max-age=2592000; samesite=lax";
            toast.success("Signed in as demo admin for this device.");
          }}
        >
          Continue as demo admin
        </Button>
      </div>
    );
  }

  function saveWord(e: React.FormEvent) {
    e.preventDefault();
    const parsed = adminWordSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(
        Object.fromEntries(
          parsed.error.issues.map((i) => [
            String(i.path[0] ?? "headword"),
            i.message,
          ]),
        ),
      );
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setFieldErrors({});
    const d = parsed.data;
    const existing = editingId
      ? adminWords.find((w) => w.id === editingId)
      : undefined;
    const id =
      editingId ??
      slugify(d.headword) +
        (adminWords.some((w) => w.id === slugify(d.headword))
          ? `-${Date.now().toString().slice(-5)}`
          : "");
    const word: WordEntry = {
      id,
      headword: d.headword,
      type: d.type,
      ipa: d.ipa || undefined,
      pos: d.pos,
      definition: d.definition,
      cefr: d.cefr,
      topic: d.topic,
      isPhrasal: d.type === "phrasal",
      separable: existing?.separable,
      transitive: existing?.transitive,
      register: existing?.register,
      examples: [
        d.example,
        ...(existing?.examples?.filter((x) => x !== d.example) ?? []),
      ].slice(0, 2),
      collocations: existing?.collocations ?? [d.headword],
      usageNote:
        existing?.usageNote ??
        "Added by an admin — practise it in your own sentence today.",
      synonyms: existing?.synonyms ?? [],
      origin: existing?.origin,
      published: d.published,
      translations: existing?.translations ?? {},
    };
    if (editingId) updateCustomWord(word);
    else addCustomWord(word);
    toast.success(
      editingId
        ? `“${word.headword}” updated${word.published ? "" : " (unpublished — hidden from learners)"}.`
        : `“${word.headword}” created.`,
    );
    setEditingId(null);
    setForm({ ...emptyForm });
  }

  function editWord(w: WordEntry) {
    setEditingId(w.id);
    setForm({
      headword: w.headword,
      type: w.type,
      ipa: w.ipa ?? "",
      pos: w.pos,
      definition: w.definition,
      cefr: w.cefr,
      topic: w.topic,
      example: w.examples[0] ?? "",
      published: w.published,
    });
    document
      .getElementById("admin-word-form")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  function previewCsv(text: string) {
    setCsvText(text);
    const parsed = parseCsv(text).map((r, i) => ({
      fields: r,
      line: i + 2,
      errors: validateCsvRow(r),
    }));
    setCsvRows(parsed);
    if (!parsed.length)
      toast.error(
        "No data rows found. Include a header row: headword, definition, cefr, topic, example",
      );
  }

  function commitCsv() {
    const valid = csvRows.filter((r) => r.errors.length === 0);
    if (!valid.length) {
      toast.error(
        "No valid rows to import. Fix the highlighted rows and preview again.",
      );
      return;
    }
    let added = 0;
    for (const row of valid) {
      const r = row.fields;
      const headword = r.headword.trim();
      const id =
        slugify(headword) + `-${Date.now().toString().slice(-4)}${added}`;
      addCustomWord({
        id,
        headword,
        type: (r.type === "idiom" || r.type === "vocab"
          ? r.type
          : headword.includes(" ")
            ? "phrasal"
            : "vocab") as WordEntry["type"],
        ipa: r.ipa || undefined,
        pos: r.pos || (headword.includes(" ") ? "phrasal verb" : "noun"),
        definition: r.definition.trim(),
        cefr: ["A1", "A2", "B1", "B2", "C1"].includes(
          (r.cefr ?? "").toUpperCase(),
        )
          ? ((r.cefr ?? "").toUpperCase() as Cefr)
          : "B1",
        topic: r.topic || "general",
        isPhrasal: headword.includes(" "),
        examples: [r.example || `I learned the word ${headword} today.`],
        collocations: [headword],
        usageNote: "Imported via CSV — practise it in your own sentence today.",
        synonyms: [],
        published: true,
        translations: {},
      });
      added++;
    }
    toast.success(
      `Imported ${added} word${added === 1 ? "" : "s"}. ${csvRows.length - added} row(s) skipped due to errors.`,
    );
    setCsvRows([]);
    setCsvText("");
  }

  function saveDeck(e: React.FormEvent) {
    e.preventDefault();
    if (deckName.trim().length < 2) {
      toast.error("Give your deck a name.");
      return;
    }
    if (!deckWordIds.length) {
      toast.error("Add at least one word to the deck.");
      return;
    }
    addCustomDeck({
      id: `custom-${slugify(deckName)}-${Date.now().toString().slice(-4)}`,
      name: deckName.trim(),
      description: deckDesc.trim() || "Custom admin deck.",
      category: deckCategory,
      wordIds: deckWordIds,
      icon: "BookOpen",
    });
    toast.success(
      `Deck “${deckName.trim()}” created with ${deckWordIds.length} words.`,
    );
    setDeckName("");
    setDeckDesc("");
    setDeckWordIds([]);
  }

  const deckHits = deckSearch.trim()
    ? adminWords
        .filter((w) =>
          w.headword.toLowerCase().includes(deckSearch.toLowerCase()),
        )
        .slice(0, 6)
    : [];

  return (
    <div>
      <PageHeader
        title="Admin"
        subtitle="Content and analytics. In hosted mode every change writes to Postgres behind Row Level Security; in demo mode changes apply on this device instantly."
      />

      <section
        aria-label="Analytics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          {
            icon: BookOpen,
            v: adminWords.length,
            l: "words in library",
            s: `${state.customWords.length} added or edited here`,
          },
          {
            icon: Users,
            v: "1 (demo)",
            l: "active users",
            s: "aggregated in hosted mode",
          },
          {
            icon: Check,
            v: reviewsToday,
            l: "reviews today (this device)",
            s: `${state.reviews.length} total`,
          },
          {
            icon: ShieldAlert,
            v: mostMissed.length ? (mostMissed[0]?.word?.headword ?? "—") : "—",
            l: "most-missed phrase",
            s: mostMissed.length
              ? `${mostMissed[0].n} misses`
              : "no misses logged yet",
          },
        ].map((c) => (
          <div
            key={c.l}
            className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
          >
            <c.icon className="size-5 text-primary" aria-hidden />
            <p
              className="mt-2 truncate font-display text-2xl font-bold"
              title={String(c.v)}
            >
              {c.v}
            </p>
            <p className="text-sm font-medium">{c.l}</p>
            <p className="text-xs text-muted-foreground">{c.s}</p>
          </div>
        ))}
      </section>

      {mostMissed.length ? (
        <section
          aria-labelledby="missed-heading"
          className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="missed-heading"
            className="font-display text-lg font-semibold"
          >
            Most-missed phrases (this device)
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {mostMissed.map(({ word, n }) =>
              word ? (
                <Badge key={word.id} className="px-3 py-1.5 text-sm">
                  {word.headword} · {n}×
                </Badge>
              ) : null,
            )}
          </ul>
        </section>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section
          id="admin-word-form"
          aria-labelledby="wordform-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="wordform-heading"
            className="font-display text-xl font-semibold"
          >
            {editingId ? "Edit word" : "Create word"}
          </h2>
          <form onSubmit={saveWord} noValidate className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="aw-head">Headword *</Label>
                <Input
                  id="aw-head"
                  value={form.headword}
                  onChange={(e) =>
                    setForm({ ...form, headword: e.target.value })
                  }
                  aria-invalid={Boolean(fieldErrors.headword)}
                />
                {fieldErrors.headword ? (
                  <p className="mt-1 text-sm text-destructive">
                    {fieldErrors.headword}
                  </p>
                ) : null}
              </div>
              <div>
                <Label htmlFor="aw-type">Type</Label>
                <Select
                  id="aw-type"
                  value={form.type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      type: e.target.value as WordEntry["type"],
                      pos:
                        e.target.value === "phrasal"
                          ? "phrasal verb"
                          : form.pos,
                    })
                  }
                >
                  <option value="phrasal">Phrasal verb</option>
                  <option value="vocab">Vocabulary</option>
                  <option value="idiom">Idiom</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="aw-pos">Part of speech</Label>
                <Input
                  id="aw-pos"
                  value={form.pos}
                  onChange={(e) => setForm({ ...form, pos: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="aw-ipa">IPA (optional)</Label>
                <Input
                  id="aw-ipa"
                  value={form.ipa}
                  onChange={(e) => setForm({ ...form, ipa: e.target.value })}
                  placeholder="/ˈwɔːtər/"
                />
              </div>
              <div>
                <Label htmlFor="aw-cefr">CEFR level</Label>
                <Select
                  id="aw-cefr"
                  value={form.cefr}
                  onChange={(e) =>
                    setForm({ ...form, cefr: e.target.value as Cefr })
                  }
                >
                  {["A1", "A2", "B1", "B2", "C1"].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="aw-topic">Topic</Label>
                <Input
                  id="aw-topic"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="aw-def">Definition *</Label>
              <Textarea
                id="aw-def"
                value={form.definition}
                onChange={(e) =>
                  setForm({ ...form, definition: e.target.value })
                }
                rows={2}
                aria-invalid={Boolean(fieldErrors.definition)}
              />
              {fieldErrors.definition ? (
                <p className="mt-1 text-sm text-destructive">
                  {fieldErrors.definition}
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="aw-ex">Example sentence *</Label>
              <Textarea
                id="aw-ex"
                value={form.example}
                onChange={(e) => setForm({ ...form, example: e.target.value })}
                rows={2}
                aria-invalid={Boolean(fieldErrors.example)}
              />
              {fieldErrors.example ? (
                <p className="mt-1 text-sm text-destructive">
                  {fieldErrors.example}
                </p>
              ) : null}
            </div>
            <label className="flex min-h-11 items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) =>
                  setForm({ ...form, published: e.target.checked })
                }
                className="size-4 accent-[var(--primary)]"
              />{" "}
              Published (visible to learners)
            </label>
            <div className="flex gap-2">
              <Button type="submit">
                <Plus aria-hidden />
                {editingId ? "Save changes" : "Create word"}
              </Button>
              {editingId ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingId(null);
                    setForm({ ...emptyForm });
                  }}
                >
                  Cancel edit
                </Button>
              ) : null}
            </div>
          </form>
        </section>

        <section
          aria-labelledby="csv-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="csv-heading"
            className="flex items-center gap-2 font-display text-xl font-semibold"
          >
            <Upload className="size-5 text-primary" aria-hidden /> CSV import
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Columns:{" "}
            <code>
              headword, definition, cefr, topic, example, pos, type, ipa
            </code>{" "}
            (only headword and definition are required). You will preview and
            validate before anything is committed.
          </p>
          <div className="mt-3 space-y-2">
            <div>
              <Label htmlFor="csv-file">Upload a .csv file</Label>
              <Input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) previewCsv(await f.text());
                }}
              />
            </div>
            <div>
              <Label htmlFor="csv-text">…or paste CSV</Label>
              <Textarea
                id="csv-text"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                rows={4}
                placeholder={
                  'headword,definition,cefr,topic,example\n"look into","to investigate",B2,work,"We will look into the complaint.",phrasal verb,phrasal,'
                }
              />
            </div>
            <Button variant="secondary" onClick={() => previewCsv(csvText)}>
              Preview & validate
            </Button>
          </div>
          {csvRows.length ? (
            <div className="mt-4">
              <p className="text-sm" aria-live="polite">
                <strong>
                  {csvRows.filter((r) => !r.errors.length).length}
                </strong>{" "}
                valid ·{" "}
                <strong>{csvRows.filter((r) => r.errors.length).length}</strong>{" "}
                with errors
              </p>
              <div className="mt-2 max-h-52 overflow-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-2 py-1.5">Line</th>
                      <th className="px-2 py-1.5">Headword</th>
                      <th className="px-2 py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvRows.map((r) => (
                      <tr key={r.line} className="border-t border-border">
                        <td className="px-2 py-1.5">{r.line}</td>
                        <td className="px-2 py-1.5">
                          {r.fields.headword || "(empty)"}
                        </td>
                        <td
                          className={cn(
                            "px-2 py-1.5",
                            r.errors.length
                              ? "text-destructive"
                              : "text-success",
                          )}
                        >
                          {r.errors.length ? r.errors.join("; ") : "✓ Ready"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button className="mt-3" onClick={commitCsv}>
                Commit valid rows
              </Button>
            </div>
          ) : null}
        </section>
      </div>

      <section
        aria-labelledby="deck-heading"
        className="mt-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
      >
        <h2 id="deck-heading" className="font-display text-xl font-semibold">
          Create a deck
        </h2>
        <form onSubmit={saveDeck} className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div>
              <Label htmlFor="deck-name">Deck name</Label>
              <Input
                id="deck-name"
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                placeholder="My exam deck"
              />
            </div>
            <div>
              <Label htmlFor="deck-desc">Description</Label>
              <Input
                id="deck-desc"
                value={deckDesc}
                onChange={(e) => setDeckDesc(e.target.value)}
                placeholder="Who is it for?"
              />
            </div>
            <div>
              <Label htmlFor="deck-cat">Category</Label>
              <Select
                id="deck-cat"
                value={deckCategory}
                onChange={(e) => setDeckCategory(e.target.value)}
              >
                {[
                  "Phrasal verbs",
                  "Business English",
                  "Travel",
                  "Academic words",
                  "Idioms",
                  "Everyday collocations",
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="deck-search">
              Add words ({deckWordIds.length} selected)
            </Label>
            <Input
              id="deck-search"
              value={deckSearch}
              onChange={(e) => setDeckSearch(e.target.value)}
              placeholder="Search to add a word…"
            />
            {deckHits.length ? (
              <ul className="mt-2 space-y-1.5">
                {deckHits.map((w) => (
                  <li
                    key={w.id}
                    className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm"
                  >
                    <span>
                      <strong>{w.headword}</strong>{" "}
                      <span className="text-muted-foreground">
                        {w.definition}
                      </span>
                    </span>
                    {deckWordIds.includes(w.id) ? (
                      <Badge>Added</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        type="button"
                        onClick={() =>
                          setDeckWordIds((prev) => [...prev, w.id])
                        }
                      >
                        Add
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
            {deckWordIds.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {deckWordIds.map((id) => {
                  const w = adminWords.find((x) => x.id === id);
                  return w ? (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setDeckWordIds((prev) => prev.filter((x) => x !== id))
                      }
                      className="rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                      aria-label={`Remove ${w.headword} from deck`}
                    >
                      {w.headword} ×
                    </button>
                  ) : null;
                })}
              </div>
            ) : null}
            <Button className="mt-4" type="submit">
              <Plus aria-hidden /> Create deck
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Custom decks appear in the library immediately.
            </p>
          </div>
        </form>
      </section>

      <section
        aria-labelledby="words-heading"
        className="mt-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="words-heading" className="font-display text-xl font-semibold">
            Words ({adminWords.length})
          </h2>
          <div className="w-full max-w-xs">
            <Label htmlFor="admin-search" className="sr-only">
              Search words
            </Label>
            <Input
              id="admin-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search words…"
            />
          </div>
        </div>
        <div className="mt-3 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">
              Manage words and publication status
            </caption>
            <thead className="bg-muted/70">
              <tr>
                <th className="px-3 py-2">Word</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Level</th>
                <th className="px-3 py-2">Published</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((w) => (
                <tr key={w.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    <strong>{w.headword}</strong>
                    <span className="block max-w-xs truncate text-xs text-muted-foreground">
                      {w.definition}
                    </span>
                  </td>
                  <td className="px-3 py-2">{w.type}</td>
                  <td className="px-3 py-2">
                    <CefrBadge level={w.cefr} />
                  </td>
                  <td className="px-3 py-2">
                    {w.published ? (
                      <Badge className="bg-success/15 text-success border-success/30">
                        Live
                      </Badge>
                    ) : (
                      <Badge>Draft</Badge>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => editWord(w)}
                      >
                        <Pencil aria-hidden /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteTarget(w)}
                        aria-label={`Delete ${w.headword}`}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Showing {filtered.length} of {adminWords.length} words. Editing a
          bundled word creates an admin override; deleting hides it for learners
          on this device (and marks it deleted in hosted mode).
        </p>
      </section>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogTitle className="font-display text-xl font-semibold">
            Delete “{deleteTarget?.headword}”?
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">
            This removes the word from the library for learners. Existing review
            history stays in learners’ logs, but the word will never be
            scheduled again.
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) {
                  deleteWord(deleteTarget.id);
                  toast.success(`“${deleteTarget.headword}” deleted.`);
                }
                setDeleteTarget(null);
              }}
            >
              Delete word
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
