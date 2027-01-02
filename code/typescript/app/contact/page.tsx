"use client";
import { Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/typescript/components/shared";
import { Button } from "@/typescript/components/ui/button";
import {
	Input,
	Label,
	Select,
	Textarea,
} from "@/typescript/components/ui/controls";
import { useStore } from "@/typescript/lib/store";
import { COPY } from "@/typescript/lib/content/copy";

export default function ContactPage() {
	const { addContactMessage, profile } = useStore();
	const [form, setForm] = useState({
		name: profile?.name ?? "",
		email: profile?.email ?? "",
		topic: "general",
		message: "",
	});
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [sending, setSending] = useState(false);
	const [done, setDone] = useState(false);

	async function submit(e: React.FormEvent) {
		e.preventDefault();
		setSending(true);
		setErrors({});
		try {
			const res = await fetch("/api/contact", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					name: form.name,
					email: form.email,
					message: `[${form.topic}] ${form.message}`,
				}),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				if (data.fieldErrors) setErrors(data.fieldErrors);
				toast.error(data.error ?? COPY.contact.error_send);
				return;
			}
			addContactMessage({
				name: form.name,
				email: form.email,
				message: `[${form.topic}] ${form.message}`,
				at: new Date().toISOString(),
			});
			setDone(true);
			toast.success(COPY.contact.success);
			setForm({ name: "", email: "", topic: "general", message: "" });
		} catch {
			toast.error(COPY.contact.error_network);
		} finally {
			setSending(false);
		}
	}

	return (
		<main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
			<PageHeader
				title={COPY.contact.page_title}
				subtitle={COPY.contact.page_subtitle}
			/>
			{done ? (
				<div
					role="status"
					className="rounded-2xl border border-success/40 bg-success/10 p-6 text-center"
				>
					<p className="font-display text-xl font-semibold">
						{COPY.contact.heading_done}
					</p>
					<p className="mt-2 text-sm text-muted-foreground">
						{COPY.contact.body_done}
					</p>
					<Button
						className="mt-4"
						variant="outline"
						onClick={() => setDone(false)}
					>
						{COPY.contact.another}
					</Button>
				</div>
			) : (
				<form
					onSubmit={submit}
					noValidate
					className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
				>
					<div className="grid gap-4 sm:grid-cols-2">
						<div>
							<Label htmlFor="c-name">{COPY.contact.name_label}</Label>
							<Input
								id="c-name"
								value={form.name}
								onChange={(e) => setForm({ ...form, name: e.target.value })}
								autoComplete="name"
								aria-invalid={Boolean(errors.name)}
								aria-describedby={errors.name ? "e-name" : undefined}
							/>
							{errors.name ? (
								<p id="e-name" className="mt-1 text-sm text-destructive">
									{errors.name}
								</p>
							) : null}
						</div>
						<div>
							<Label htmlFor="c-email">{COPY.contact.email_label}</Label>
							<Input
								id="c-email"
								type="email"
								value={form.email}
								onChange={(e) => setForm({ ...form, email: e.target.value })}
								autoComplete="email"
								aria-invalid={Boolean(errors.email)}
								aria-describedby={errors.email ? "e-email" : undefined}
							/>
							{errors.email ? (
								<p id="e-email" className="mt-1 text-sm text-destructive">
									{errors.email}
								</p>
							) : null}
						</div>
					</div>
					<div>
						<Label htmlFor="c-topic">{COPY.contact.topic_label}</Label>
						<Select
							id="c-topic"
							value={form.topic}
							onChange={(e) => setForm({ ...form, topic: e.target.value })}
						>
							<option value="general">{COPY.contact.topics[0]}</option>
							<option value="support">{COPY.contact.topics[1]}</option>
							<option value="content">{COPY.contact.topics[2]}</option>
							<option value="privacy">{COPY.contact.topics[3]}</option>
							<option value="other">{COPY.contact.topics[4]}</option>
						</Select>
					</div>
					<div>
						<Label htmlFor="c-message">{COPY.contact.message_label}</Label>
						<Textarea
							id="c-message"
							value={form.message}
							onChange={(e) => setForm({ ...form, message: e.target.value })}
							rows={6}
							placeholder={COPY.contact.message_placeholder}
							aria-invalid={Boolean(errors.message)}
							aria-describedby={errors.message ? "e-msg" : undefined}
						/>
						{errors.message ? (
							<p id="e-msg" className="mt-1 text-sm text-destructive">
								{errors.message}
							</p>
						) : null}
					</div>
					<Button type="submit" disabled={sending} className="w-full sm:w-auto">
						<Send aria-hidden />
						{sending ? COPY.contact.sending : COPY.contact.submit}
					</Button>
					<p className="text-xs text-muted-foreground">
						{COPY.contact.note_before}{" "}
						<a className="underline" href="/privacy">
							{COPY.contact.note_link}
						</a>{" "}
						{COPY.contact.note_after}
					</p>
				</form>
			)}
		</main>
	);
}
