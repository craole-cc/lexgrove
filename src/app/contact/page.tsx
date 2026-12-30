"use client";
import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, Select } from "@/components/ui/controls";
import { PageHeader } from "@/components/shared";
import { useStore } from "@/lib/store";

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
        toast.error(
          data.error ?? "Could not send your message. Please try again.",
        );
        return;
      }
      addContactMessage({
        name: form.name,
        email: form.email,
        message: `[${form.topic}] ${form.message}`,
        at: new Date().toISOString(),
      });
      setDone(true);
      toast.success("Message sent — we usually reply within two working days.");
      setForm({ name: "", email: "", topic: "general", message: "" });
    } catch {
      toast.error("Network error. Your message was not sent.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <PageHeader
        title="Contact us"
        subtitle="Questions, corrections to a definition, or a request about your data — send a message and a human will reply."
      />
      {done ? (
        <div
          role="status"
          className="rounded-2xl border border-success/40 bg-success/10 p-6 text-center"
        >
          <p className="font-display text-xl font-semibold">
            Thank you — message received.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            We have stored it securely. If you included your email, expect a
            reply within two working days.
          </p>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => setDone(false)}
          >
            Send another message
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
              <Label htmlFor="c-name">Your name</Label>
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
              <Label htmlFor="c-email">Email</Label>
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
            <Label htmlFor="c-topic">Topic</Label>
            <Select
              id="c-topic"
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
            >
              <option value="general">General question</option>
              <option value="support">Help with my account or progress</option>
              <option value="content">
                Content correction (a word or example looks wrong)
              </option>
              <option value="privacy">Privacy / my data</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="c-message">Message</Label>
            <Textarea
              id="c-message"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              rows={6}
              placeholder="Write your message (at least 10 characters)…"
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
            {sending ? "Sending…" : "Send message"}
          </Button>
          <p className="text-xs text-muted-foreground">
            This form is rate-limited and validated on the server. See our{" "}
            <a className="underline" href="/privacy">
              privacy policy
            </a>{" "}
            for how messages are handled.
          </p>
        </form>
      )}
    </main>
  );
}
