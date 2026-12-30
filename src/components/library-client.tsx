"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  LayoutGrid,
  List,
  Play,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/controls";
import { Badge } from "@/components/ui/card";
import {
  CefrBadge,
  Highlighted,
  PageHeader,
  SpeakButton,
  EmptyState,
} from "@/components/shared";
import { DECKS, LANGUAGES } from "@/lib/data/content";
import { useAllWords, useStore } from "@/lib/store";
import type { WordEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "All",
  "Phrasal verbs",
  "Business English",
  "Travel",
  "Academic words",
  "Idioms",
  "Everyday collocations",
] as const;

function deckIcon() {
  return <BookOpen className="size-5" aria-hidden />;
}

export function LibraryClient({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const words = useAllWords();
  const { profile, state, toggleMyDeck, markKnown } = useStore();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<string>("All");
  const [deckId, setDeckId] = useState<string>("");
  const [cefr, setCefr] = useState<string>("all");
  const [pos, setPos] = useState<string>("all");
  const [topic, setTopic] = useState<string>("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [showFilters, setShowFilters] = useState(false);

  const topics = useMemo(
    () => [...new Set(words.map((w) => w.topic))].sort(),
    [words],
  );
  const poses = useMemo(
    () => [...new Set(words.map((w) => w.pos))].sort(),
    [words],
  );
  const nativeLang = profile?.nativeLanguage ?? "es";
  const langLabel =
    LANGUAGES.find((l) => l.code === nativeLang)?.label ?? "your language";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const deck = DECKS.find((d) => d.id === deckId);
    return words.filter((w) => {
      if (
        deck &&
        !deck.wordIds.includes(w.id) &&
        !state.customDecks.some(
          (d) => d.id === deckId && d.wordIds.includes(w.id),
        )
      )
        return false;
      if (category === "Phrasal verbs" && w.type !== "phrasal") return false;
      if (category === "Idioms" && w.type !== "idiom") return false;
      if (
        category === "Business English" &&
        ![
          "business",
          "work",
          "jobs",
          "money",
          "meetings",
          "professional",
        ].includes(w.topic)
      )
        return false;
      if (
        category === "Travel" &&
        !["travel", "transport", "places"].includes(w.topic)
      )
        return false;
      if (
        category === "Academic words" &&
        !(
          w.cefr === "C1" ||
          ["academic", "linking", "thinking"].includes(w.topic)
        )
      )
        return false;
      if (
        category === "Everyday collocations" &&
        ![
          "daily life",
          "home",
          "daily routine",
          "food & drink",
          "family",
        ].includes(w.topic) &&
        w.cefr !== "A1"
      )
        return false;
      if (cefr !== "all" && w.cefr !== cefr) return false;
      if (pos !== "all" && w.pos !== pos) return false;
      if (topic !== "all" && w.topic !== topic) return false;
      if (
        q &&
        !`${w.headword} ${w.definition} ${w.examples.join(" ")} ${w.topic}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      return true;
    });
  }, [words, query, category, deckId, cefr, pos, topic, state.customDecks]);

  const activeDeck = [...DECKS, ...state.customDecks].find(
    (d) => d.id === deckId,
  );

  function requireAuth(next: string) {
    if (!profile) {
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return false;
    }
    return true;
  }

  const WordCard = ({ w }: { w: WordEntry }) => {
    const inDeck = state.myDeck.includes(w.id);
    const known = state.knownWords.includes(w.id);
    return (
      <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-primary/50">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link
              href={`/library/${w.id}`}
              className="font-display text-xl font-semibold hover:text-primary"
            >
              <Highlighted text={w.headword} query={query} />
            </Link>
            {w.ipa ? (
              <p className="text-sm text-muted-foreground">{w.ipa}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{w.pos}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <CefrBadge level={w.cefr} />
            <SpeakButton text={w.headword} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge>{w.pos}</Badge>
          <Badge>{w.topic}</Badge>
          {w.type === "phrasal" ? (
            <Badge className="bg-primary/10 text-primary border-primary/30">
              {w.separable ? "separable" : "inseparable"}
            </Badge>
          ) : null}
        </div>
        <p className="mt-3 flex-1 text-sm leading-relaxed">
          <Highlighted text={w.definition} query={query} />
        </p>
        {w.translations[nativeLang] ? (
          <p className="mt-2 text-sm">
            <span className="text-muted-foreground">{langLabel}: </span>
            <strong>{w.translations[nativeLang]}</strong>
          </p>
        ) : null}
        <p className="mt-2 line-clamp-2 text-sm italic text-muted-foreground">
          “{w.examples[0]}”
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={inDeck ? "accent" : "secondary"}
            onClick={() => {
              if (!requireAuth(`/library/${w.id}`)) return;
              toggleMyDeck(w.id);
              toast.success(
                inDeck ? "Removed from My Deck" : "Added to My Deck",
              );
            }}
            aria-pressed={inDeck}
          >
            {inDeck ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
            {inDeck ? "In My Deck" : "Add"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={known}
            onClick={() => {
              if (!requireAuth(`/library/${w.id}`)) return;
              markKnown(w.id);
              toast.success(`“${w.headword}” marked as known.`);
            }}
          >
            <Check aria-hidden />
            {known ? "Known" : "I know this"}
          </Button>
          <Link
            href={`/library/${w.id}`}
            className={cn(
              buttonVariants({ variant: "link", size: "sm" }),
              "ml-auto",
            )}
          >
            Details →
          </Link>
        </div>
      </article>
    );
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Vocabulary library"
        subtitle="Phrasal verbs, core words and idioms from A1 to C1 — with audio, examples and translations. Search instantly, filter by level, then add words to your personal deck."
      >
        {profile ? (
          <Link
            href={`/study${state.myDeck.length ? "?source=mydeck" : ""}`}
            className={buttonVariants()}
          >
            <Play aria-hidden /> Study My Deck ({state.myDeck.length})
          </Link>
        ) : (
          <Link href="/login?next=%2Fdashboard" className={buttonVariants()}>
            Sign in to save words
          </Link>
        )}
      </PageHeader>

      {/* Decks */}
      <section aria-labelledby="decks-heading">
        <h2 id="decks-heading" className="font-display text-xl font-semibold">
          Decks
        </h2>
        <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-2">
          {[
            ...DECKS,
            ...state.customDecks.filter(
              (d) => !DECKS.some((b) => b.id === d.id),
            ),
          ].map((d) => {
            const active = deckId === d.id;
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                onClick={() => setDeckId(active ? "" : d.id)}
                className={cn(
                  "min-w-56 shrink-0 rounded-2xl border p-4 text-left transition hover:border-primary min-h-11",
                  active
                    ? "border-primary bg-primary/10 ring-1 ring-primary"
                    : "border-border bg-card",
                )}
              >
                <span className="flex items-center justify-between">
                  {deckIcon()}
                  <Badge>{d.wordIds.length} words</Badge>
                </span>
                <span className="mt-2 block font-semibold">{d.name}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {d.category}
                  {d.cefr && d.cefr !== "all" ? ` · ${d.cefr}` : ""}
                </span>
              </button>
            );
          })}
        </div>
        {activeDeck ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-muted px-4 py-3 text-sm">
            <p className="flex-1">
              <strong>{activeDeck.name}:</strong> {activeDeck.description}
            </p>
            <Link
              href={`/study?deck=${activeDeck.id}`}
              className={buttonVariants({ size: "sm" })}
            >
              <Play aria-hidden /> Study this deck
            </Link>
            <Button size="sm" variant="ghost" onClick={() => setDeckId("")}>
              Show all words
            </Button>
          </div>
        ) : null}
      </section>

      {/* Search + filters */}
      <div className="mt-6 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search words or meanings… e.g. postpone, put off"
              className="pl-9"
              type="search"
              aria-label="Search words"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal aria-hidden /> Filters
            </Button>
            <div
              className="flex rounded-xl border border-border p-1"
              role="group"
              aria-label="View mode"
            >
              <Button
                size="icon"
                variant={view === "grid" ? "default" : "ghost"}
                className="size-9"
                onClick={() => setView("grid")}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
              >
                <LayoutGrid />
              </Button>
              <Button
                size="icon"
                variant={view === "list" ? "default" : "ghost"}
                className="size-9"
                onClick={() => setView("list")}
                aria-label="List view"
                aria-pressed={view === "list"}
              >
                <List />
              </Button>
            </div>
          </div>
        </div>
        <div
          className="no-scrollbar mt-3 flex gap-2 overflow-x-auto"
          aria-label="Categories"
        >
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c);
                setDeckId("");
              }}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition",
                category === c
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-muted/70",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        {showFilters ? (
          <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="f-cefr">CEFR level</Label>
              <Select
                id="f-cefr"
                value={cefr}
                onChange={(e) => setCefr(e.target.value)}
              >
                <option value="all">All levels</option>
                {["A1", "A2", "B1", "B2", "C1"].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="f-pos">Part of speech</Label>
              <Select
                id="f-pos"
                value={pos}
                onChange={(e) => setPos(e.target.value)}
              >
                <option value="all">All parts of speech</option>
                {poses.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="f-topic">Topic</Label>
              <Select
                id="f-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              >
                <option value="all">All topics</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        ) : null}
      </div>

      <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "word" : "words"} found
        {query ? (
          <>
            {" "}
            for “<strong>{query}</strong>”
          </>
        ) : null}
        {activeDeck ? (
          <>
            {" "}
            in <strong>{activeDeck.name}</strong>
          </>
        ) : null}
      </p>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No words match those filters"
            description="Try a shorter search, or clear the filters to see the full library again. Your perfect word is in here somewhere."
            actionLabel="Clear all filters"
            actionHref="/library"
          />
        </div>
      ) : view === "grid" ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((w) => (
            <WordCard key={w.id} w={w} />
          ))}
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
          {filtered.map((w) => (
            <li
              key={w.id}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <Link
                  href={`/library/${w.id}`}
                  className="font-semibold hover:text-primary"
                >
                  <Highlighted text={w.headword} query={query} />
                </Link>
                <p className="truncate text-sm text-muted-foreground">
                  <Highlighted text={w.definition} query={query} />
                  {w.translations[nativeLang]
                    ? ` · ${langLabel}: ${w.translations[nativeLang]}`
                    : ""}
                </p>
              </div>
              <CefrBadge level={w.cefr} />
              <Badge>{w.pos}</Badge>
              <SpeakButton text={w.headword} />
              <Link
                href={`/library/${w.id}`}
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Details
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Translations shown in {langLabel}. Change your language in{" "}
        <Link className="underline" href="/settings" prefetch={false}>
          Settings
        </Link>{" "}
        — we cover Spanish, Portuguese, French, German, Arabic, Chinese,
        Japanese and Russian for core vocabulary.
      </p>
    </main>
  );
}
