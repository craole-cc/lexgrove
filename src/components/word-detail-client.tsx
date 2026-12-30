"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Bot,
  Check,
  Lightbulb,
  Play,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/controls";
import { CefrBadge, SpeakButton } from "@/components/shared";
import { LANGUAGES, RELATED } from "@/lib/data/content";
import { useAllWords, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function WordDetailClient({ id }: { id: string }) {
  const words = useAllWords();
  const word = words.find((w) => w.id === id);
  const { profile, state, toggleMyDeck, markKnown, incrementAiUsage } =
    useStore();
  const router = useRouter();
  const [lang, setLang] = useState(profile?.nativeLanguage ?? "es");
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [showExplain, setShowExplain] = useState(false);

  if (!word) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">Word not found</h1>
        <p className="mt-2 text-muted-foreground">
          This word may have been removed by an admin, or the link is incorrect.
        </p>
        <Link href="/library" className={cn(buttonVariants(), "mt-5")}>
          Back to library
        </Link>
      </main>
    );
  }

  const related = (RELATED[word.id] ?? [])
    .map((rid) => words.find((w) => w.id === rid))
    .filter(Boolean);
  const inDeck = state.myDeck.includes(word.id);
  const known = state.knownWords.includes(word.id);
  const ws = state.wordStates[word.id];
  const langMeta = LANGUAGES.find((l) => l.code === lang);

  function requireAuth() {
    if (!profile) {
      router.push(`/login?next=${encodeURIComponent(`/library/${word!.id}`)}`);
      return false;
    }
    return true;
  }

  async function askAi(mode: "extra-example" | "explain") {
    if (!requireAuth()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          word: word!.headword,
          headword: word!.headword,
          definition: word!.definition,
          pos: word!.pos,
          examples: word!.examples,
          level: profile?.level ?? word!.cefr,
          type: word!.type,
          separable: word!.separable,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(data.error ?? "AI is unavailable right now.");
      setAiText(data.text ?? "");
      incrementAiUsage();
      if (mode === "explain") setShowExplain(true);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not generate that right now.",
      );
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/library"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to library
      </Link>
      <div className="mt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-5xl font-semibold tracking-tight">
              {word.headword}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-muted-foreground">
              {word.ipa ? (
                <span className="text-lg">{word.ipa}</span>
              ) : (
                <span>/{word.headword}/</span>
              )}
              <SpeakButton text={word.headword} />
            </p>
          </div>
          <CefrBadge level={word.cefr} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>{word.pos}</Badge>
          <Badge>{word.topic}</Badge>
          {word.type === "phrasal" ? (
            <>
              <Badge>{word.separable ? "separable" : "inseparable"}</Badge>
              <Badge>{word.transitive}</Badge>
              {word.register ? <Badge>{word.register}</Badge> : null}
            </>
          ) : null}
          {known ? (
            <Badge className="bg-success/15 text-success border-success/30">
              <Check className="size-3" aria-hidden /> Known
            </Badge>
          ) : null}
          {ws ? (
            <Badge>Due {new Date(ws.dueAt).toLocaleDateString()}</Badge>
          ) : null}
        </div>
      </div>

      <section
        aria-labelledby="meaning-heading"
        className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
      >
        <h2
          id="meaning-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Meaning in simple English
        </h2>
        <p className="mt-2 font-display text-2xl leading-snug">
          {word.definition}
        </p>
        <div className="mt-4">
          <Label htmlFor="wd-lang">
            Translation — {langMeta?.label ?? lang}
          </Label>
          <Select
            id="wd-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="mt-1.5 max-w-xs"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </Select>
          {word.translations[lang] ? (
            <p className="mt-2 text-lg">
              <strong>{word.translations[lang]}</strong>{" "}
              <span className="text-sm text-muted-foreground">
                ({langMeta?.label})
              </span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              We don’t have a {langMeta?.label.toLowerCase() ?? lang}{" "}
              translation for this phrase yet — translations are added word by
              word, starting with the most common. The Spanish, French, German
              and Portuguese translations are available above in the selector.
            </p>
          )}
        </div>
      </section>

      <section
        aria-labelledby="examples-heading"
        className="mt-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
      >
        <h2
          id="examples-heading"
          className="font-display text-xl font-semibold"
        >
          Examples
        </h2>
        <ol className="mt-3 space-y-3">
          {word.examples.map((ex, i) => (
            <li
              key={ex}
              className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3"
            >
              <span aria-hidden className="font-display font-bold text-primary">
                {i + 1}
              </span>
              <p className="flex-1 italic">“{ex}”</p>
              <SpeakButton text={ex} label={`Listen: ${ex}`} />
            </li>
          ))}
        </ol>
        {aiText && !showExplain ? (
          <div
            className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-4"
            role="status"
          >
            <p className="flex items-center gap-2 text-sm font-semibold text-accent">
              <Bot className="size-4" aria-hidden /> Extra example for your
              level
            </p>
            <div className="mt-2 flex items-start gap-3">
              <p className="flex-1">“{aiText}”</p>
              <SpeakButton text={aiText} />
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="mt-2"
              disabled={aiLoading}
              onClick={() => askAi("extra-example")}
            >
              <RefreshCw aria-hidden /> Another one
            </Button>
          </div>
        ) : null}
      </section>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <section
          aria-labelledby="coll-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2 id="coll-heading" className="font-display text-lg font-semibold">
            Common patterns
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {word.collocations.map((c) => (
              <li key={c} className="flex gap-2">
                <span aria-hidden className="text-primary">
                  •
                </span>
                {c}
              </li>
            ))}
          </ul>
        </section>
        <section
          aria-labelledby="usage-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="usage-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold"
          >
            <Lightbulb className="size-5 text-warning" aria-hidden /> Usage note
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {word.usageNote}
          </p>
          {word.origin ? (
            <p className="mt-3 text-sm leading-relaxed">
              <strong>Origin:</strong>{" "}
              <span className="text-muted-foreground">{word.origin}</span>
            </p>
          ) : null}
        </section>
      </div>

      {related.length > 0 ? (
        <section
          aria-labelledby="related-heading"
          className="mt-5 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="related-heading"
            className="font-display text-lg font-semibold"
          >
            Related phrasal verbs
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {related.map((r) =>
              r ? (
                <Link
                  key={r.id}
                  href={`/library/${r.id}`}
                  className="min-h-11 rounded-full border border-border bg-muted px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary"
                >
                  {r.headword}{" "}
                  <span className="text-muted-foreground">
                    · {r.definition.split(";")[0]}
                  </span>
                </Link>
              ) : null,
            )}
          </div>
        </section>
      ) : null}

      {showExplain && aiText ? (
        <div
          className="mt-5 rounded-2xl border border-accent/40 bg-accent/10 p-6"
          role="status"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Bot className="size-5 text-accent" aria-hidden /> Explain this word
            (for {profile?.level ?? word.cefr})
          </h2>
          <p className="mt-2 leading-relaxed">{aiText}</p>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          onClick={() => {
            if (!requireAuth()) return;
            toggleMyDeck(word.id);
            toast.success(inDeck ? "Removed from My Deck" : "Added to My Deck");
          }}
          variant={inDeck ? "accent" : "default"}
        >
          {inDeck ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
          {inDeck ? "In My Deck" : "Add to My Deck"}
        </Button>
        <Button
          variant="secondary"
          disabled={known}
          onClick={() => {
            if (!requireAuth()) return;
            markKnown(word.id);
            toast.success(
              "Marked as known — it will come back in about a month to check.",
            );
          }}
        >
          <Check aria-hidden />
          {known ? "Known" : "Mark as known"}
        </Button>
        <Button
          variant="outline"
          disabled={aiLoading}
          onClick={() => askAi("explain")}
        >
          <Bot aria-hidden /> Explain this word
        </Button>
        <Button
          variant="outline"
          disabled={aiLoading}
          onClick={() => askAi("extra-example")}
        >
          <Bot aria-hidden />{" "}
          {aiLoading ? "Thinking…" : "AI example for my level"}
        </Button>
        <Link
          href={`/study?words=${word.id}`}
          className={cn(buttonVariants({ variant: "secondary" }))}
        >
          <Play aria-hidden /> Study this word
        </Link>
      </div>
    </main>
  );
}
