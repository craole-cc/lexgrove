import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
export const metadata: Metadata = {
  title: "Offline",
  description: "You are offline. Lexgrove works offline once a deck is cached.",
};
export default function OfflinePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <p aria-hidden className="text-6xl">
        ✈
      </p>
      <h1 className="mt-4 font-display text-3xl font-semibold">
        You’re offline — and that’s fine.
      </h1>
      <p className="mt-3 text-muted-foreground">
        Lexgrove caches your study deck and progress on this device. Anything
        you review now is saved locally and syncs when you reconnect (in hosted
        mode).
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/study" prefetch={false} className={buttonVariants()}>
          Continue studying
        </Link>
        <Link
          href="/library"
          className={buttonVariants({ variant: "outline" })}
        >
          Browse library
        </Link>
      </div>
    </main>
  );
}
