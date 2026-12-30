"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Check,
  Lightbulb,
  PenLine,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/controls";
import { Badge } from "@/components/ui/card";
import { PageHeader, SpeakButton, CefrBadge } from "@/components/shared";
import { useAllWords, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/types";

type Tab = "explain" | "sentence" | "correct";

export function AiClient() {
  const words = useAllWords();
  const { profile, state, incrementAiUsage, toggleMyDeck } = useStore();
  const [tab, setTab] = useState<Tab>("explain");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(
    words.find((w) => w.type === "phrasal")?.id ?? "",
  );
  const [result, setResult] = useState("");
  const [corrected, setCorrected] = useState("");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentence, setSentence] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const selected: WordEntry | undefined =
    words.find((w) => w.id === selectedId) ?? words[0];
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return words.filter((w) => w.type === "phrasal").slice(0, 6);
    return words
      .filter(
        (w) =>
          w.headword.toLowerCase().includes(q) ||
          w.definition.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, words]);

  if (!profile) return null;

  async function ask(mode: "explain" | "sentence" | "correct") {
    setLoading(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-lexgrove-user": profile!.email,
        },
        body: JSON.stringify({
          mode,
          word: selected?.headword,
          headword: selected?.headword,
          definition: selected?.definition,
          pos: selected?.pos,
          examples: selected?.examples,
          level: profile!.level,
          type: selected?.type,
          separable: selected?.separable,
          transitive: selected?.transitive,
          sentence: mode === "correct" ? sentence : undefined,
          targetPhrase: selected?.headword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(
          data.error ??
            "The AI Coach is unavailable right now. Please try again in a moment.",
        );
      setResult(data.text ?? "");
      setCorrected(data.corrected ?? "");
      setSource(data.source ?? "");
      incrementAiUsage();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not reach the AI Coach.",
      );
    } finally {
      setLoading(false);
    }
  }

  const tabs: { id: Tab; label: string; icon: typeof Bot }[] = [
    { id: "explain", label: "Explain this word", icon: Lightbulb },
    { id: "sentence", label: "Sentence for my level", icon: Sparkles },
    { id: "correct", label: "Check my sentence", icon: PenLine },
  ];

  return (
    <div>
      <PageHeader
        title="AI Coach"
        subtitle={`Friendly, level-aware help for ${profile.level} English. Explanations, new examples and correction on sentences you write yourself.`}
      >
        <Badge>Used today: {state.aiUsage}</Badge>
      </PageHeader>
      <p
        role="status"
        className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
      >
        {source && result ? (
          <>
            Coach source:{" "}
            <strong>
              {source === "ai"
                ? "live AI model"
                : "built-in practice mode (no AI key configured — set AI_API_KEY to upgrade)"}
            </strong>
            .{" "}
          </>
        ) : null}
        The coach never sees your password or progress history — only the word
        or sentence you submit here. Calls are rate-limited per learner.
      </p>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="tablist"
        aria-label="AI Coach modes"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setResult("");
              setCorrected("");
            }}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition",
              tab === t.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted hover:bg-muted/70",
            )}
          >
            <t.icon className="size-4" aria-hidden />
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <section
          aria-labelledby="wordpick-heading"
          className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-2"
        >
          <h2
            id="wordpick-heading"
            className="font-display text-lg font-semibold"
          >
            1. Choose a word or phrase
          </h2>
          <div className="mt-3">
            <Label htmlFor="ai-search">Search the library</Label>
            <Input
              id="ai-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. put off, abandon, break the ice…"
            />
          </div>
          <ul className="mt-3 space-y-2">
            {hits.map((w) => (
              <li key={w.id}>
                <button
                  type="button"
                  aria-pressed={selectedId === w.id}
                  onClick={() => {
                    setSelectedId(w.id);
                    setResult("");
                    setCorrected("");
                  }}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition hover:border-primary",
                    selectedId === w.id
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border bg-background",
                  )}
                >
                  <span>
                    <strong>{w.headword}</strong>{" "}
                    <span className="text-muted-foreground">
                      — {w.definition}
                    </span>
                  </span>
                  <CefrBadge level={w.cefr} />
                </button>
              </li>
            ))}
            {hits.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                No matches — try a shorter search.
              </li>
            ) : null}
          </ul>
          {selected ? (
            <div className="mt-4 rounded-xl bg-muted/70 p-3.5 text-sm">
              <p className="flex items-center gap-2">
                <strong className="font-display text-base">
                  {selected.headword}
                </strong>
                <SpeakButton text={selected.headword} />
              </p>
              <p className="mt-1">{selected.definition}</p>
              <p className="mt-1 italic text-muted-foreground">
                “{selected.examples[0]}”
              </p>
              <Link
                className="mt-2 inline-block font-semibold text-primary hover:underline"
                href={`/library/${selected.id}`}
              >
                Open full word page →
              </Link>
            </div>
          ) : null}
        </section>

        <section
          aria-labelledby="ai-action-heading"
          className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] lg:col-span-3"
        >
          {tab !== "correct" ? (
            <>
              <h2
                id="ai-action-heading"
                className="font-display text-lg font-semibold"
              >
                2. Ask the coach
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {tab === "explain"
                  ? `A short, ${profile.level}-appropriate explanation of “${selected?.headword}”, with a memory tip.`
                  : `A brand-new sentence using “${selected?.headword}” that fits your ${profile.level} level.`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  size="lg"
                  disabled={loading || !selected}
                  onClick={() => ask(tab)}
                >
                  <Bot aria-hidden />
                  {loading
                    ? "Thinking…"
                    : tab === "explain"
                      ? "Explain this word"
                      : "Write a sentence for me"}
                </Button>
                {result ? (
                  <Button
                    variant="outline"
                    disabled={loading}
                    onClick={() => ask(tab)}
                  >
                    <RefreshCw aria-hidden /> Another
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <h2
                id="ai-action-heading"
                className="font-display text-lg font-semibold"
              >
                2. Write a sentence with “{selected?.headword}”
              </h2>
              <div className="mt-3">
                <Label htmlFor="ai-sentence">Your sentence</Label>
                <Textarea
                  id="ai-sentence"
                  value={sentence}
                  onChange={(e) => setSentence(e.target.value)}
                  rows={3}
                  placeholder={`Try: I will ${selected?.headword} …`}
                />
              </div>
              <Button
                className="mt-3"
                size="lg"
                disabled={loading || !sentence.trim()}
                onClick={() => ask("correct")}
              >
                <Check aria-hidden />
                {loading ? "Checking…" : "Check my sentence"}
              </Button>
              {!sentence.trim() ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Write any sentence using the phrase — mistakes are welcome,
                  that is where feedback helps most.
                </p>
              ) : null}
            </>
          )}

          {result ? (
            <div
              className="mt-5 rounded-2xl border border-accent/40 bg-accent/10 p-5"
              role="status"
              aria-live="polite"
            >
              <p className="flex items-center gap-2 text-sm font-semibold text-accent">
                <Bot className="size-4" aria-hidden /> AI Coach
                {source === "fallback" ? " (practice mode)" : ""}
              </p>
              {tab === "correct" && corrected ? (
                <>
                  <div className="mt-2 flex items-start gap-2">
                    <p className="flex-1 font-display text-xl leading-snug">
                      “{corrected}”
                    </p>
                    <SpeakButton text={corrected} />
                  </div>
                  <p className="mt-2 leading-relaxed">
                    {result.replace(corrected, "").trim()}
                  </p>
                </>
              ) : (
                <>
                  <div className="mt-2 flex items-start gap-2">
                    <p className="flex-1 leading-relaxed">{result}</p>
                    <SpeakButton
                      text={result}
                      label="Listen to coach response"
                    />
                  </div>
                </>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (selected && !state.myDeck.includes(selected.id))
                      toggleMyDeck(selected.id);
                    setSavedMsg(`“${selected?.headword}” added to My Deck.`);
                  }}
                >
                  <Check aria-hidden /> Add word to My Deck
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => ask(tab === "correct" ? "correct" : tab)}
                  disabled={loading}
                >
                  <RefreshCw aria-hidden /> Ask again
                </Button>
              </div>
              {savedMsg ? (
                <p role="status" className="mt-2 text-sm text-success">
                  {savedMsg}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-5 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
              Your answer will appear here. Tip: the “Check my sentence” tab is
              where the fastest learning happens — write, submit, fix, repeat.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
