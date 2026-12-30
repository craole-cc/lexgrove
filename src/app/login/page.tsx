import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { Skeleton } from "@/components/ui/controls";
export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Lexgrove with a magic link or Google.",
};
export default function LoginPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AuthForm mode="login" />
      </Suspense>
    </main>
  );
}
