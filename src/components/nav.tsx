"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Bot,
  CalendarDays,
  Flame,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Play,
  Search,
  Settings as SettingsIcon,
  Shield,
  Sprout,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

export function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 font-display text-xl font-bold tracking-tight"
      aria-label="Lexgrove home"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Sprout className="size-5" aria-hidden />
      </span>
      <span>Lex<span className="text-primary">grove</span></span>
    </Link>
  );
}

export function ThemeToggle({
  variant = "ghost",
  className,
  showLabel = false,
}: {
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "ghost"
    | "accent"
    | "destructive"
    | "link";
  className?: string;
  showLabel?: boolean;
}) {
  const { state, updateSettings } = useStore();
  const settings = state.settings;
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const isDark =
    settings.theme === "dark" || (settings.theme === "system" && systemDark);
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <Button
      type="button"
      variant={variant}
      size={showLabel ? "default" : "icon"}
      className={className}
      onClick={() => updateSettings({ theme: isDark ? "light" : "dark" })}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
    >
      {isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      {showLabel ? <span>{isDark ? "Light theme" : "Dark theme"}</span> : null}
    </Button>
  );
}

export function PublicNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { profile, streak } = useStore();
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all",
        scrolled
          ? "bg-[var(--background)]/80 shadow-sm backdrop-blur-md"
          : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav
          aria-label="Main"
          className="hidden items-center gap-6 text-sm font-medium md:flex"
        >
          <Link className="hover:text-primary" href="/library">
            Library
          </Link>
          <Link
            className="hover:text-primary"
            href="/practice"
            prefetch={false}
          >
            Practice
          </Link>
          <Link className="hover:text-primary" href="/pricing">
            Pricing
          </Link>
          <Link className="hover:text-primary" href="/contact">
            Contact
          </Link>
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle className="rounded-full" />
          {profile ? (
            <>
              {streak > 0 ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-bold"
                  aria-label={`${streak} day streak`}
                >
                  <Flame className="size-3.5 text-primary" aria-hidden />
                  {streak}
                </span>
              ) : null}
              <Link
                href="/dashboard"
                prefetch={false}
                className={buttonVariants({ size: "sm" })}
              >
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign in
              </Link>
              <Link href="/signup" className={buttonVariants({ size: "sm" })}>
                Start free
              </Link>
            </>
          )}
        </div>
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle className="rounded-full" />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      {open ? (
        <nav
          aria-label="Mobile"
          className="border-t border-border bg-card px-4 py-3 md:hidden"
        >
          {[
            ["Library", "/library"],
            ["Practice", "/practice"],
            ["Pricing", "/pricing"],
            ["Contact", "/contact"],
            ["Sign in", "/login"],
            ["Dashboard", "/dashboard"],
          ].map(([label, href]) => (
            <Link
              key={href + label}
              href={href}
              prefetch={false}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-3 font-medium hover:bg-muted"
            >
              {label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

const APP_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/study", label: "Study", icon: Play },
  { href: "/library", label: "Library", icon: BookOpen },
  { href: "/practice", label: "Practice", icon: Zap },
  { href: "/progress", label: "Progress", icon: CalendarDays },
  { href: "/ai", label: "AI Coach", icon: Bot },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { profile, hydrated } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (hydrated && !profile)
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [hydrated, profile, router, pathname]);
  if (!hydrated) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16" aria-busy="true">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-muted" />
        <div className="mt-4 h-40 animate-pulse rounded-2xl bg-muted" />
        <p className="mt-3 text-sm text-muted-foreground">
          Loading your Lexgrove…
        </p>
      </div>
    );
  }
  if (!profile) return null;
  return <>{children}</>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile, streak, signOut } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-card/70 p-4 backdrop-blur lg:flex">
        <Logo />
        <div className="mt-6 flex items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
          <Flame
            className={cn("size-5 text-primary", streak > 0 && "animate-pulse")}
            aria-hidden
          />
          <span>
            <strong>{streak}</strong> day streak
          </span>
        </div>
        <nav aria-label="App" className="mt-4 space-y-1">
          {APP_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition hover:bg-muted",
                isActive(l.href) &&
                  "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              <l.icon className="size-5" aria-hidden />
              {l.label}
            </Link>
          ))}
          {profile?.role === "admin" ? (
            <Link
              href="/admin"
              aria-current={isActive("/admin") ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted",
                isActive("/admin") && "bg-primary text-primary-foreground",
              )}
            >
              <Shield className="size-5" aria-hidden />
              Admin
            </Link>
          ) : null}
        </nav>
        <div className="mt-auto space-y-2">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new KeyboardEvent("keydown", { key: "k", metaKey: true }),
              )
            }
            className="flex w-full items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted"
          >
            <Search className="size-4" aria-hidden /> Search words…
            <kbd className="ml-auto rounded bg-muted px-1.5 text-xs">⌘K</kbd>
          </button>
          <div className="rounded-xl bg-muted px-3 py-3 text-sm">
            <p className="font-semibold">{profile?.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {profile?.email} · {profile?.level}
            </p>
          </div>
          <ThemeToggle
            variant="outline"
            showLabel
            className="w-full justify-start"
          />
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              signOut();
              router.push("/");
            }}
          >
            <LogOut aria-hidden /> Sign out
          </Button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-[var(--background)]/85 px-4 py-3 backdrop-blur lg:hidden">
          <Logo />
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-bold">
              <Flame className="size-3.5 text-primary" aria-hidden />
              {streak}
            </span>
            <ThemeToggle className="rounded-full" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-10">
          {children}
        </main>
        <nav
          aria-label="App mobile"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 backdrop-blur lg:hidden"
        >
          {APP_LINKS.slice(0, 5).map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground",
                isActive(l.href) && "text-primary",
              )}
            >
              <l.icon className="size-5" aria-hidden />
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

export function OnboardingPrompt() {
  const { profile } = useStore();
  const router = useRouter();
  if (!profile || profile.onboarded) return null;
  return (
    <div
      className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-4"
      role="status"
    >
      <GraduationCap className="size-6 text-primary" aria-hidden />
      <p className="flex-1 text-sm">
        <strong>Finish setting up Lexgrove</strong> — tell us your goal and
        level so your deck fits you.
      </p>
      <Button size="sm" onClick={() => router.push("/onboarding")}>
        Set up my plan
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => router.push("/placement")}
      >
        Take placement test
      </Button>
    </div>
  );
}
