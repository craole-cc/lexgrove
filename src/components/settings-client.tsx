"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  Download,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Trash2,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Input,
  Label,
  Select,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/controls";
import { PageHeader, SpeakButton } from "@/components/shared";
import { useAllWords, useStore } from "@/lib/store";
import { LANGUAGES } from "@/lib/data/content";
import { settingsSchema } from "@/lib/validation";
import type { Cefr, Settings as SettingsT } from "@/lib/types";
import { cn } from "@/lib/utils";

const ACCENTS = [
  { name: "Grove Green", hex: "#3F7D4A" },
  { name: "Terracotta", hex: "#c2410c" },
  { name: "Forest", hex: "#15803d" },
  { name: "Ocean", hex: "#0369a1" },
  { name: "Berry", hex: "#9d174d" },
  { name: "Amber", hex: "#b45309" },
  { name: "Teal", hex: "#0f766e" },
];

export function SettingsClient() {
  const {
    profile,
    state,
    updateProfile,
    updateSettings,
    resetProgress,
    deleteAccountData,
  } = useStore();
  const words = useAllWords();
  const router = useRouter();
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!profile) return null;
  const s = state.settings;

  function setTheme(theme: SettingsT["theme"]) {
    updateSettings({ theme });
    toast.success(
      theme === "system"
        ? "Theme follows your device."
        : `Theme set to ${theme}.`,
    );
  }
  function setAccent(a: { name: string; hex: string }) {
    updateSettings({ accent: a.hex, accentName: a.name });
    toast.success(`Accent colour: ${a.name}.`);
  }
  function learning(patch: {
    dailyMinutes?: 5 | 10 | 20;
    reminderTime?: string;
    nativeLanguage?: string;
  }) {
    const merged = {
      dailyMinutes: patch.dailyMinutes ?? profile!.dailyMinutes,
      reminderTime: patch.reminderTime ?? s.reminderTime,
      nativeLanguage: patch.nativeLanguage ?? profile!.nativeLanguage,
      voiceRate: s.voiceRate,
    };
    const parsed = settingsSchema.safeParse(merged);
    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ?? "Please check your settings.",
      );
      return;
    }
    if (patch.dailyMinutes) updateProfile({ dailyMinutes: patch.dailyMinutes });
    if (patch.nativeLanguage)
      updateProfile({ nativeLanguage: patch.nativeLanguage });
    if (patch.reminderTime)
      updateSettings({ reminderTime: patch.reminderTime });
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      updateSettings({ reminderEnabled: true });
      toast.success(
        `Reminders on for ${s.reminderTime}. When Lexgrove is open or installed, we will nudge you at that time.`,
      );
      new Notification("Lexgrove reminder set", {
        body: `We will remind you to study at ${s.reminderTime} for ${profile!.dailyMinutes} minutes.`,
      });
    } else {
      toast.error(
        "Notifications were not allowed. You can still use the in-app reminder time below.",
      );
    }
  }

  function exportCsv() {
    const rows = [
      [
        "type",
        "headword",
        "cefr",
        "state",
        "stability_days",
        "difficulty",
        "reps",
        "lapses",
        "due_at",
        "known",
        "level",
      ],
      ...words
        .filter(
          (w) => state.wordStates[w.id] || state.knownWords.includes(w.id),
        )
        .map((w) => {
          const st = state.wordStates[w.id];
          return [
            w.type,
            w.headword,
            w.cefr,
            st?.state ?? "new",
            String(st?.stability ?? 0),
            String(st?.difficulty ?? ""),
            String(st?.reps ?? 0),
            String(st?.lapses ?? 0),
            st?.dueAt ?? "",
            state.knownWords.includes(w.id) ? "yes" : "no",
            profile!.level,
          ];
        }),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "lexgrove-progress.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Progress exported as CSV.");
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle={`Signed in as ${profile.email}. Changes save instantly on this device (and sync in hosted mode).`}
      />

      <div className="space-y-4">
        <section
          aria-labelledby="learn-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2 id="learn-heading" className="font-display text-xl font-semibold">
            Learning profile
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="set-goal">Goal</Label>
              <Select
                id="set-goal"
                value={profile.goal}
                onChange={(e) => {
                  updateProfile({
                    goal: e.target.value as typeof profile.goal,
                  });
                  toast.success(
                    "Goal updated — your recommended deck changed.",
                  );
                }}
              >
                <option value="exam">Exam preparation</option>
                <option value="work">Work English</option>
                <option value="travel">Travel</option>
                <option value="general">General fluency</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="set-level">Current level</Label>
              <Select
                id="set-level"
                value={profile.level}
                onChange={(e) => {
                  updateProfile({ level: e.target.value as Cefr });
                  toast.success(`Level set to ${e.target.value}.`);
                }}
              >
                {["A1", "A2", "B1", "B2", "C1"].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                Or{" "}
                <a className="underline" href="/placement">
                  retake the placement test
                </a>
                .
              </p>
            </div>
            <div>
              <Label htmlFor="set-lang">Native language (translations)</Label>
              <Select
                id="set-lang"
                value={profile.nativeLanguage}
                onChange={(e) => learning({ nativeLanguage: e.target.value })}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
                <option value="en">English only</option>
              </Select>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">
                Daily study target
              </legend>
              <div className="mt-1.5 flex gap-2">
                {([5, 10, 20] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={profile!.dailyMinutes === m}
                    onClick={() => {
                      learning({ dailyMinutes: m });
                      toast.success(`Daily goal: ${m} minutes.`);
                    }}
                    className={cn(
                      "min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold",
                      profile!.dailyMinutes === m
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background hover:border-primary",
                    )}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </section>

        <section
          aria-labelledby="theme-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="theme-heading"
            className="flex items-center gap-2 font-display text-xl font-semibold"
          >
            <Palette className="size-5 text-primary" aria-hidden /> Appearance
          </h2>
          <fieldset className="mt-4">
            <legend className="text-sm font-medium">Theme</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {[
                { id: "light" as const, icon: Sun, label: "Light" },
                { id: "dark" as const, icon: Moon, label: "Dark" },
                { id: "system" as const, icon: Monitor, label: "System" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={s.theme === t.id}
                  onClick={() => setTheme(t.id)}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold",
                    s.theme === t.id
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border bg-background hover:border-primary",
                  )}
                >
                  <t.icon className="size-4" aria-hidden />
                  {t.label}
                  {s.theme === t.id ? (
                    <Check className="size-4" aria-hidden />
                  ) : null}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-5">
            <legend className="text-sm font-medium">
              Accent colour{" "}
              <span className="text-muted-foreground">
                (currently {s.accentName})
              </span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {ACCENTS.map((a) => (
                <button
                  key={a.name}
                  type="button"
                  aria-pressed={s.accent === a.hex}
                  aria-label={`Accent ${a.name}`}
                  onClick={() => setAccent(a)}
                  className={cn(
                    "size-12 rounded-full border-2 shadow-sm transition hover:scale-110",
                    s.accent === a.hex
                      ? "border-foreground scale-110"
                      : "border-transparent",
                  )}
                  style={{ background: a.hex }}
                >
                  {s.accent === a.hex ? (
                    <Check className="mx-auto size-5 text-white" aria-hidden />
                  ) : null}
                </button>
              ))}
            </div>
          </fieldset>
        </section>

        <section
          aria-labelledby="audio-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="audio-heading"
            className="flex items-center gap-2 font-display text-xl font-semibold"
          >
            <Volume2 className="size-5 text-primary" aria-hidden /> Audio voice
          </h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="voice-rate">
                Speaking speed: {s.voiceRate.toFixed(2)}×
              </Label>
              <input
                id="voice-rate"
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={s.voiceRate}
                onChange={(e) =>
                  updateSettings({ voiceRate: Number(e.target.value) })
                }
                className="w-full accent-[var(--primary)]"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Slower</span>
                <span>Faster</span>
              </div>
            </div>
            <div>
              <Label htmlFor="voice-pitch">
                Pitch: {s.voicePitch.toFixed(2)}
              </Label>
              <input
                id="voice-pitch"
                type="range"
                min={0.7}
                max={1.3}
                step={0.05}
                value={s.voicePitch}
                onChange={(e) =>
                  updateSettings({ voicePitch: Number(e.target.value) })
                }
                className="w-full accent-[var(--primary)]"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Lower</span>
                <span>Higher</span>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <SpeakButton
              text="Look after the children while I put off the meeting until tomorrow."
              label="Test voice"
            />
            <p className="text-sm text-muted-foreground">
              Test your saved voice speed and pitch. Uses your device’s system
              voices (Web Speech API); an ElevenLabs/OpenAI voice can be plugged
              in behind the same interface.
            </p>
          </div>
          <label className="mt-4 flex min-h-11 items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={s.useSystemVoice}
              onChange={(e) =>
                updateSettings({ useSystemVoice: e.target.checked })
              }
              className="size-4 accent-[var(--primary)]"
            />
            Use system voice (recommended — works offline)
          </label>
        </section>

        <section
          aria-labelledby="rem-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2
            id="rem-heading"
            className="flex items-center gap-2 font-display text-xl font-semibold"
          >
            <Bell className="size-5 text-primary" aria-hidden /> Study reminder
          </h2>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div>
              <Label htmlFor="rem-time">Reminder time</Label>
              <Input
                id="rem-time"
                type="time"
                value={s.reminderTime}
                onChange={(e) => learning({ reminderTime: e.target.value })}
                className="w-40"
              />
            </div>
            <label className="flex min-h-11 items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={s.reminderEnabled}
                onChange={(e) =>
                  updateSettings({ reminderEnabled: e.target.checked })
                }
                className="size-4 accent-[var(--primary)]"
              />
              Reminders on
            </label>
            <Button variant="secondary" onClick={enableNotifications}>
              Enable browser notifications
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                toast.success(
                  `Reminder set for ${s.reminderTime} — see you then for ${profile.dailyMinutes} minutes of study.`,
                )
              }
            >
              Test reminder
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Browser notifications fire while Lexgrove is open or installed as a
            PWA. Your daily goal also appears on the dashboard every morning.
          </p>
        </section>

        <section
          aria-labelledby="data-heading"
          className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
        >
          <h2 id="data-heading" className="font-display text-xl font-semibold">
            Your data
          </h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={exportCsv}>
              <Download aria-hidden /> Export progress (CSV)
            </Button>
            <Button variant="outline" onClick={() => setConfirmReset(true)}>
              <RotateCcw aria-hidden /> Reset progress
            </Button>
            <Button
              variant="destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 aria-hidden /> Delete account data
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Export keeps a copy of every word state (stability, difficulty, due
            date). Reset clears reviews and schedules but keeps your profile and
            settings. Deleting removes everything stored for this account on
            this service.
          </p>
        </section>
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogTitle className="font-display text-xl font-semibold">
            Reset all learning progress?
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">
            This clears {state.reviews.length} reviews, schedules, streaks and
            achievements. Your profile, level and settings stay. This cannot be
            undone — consider exporting a CSV first.
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                resetProgress();
                setConfirmReset(false);
                toast.success(
                  "Progress reset. A fresh start — your first session is ready when you are.",
                );
              }}
            >
              Reset progress
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogTitle className="font-display text-xl font-semibold">
            Delete your account data?
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground">
            This permanently removes your profile and all learning data for{" "}
            {profile.email} from this service and signs you out. Export a CSV
            first if you want a copy.
          </DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Keep my data</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                deleteAccountData();
                toast.success("Your data has been deleted.");
                router.push("/");
              }}
            >
              Delete everything
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
