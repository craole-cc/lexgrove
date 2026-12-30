import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function highlight(
  text: string,
  query: string,
): { text: string; hit: boolean }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [{ text, hit: false }];
  const idx = text.toLowerCase().indexOf(q);
  if (idx === -1) return [{ text, hit: false }];
  const out: { text: string; hit: boolean }[] = [];
  const rest = text;
  const lower = text.toLowerCase();
  let pos = 0;
  while (true) {
    const i = lower.indexOf(q, pos);
    if (i === -1) break;
    if (i > pos) out.push({ text: rest.slice(pos, i), hit: false });
    out.push({ text: rest.slice(i, i + q.length), hit: true });
    pos = i + q.length;
  }
  if (pos < rest.length) out.push({ text: rest.slice(pos), hit: false });
  return out;
}

export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

export function estimateMinutes(cards: number): number {
  // ~18s per card is a realistic mixed-card pace.
  return Math.max(1, Math.round((cards * 18) / 60));
}

export function speak(text: string, rate = 0.92, pitch = 1) {
  if (typeof window === "undefined" || !("speechSynthesis" in window))
    return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    u.pitch = pitch;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}
