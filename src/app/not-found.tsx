"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/controls";
import { ALL_WORDS } from "@/lib/data/content";
import { Highlighted } from "@/components/shared";

export default function NotFound() {
  const [q, setQ] = useState("");
  const router = useRouter();
  const hits =
    q.trim().length >= 2
      ? ALL_WORDS.filter(
          (w) =>
            w.headword.toLowerCase().includes(q.toLowerCase()) ||
            w.definition.toLowerCase().includes(q.toLowerCase()),
        ).slice(0, 6)
      : [];
  function submit(e: React.FormEvent) {
    e.preventDefault();
    router.push(
      q.trim() ? `/library?q=${encodeURIComponent(q.trim())}` : "/library",
    );
  }
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 text-center">
      <p className="font-display text-7xl font-bold text-primary" aria-hidden>
        404
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold">
        That page wandered off.
      </h1>
      <p className="mt-2 text-muted-foreground">
        The page you wanted does not exist — but the word you need probably
        does. Search the library:
      </p>
      <form
        onSubmit={submit}
        className="mx-auto mt-6 flex max-w-md gap-2"
        role="search"
      >
        <label htmlFor="nf-search" className="sr-only">
          Search words
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="nf-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search words, e.g. put off…"
            className="pl-9"
            autoComplete="off"
          />
        </div>
        <Button type="submit">Search</Button>
      </form>
      {hits.length > 0 ? (
        <ul className="mx-auto mt-4 max-w-md space-y-2 text-left">
          {hits.map((w) => (
            <li key={w.id}>
              <Link
                href={`/library/${w.id}`}
                className="block rounded-xl border border-border bg-card px-4 py-3 hover:border-primary"
              >
                <strong>
                  <Highlighted text={w.headword} query={q} />
                </strong>{" "}
                <span className="text-sm text-muted-foreground">
                  — <Highlighted text={w.definition} query={q} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back home
        </Link>
        <Link href="/dashboard" prefetch={false} className={buttonVariants()}>
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
