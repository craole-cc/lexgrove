import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { FEATURES } from "@/lib/features";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Lexgrove Free is free forever. Pro adds unlimited AI practice, advanced statistics, exports and offline downloads.",
};

const ROWS: [string, boolean | string, boolean | string][] = [
  ["Vocabulary library (580+ phrases)", true, true],
  ["Spaced-repetition study — all 5 card types", true, true],
  ["Daily challenge & speed round", true, true],
  ["Progress statistics & streaks", true, true],
  ["AI Coach (explain, examples, correction)", "Limited", "Unlimited"],
  ["Advanced statistics & per-deck mastery", "Basic", true],
  ["CSV export of your progress", false, true],
  ["Offline downloads for every deck", false, true],
  ["Priority support", false, true],
];

function Cell({ v }: { v: boolean | string }) {
  if (v === true)
    return (
      <span className="inline-flex items-center gap-1 font-medium text-accent">
        <Check className="size-4" aria-hidden />
        Included
      </span>
    );
  if (v === false) return <span className="text-muted-foreground">—</span>;
  return <span className="font-medium">{v}</span>;
}

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="text-center font-display text-4xl font-semibold">
        Pricing that respects learners
      </h1>
      <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        The complete learning system is free. Pro exists for learners who want
        unlimited AI practice and deeper data — and billing only switches on
        behind a feature flag until payments are ready.
      </p>
      {!FEATURES.billing ? (
        <p
          role="status"
          className="mx-auto mt-5 max-w-xl rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-center text-sm"
        >
          <strong>Payments are not enabled yet.</strong> Every account is on the
          full Free plan, and Pro features below will be offered here first — no
          card is ever requested on this page.
        </p>
      ) : null}
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-2xl font-semibold">Free</h2>
          <p className="mt-1 font-display text-4xl font-bold">
            $0
            <span className="text-base font-normal text-muted-foreground">
              {" "}
              / month
            </span>
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Everything you need to learn seriously, forever.
          </p>
          <Link
            href="/signup"
            className={`${buttonVariants({ variant: "outline" })} mt-5 w-full`}
          >
            Create free account
          </Link>
        </article>
        <article className="rounded-2xl border-2 border-primary bg-card p-6 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-2xl font-semibold">Pro</h2>
          <p className="mt-1 font-display text-4xl font-bold">
            $6.99
            <span className="text-base font-normal text-muted-foreground">
              {" "}
              / month, or $4.17 billed yearly
            </span>
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            For exam candidates and professionals who want the AI Coach and full
            data.
          </p>
          <Link
            href="/signup?plan=pro"
            className={`${buttonVariants()} mt-5 w-full`}
          >
            {FEATURES.billing
              ? "Start 7-day free trial"
              : "Join the free plan first"}
          </Link>
        </article>
      </div>
      <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">
            Comparison of Free and Pro plan features
          </caption>
          <thead>
            <tr className="border-b border-border bg-muted/60">
              <th scope="col" className="px-4 py-3">
                Feature
              </th>
              <th scope="col" className="px-4 py-3">
                Free
              </th>
              <th scope="col" className="px-4 py-3">
                Pro
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, free, pro]) => (
              <tr key={label} className="border-b border-border last:border-0">
                <th scope="row" className="px-4 py-3 font-medium">
                  {label}
                </th>
                <td className="px-4 py-3">
                  <Cell v={free} />
                </td>
                <td className="px-4 py-3">
                  <Cell v={pro} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Cancel in two taps from Settings. Students preparing for IELTS/TOEFL get
        Pro free during exam season — mention it via the{" "}
        <Link className="text-primary underline" href="/contact">
          contact page
        </Link>
        .
      </p>
    </main>
  );
}
