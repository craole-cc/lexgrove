import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { Skeleton } from "@/components/ui/controls";
export const metadata: Metadata = {
  title: "Create free account",
  description:
    "Create a free Lexgrove account and start growing your vocabulary in five minutes a day.",
};
export default function SignupPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AuthForm mode="signup" />
      </Suspense>
    </main>
  );
}
