import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Lexgrove.",
};
export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-semibold">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: 29 December 2026
      </p>
      <div className="mt-6 space-y-5 leading-relaxed text-muted-foreground [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_strong]:text-foreground">
        <h2>1. The service</h2>
        <p>
          Lexgrove provides vocabulary learning tools: curated word lists,
          spaced-repetition study, practice games, progress statistics and an
          optional AI coach. Content is educational material, not a guarantee of
          exam scores or employment outcomes.
        </p>
        <h2>2. Your account</h2>
        <p>
          You are responsible for keeping access to your account secure and for
          the accuracy of information you provide. Tell us via the contact page
          if you believe someone else is using your account.
        </p>
        <h2>3. Acceptable use</h2>
        <p>
          Do not misuse the service: no automated scraping of the library, no
          attempts to bypass rate limits or access other users’ data, no
          submitting unlawful or harmful content through AI or contact features,
          and no interfering with the service.
        </p>
        <h2>4. Learning content & AI output</h2>
        <p>
          Definitions and examples are written for learners and checked for
          accuracy, but language is contextual — always consider register and
          audience. AI-generated explanations and corrections are draft guidance
          from a model; review them before relying on them formally.
        </p>
        <h2>5. Subscriptions</h2>
        <p>
          Free features remain free. If paid plans are enabled, prices, renewal
          and cancellation terms will be shown before purchase, and you may
          cancel from Settings. Until billing is enabled, no charge will ever be
          requested.
        </p>
        <h2>6. Availability & changes</h2>
        <p>
          We may change, pause or remove features, and we aim to keep your
          exported progress available. Study data is also stored locally in your
          browser in demo mode, so export regularly if it matters to you.
        </p>
        <h2>7. Liability</h2>
        <p>
          To the maximum extent permitted by law, Lexgrove is provided “as is”
          without warranties, and we are not liable for indirect losses arising
          from use of the service.
        </p>
        <h2>8. Contact</h2>
        <p>
          Questions about these terms: use the contact page and choose “Other”.
        </p>
      </div>
    </main>
  );
}
