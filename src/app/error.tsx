"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center" role="alert">
      <h1 className="font-display text-3xl font-semibold">
        Something went wrong
      </h1>
      <p className="mt-3 text-muted-foreground">
        Sorry about that. Your saved progress is safe on this device. Try again,
        or head home and come back in a moment.
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button
          variant="outline"
          onClick={() => {
            router.push("/");
          }}
        >
          Go home
        </Button>
      </div>
    </main>
  );
}
