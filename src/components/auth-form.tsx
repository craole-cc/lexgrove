"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/controls";
import { useStore } from "@/lib/store";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const search = useSearchParams();
  const next = search.get("next") ?? "/dashboard";
  const { signInDemo, profile, hydrated } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    if (!supabaseReady) return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user?.email && !profile) {
        signInDemo(
          user.user_metadata?.full_name ?? user.email.split("@")[0],
          user.email,
        );
        window.location.replace(
          next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard",
        );
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabaseReady, hydrated]);

  async function finishDemo(
    displayName: string,
    mail: string,
    role: "user" | "admin" = "user",
  ) {
    signInDemo(displayName || mail.split("@")[0], mail, role);
    if (role === "admin") {
      document.cookie =
        "lg-session=admin; path=/; max-age=2592000; samesite=lax";
      document.cookie = "lg-role=admin; path=/; max-age=2592000; samesite=lax";
    }
    toast.success(
      role === "admin"
        ? "Welcome back, admin."
        : `Welcome${mode === "signup" ? "" : " back"}, ${displayName || mail.split("@")[0]}!`,
    );
    // Hard navigation: a pre-sign-in prefetch of the target may have cached the
    // middleware redirect to /login; a fresh document load cannot reuse it.
    window.location.assign(
      next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard",
    );
  }

  async function magicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      if (supabaseReady) {
        const supabase = getSupabaseBrowser()!;
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
          },
        });
        if (error) throw error;
        toast.success("Check your inbox for a magic sign-in link.");
      } else {
        await finishDemo(name, email);
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not sign in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    try {
      if (supabaseReady) {
        const supabase = getSupabaseBrowser()!;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
          },
        });
        if (error) throw error;
        return;
      }
      await finishDemo(name || "Google Learner", email || "learner@gmail.com");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Google sign-in failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8">
      <h1 className="font-display text-3xl font-semibold">
        {mode === "signup" ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {mode === "signup"
          ? "Free forever. No card required."
          : "Sign in with a magic link or Google — no password to remember."}
      </p>
      {!supabaseReady ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs leading-relaxed"
        >
          <strong>Demo mode:</strong> no Supabase project is configured, so
          accounts are stored safely in this browser only. Add the free Supabase
          keys from <code>.env.example</code> to enable real magic links and
          Google sign-in for everyone.
        </p>
      ) : null}
      <form onSubmit={magicLink} className="mt-5 space-y-4" noValidate>
        {mode === "signup" ? (
          <div>
            <Label htmlFor="auth-name">Your name</Label>
            <Input
              id="auth-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Alex Rivera"
            />
          </div>
        ) : null}
        <div>
          <Label htmlFor="auth-email">Email address</Label>
          <Input
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          <Mail aria-hidden />
          {busy
            ? "Working…"
            : supabaseReady
              ? "Email me a magic link"
              : mode === "signup"
                ? "Create account & continue"
                : "Sign in & continue"}
        </Button>
      </form>
      <div
        className="my-4 flex items-center gap-3 text-xs text-muted-foreground"
        aria-hidden
      >
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={google}
        disabled={busy}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.3v3.1A12 12 0 0 0 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.4 14.4A7.2 7.2 0 0 1 5 12c0-.8.1-1.6.4-2.4V6.5H1.3a12 12 0 0 0 0 11l4.1-3.1z"
          />
          <path
            fill="#EA4335"
            d="M12 4.7c1.8 0 3 .8 3.7 1.4l2.7-2.6A11.9 11.9 0 0 0 12 0a12 12 0 0 0-10.7 6.5l4.1 3.1C6.3 6.8 8.9 4.7 12 4.7z"
          />
        </svg>
        Continue with Google
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="mt-2 w-full text-muted-foreground"
        onClick={() => finishDemo("Demo Admin", "admin@lexgrove.demo", "admin")}
        disabled={busy}
      >
        <ShieldCheck aria-hidden /> Continue as demo admin (explore Admin)
      </Button>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link
              className="font-semibold text-primary hover:underline"
              href="/login"
            >
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Lexgrove?{" "}
            <Link
              className="font-semibold text-primary hover:underline"
              href="/signup"
            >
              Create a free account
            </Link>
          </>
        )}
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        By continuing you agree to our{" "}
        <Link className="underline" href="/terms">
          Terms
        </Link>{" "}
        and{" "}
        <Link className="underline" href="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
