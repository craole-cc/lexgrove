import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Lexgrove handles your account, learning progress and messages.",
};
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-semibold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: 29 December 2026
      </p>
      <div className="prose-sm mt-6 space-y-5 leading-relaxed text-muted-foreground [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_strong]:text-foreground">
        <p>
          <strong>Who we are.</strong> Lexgrove is a vocabulary-learning web
          app. This policy explains what data we process, why, and the choices
          you have. It applies to lexgrove deployments of this codebase.
        </p>
        <h2>What we collect</h2>
        <p>
          <strong>Account data:</strong> your email address and, when you sign
          in with Google, the name and profile identifier returned by Google via
          Supabase Auth. We never store your password.
        </p>
        <p>
          <strong>Learning data:</strong> your goal, level, native language,
          daily target, word states, review history, streaks, achievements and
          settings. In <em>demo mode</em> (when no Supabase project is
          configured) this data stays only in your browser’s local storage on
          this device. In hosted mode it is stored in PostgreSQL with Row Level
          Security so only you can read your rows.
        </p>
        <p>
          <strong>Messages:</strong> name, email and message text from the
          contact form.
        </p>
        <p>
          <strong>AI practice:</strong> text you submit to the AI Coach (a word,
          a level or a sentence you wrote) is sent to the configured AI provider
          only to generate your answer. API keys are held server-side and never
          sent to your browser.
        </p>
        <h2>What we do not do</h2>
        <p>
          We don’t sell personal data. We do not use advertising trackers.
          Analytics in the admin area are aggregated counts (active users,
          reviews per day, most-missed phrases) without exposing individual
          learners’ sentences.
        </p>
        <h2>Your choices</h2>
        <p>
          From Settings you can export your progress as CSV, reset your learning
          progress, or delete your account data entirely. Deleting account data
          removes your profile and learning records from the service. You may
          also email us via the contact page to request access or correction.
        </p>
        <h2>Security</h2>
        <p>
          Traffic is encrypted with HTTPS. Database access is restricted by Row
          Level Security policies. Server actions validate all input, AI and
          contact endpoints are rate-limited, and a Content Security Policy
          header is set on every response.
        </p>
        <h2>Children</h2>
        <p>
          Lexgrove is designed for adult and exam learners. It is not directed
          at children under 13.
        </p>
        <h2>Changes</h2>
        <p>
          If this policy changes materially, we will update the date above and
          describe the change here before it takes effect.
        </p>
      </div>
    </main>
  );
}
