"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  BookOpen,
  Bot,
  LayoutDashboard,
  Play,
  Settings as SettingsIcon,
  Zap,
} from "lucide-react";
import { useAllWords } from "@/lib/store";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const words = useAllWords();
  const router = useRouter();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (!open) return null;
  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };
  const hits = query.trim()
    ? words
        .filter(
          (w) =>
            w.headword.toLowerCase().includes(query.toLowerCase()) ||
            w.definition.toLowerCase().includes(query.toLowerCase()),
        )
        .slice(0, 8)
    : words.slice(0, 8);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 p-4 pt-[10vh]"
      role="presentation"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Search Lexgrove"
      >
        <Command label="Search">
          <div className="flex items-center border-b border-border px-4">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search words, decks, pages… (⌘K)"
              className="h-12 w-full bg-transparent text-sm outline-none"
              aria-label="Search words and pages"
            />
          </div>
          <div className="max-h-80 overflow-y-auto p-2">
            <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Go to
            </p>
            {[
              { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
              { label: "Study session", href: "/study", icon: Play },
              { label: "Vocabulary library", href: "/library", icon: BookOpen },
              { label: "Practice games", href: "/practice", icon: Zap },
              { label: "AI Coach", href: "/ai", icon: Bot },
              { label: "Settings", href: "/settings", icon: SettingsIcon },
            ].map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => go(item.href)}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-muted"
              >
                <item.icon
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
                {item.label}
              </button>
            ))}
            <p className="px-2 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Words
            </p>
            {hits.length === 0 ? (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                No words match “{query}”.
              </p>
            ) : null}
            {hits.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => go(`/library/${w.id}`)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm hover:bg-muted"
              >
                <span>
                  <strong>{w.headword}</strong>{" "}
                  <span className="text-muted-foreground">
                    — {w.definition}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-bold">
                  {w.cefr}
                </span>
              </button>
            ))}
          </div>
        </Command>
      </div>
    </div>
  );
}
