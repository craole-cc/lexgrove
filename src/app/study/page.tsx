import type { Metadata } from "next";
import { Suspense } from "react";
import { StudyClient } from "@/components/study-client";
import { Skeleton } from "@/components/ui/controls";

export const metadata: Metadata = {
  title: "Study Session",
  description:
    "Your spaced-repetition study session: flip cards, particle practice, listening and sentence building. Works offline.",
};

export default function StudyPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-2xl px-4 py-10" aria-busy="true">
          <Skeleton className="h-72 w-full" />
          <p className="mt-3 text-sm text-muted-foreground">
            Preparing your session…
          </p>
        </main>
      }
    >
      <StudyClient />
    </Suspense>
  );
}
