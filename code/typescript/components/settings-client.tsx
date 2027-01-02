"use client";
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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, SpeakButton } from "@/typescript/components/shared";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { Button } from "@/typescript/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
	Input,
	Label,
	Select,
} from "@/typescript/components/ui/controls";
import { LANGUAGES } from "@/typescript/generated/content";
import { useAllWords, useStore } from "@/typescript/lib/store";
import { ACCENTS } from "@/typescript/lib/styles/theme";
import type { Settings as SettingsT } from "@/typescript/lib/types";
import type { Cefr } from "@/typescript/generated/content/types";
import { cn } from "@/typescript/lib/utils";
import { settingsSchema } from "@/typescript/lib/validation";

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
				? COPY.settings.theme_system
				: fill(COPY.settings.theme_set_template, { theme }),
		);
	}
	function setAccent(a: { label: string; hex: string }) {
		updateSettings({ accent: a.hex, accentName: a.label });
		toast.success(fill(COPY.settings.accent_template, { label: a.label }));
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
				parsed.error.issues[0]?.message ?? COPY.settings.check_settings,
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
			toast.error(COPY.settings.notif_unsupported);
			return;
		}
		const perm = await Notification.requestPermission();
		if (perm === "granted") {
			updateSettings({ reminderEnabled: true });
			toast.success(
				fill(COPY.settings.reminders_on_template, { time: s.reminderTime }),
			);
			new Notification(COPY.settings.notif_title, {
				body: fill(COPY.settings.notif_body_template, {
					time: s.reminderTime,
					minutes: profile!.dailyMinutes,
				}),
			});
		} else {
			toast.error(COPY.settings.notif_denied);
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
		toast.success(COPY.settings.exported);
	}

	return (
		<div>
			<PageHeader
				title={COPY.settings.meta_title}
				subtitle={fill(COPY.settings.signed_in_template, {
					email: profile.email,
				})}
			/>

			<div className="space-y-4">
				<section
					aria-labelledby="learn-heading"
					className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2 id="learn-heading" className="font-display text-xl font-semibold">
						{COPY.settings.learning_profile}
					</h2>
					<div className="mt-4 grid gap-4 sm:grid-cols-2">
						<div>
							<Label htmlFor="set-goal">{COPY.settings.goal_label}</Label>
							<Select
								id="set-goal"
								value={profile.goal}
								onChange={(e) => {
									updateProfile({
										goal: e.target.value as typeof profile.goal,
									});
									toast.success(COPY.settings.goal_updated);
								}}
							>
								<option value="exam">{COPY.settings.goal_exam}</option>
								<option value="work">{COPY.settings.goal_work}</option>
								<option value="travel">{COPY.settings.goal_travel}</option>
								<option value="general">{COPY.settings.goal_general}</option>
							</Select>
						</div>
						<div>
							<Label htmlFor="set-level">{COPY.settings.level_label}</Label>
							<Select
								id="set-level"
								value={profile.level}
								onChange={(e) => {
									updateProfile({ level: e.target.value as Cefr });
									toast.success(
										fill(COPY.settings.level_set_template, {
											level: e.target.value,
										}),
									);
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
									{COPY.settings.retake_link}
								</a>
								.
							</p>
						</div>
						<div>
							<Label htmlFor="set-lang">
								{COPY.settings.native_label_full}
							</Label>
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
								<option value="en">{COPY.settings.english_only}</option>
							</Select>
						</div>
						<fieldset>
							<legend className="text-sm font-medium">
								{COPY.settings.daily_target}
							</legend>
							<div className="mt-1.5 flex gap-2">
								{([5, 10, 20] as const).map((m) => (
									<button
										key={m}
										type="button"
										aria-pressed={profile!.dailyMinutes === m}
										onClick={() => {
											learning({ dailyMinutes: m });
											toast.success(
												fill(COPY.settings.daily_goal_template, { minutes: m }),
											);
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
						<Palette className="size-5 text-primary" aria-hidden />
						{COPY.settings.appearance_heading}
					</h2>
					<fieldset className="mt-4">
						<legend className="text-sm font-medium">
							{COPY.settings.theme_label}
						</legend>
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
									key={a.slug}
									type="button"
									aria-pressed={s.accent === a.hex}
									aria-label={fill(COPY.settings.accent_aria_template, {
										label: a.label,
									})}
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
						<Volume2 className="size-5 text-primary" aria-hidden />
						{COPY.settings.voice_heading}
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
								<span>{COPY.settings.slower}</span>
								<span>{COPY.settings.faster}</span>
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
								<span>{COPY.settings.lower}</span>
								<span>{COPY.settings.higher}</span>
							</div>
						</div>
					</div>
					<div className="mt-3 flex flex-wrap items-center gap-3">
						<SpeakButton
							text={COPY.settings.voice_test_sentence}
							label={COPY.settings.test_voice}
						/>
						<p className="text-sm text-muted-foreground">
							{COPY.settings.voice_note}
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
						{COPY.settings.voice_system}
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
						<Bell className="size-5 text-primary" aria-hidden />
						{COPY.settings.reminder_heading}
					</h2>
					<div className="mt-4 flex flex-wrap items-end gap-4">
						<div>
							<Label htmlFor="rem-time">
								{COPY.settings.reminder_time_label}
							</Label>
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
							{COPY.settings.reminders_on}
						</label>
						<Button variant="secondary" onClick={enableNotifications}>
							{COPY.settings.enable_notif}
						</Button>
						<Button
							variant="ghost"
							onClick={() =>
								toast.success(
									fill(COPY.settings.reminder_set_template, {
										time: s.reminderTime,
										minutes: profile.dailyMinutes,
									}),
								)
							}
						>
							{COPY.settings.test_reminder}
						</Button>
					</div>
					<p className="mt-2 text-xs text-muted-foreground">
						{COPY.settings.notif_note}
					</p>
				</section>

				<section
					aria-labelledby="data-heading"
					className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<h2 id="data-heading" className="font-display text-xl font-semibold">
						{COPY.settings.data_heading}
					</h2>
					<div className="mt-4 flex flex-wrap gap-3">
						<Button variant="secondary" onClick={exportCsv}>
							<Download aria-hidden />
							{COPY.settings.export_button}
						</Button>
						<Button variant="outline" onClick={() => setConfirmReset(true)}>
							<RotateCcw aria-hidden />
							{COPY.settings.reset_button}
						</Button>
						<Button
							variant="destructive"
							onClick={() => setConfirmDelete(true)}
						>
							<Trash2 aria-hidden />
							{COPY.settings.delete_button}
						</Button>
					</div>
					<p className="mt-3 text-sm text-muted-foreground">
						{COPY.settings.data_note}
					</p>
				</section>
			</div>

			<Dialog open={confirmReset} onOpenChange={setConfirmReset}>
				<DialogContent>
					<DialogTitle className="font-display text-xl font-semibold">
						{COPY.settings.reset_confirm_title}
					</DialogTitle>
					<DialogDescription className="mt-2 text-sm text-muted-foreground">
						This clears {state.reviews.length} reviews, schedules, streaks and
						achievements. Your profile, level and settings stay. This cannot be
						undone — consider exporting a CSV first.
					</DialogDescription>
					<div className="mt-5 flex justify-end gap-2">
						<DialogClose asChild>
							<Button variant="outline">{COPY.settings.cancel}</Button>
						</DialogClose>
						<Button
							variant="destructive"
							onClick={() => {
								resetProgress();
								setConfirmReset(false);
								toast.success(COPY.settings.reset_done);
							}}
						>
							{COPY.settings.reset_button}
						</Button>
					</div>
				</DialogContent>
			</Dialog>

			<Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
				<DialogContent>
					<DialogTitle className="font-display text-xl font-semibold">
						{COPY.settings.delete_confirm_title}
					</DialogTitle>
					<DialogDescription className="mt-2 text-sm text-muted-foreground">
						This permanently removes your profile and all learning data for{" "}
						{profile.email} from this service and signs you out. Export a CSV
						first if you want a copy.
					</DialogDescription>
					<div className="mt-5 flex justify-end gap-2">
						<DialogClose asChild>
							<Button variant="outline">{COPY.settings.keep_data}</Button>
						</DialogClose>
						<Button
							variant="destructive"
							onClick={() => {
								deleteAccountData();
								toast.success(COPY.settings.deleted_toast);
								router.push("/");
							}}
						>
							{COPY.settings.delete_everything}
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
