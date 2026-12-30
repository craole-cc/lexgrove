/** UI strings in one place — ready for i18n extraction later. */
export const messages = {
  en: {
    appName: "Lexgrove",
    tagline: "Grow your words.",
    nav: {
      library: "Library",
      dashboard: "Dashboard",
      study: "Study",
      practice: "Practice",
      progress: "Progress",
      settings: "Settings",
      ai: "AI Coach",
      admin: "Admin",
    },
    study: {
      again: "Again",
      hard: "Hard",
      good: "Good",
      easy: "Easy",
      reveal: "Reveal answer",
      next: "Next",
    },
    common: {
      signIn: "Sign in",
      signUp: "Create account",
      signOut: "Sign out",
      continue: "Continue",
      cancel: "Cancel",
      save: "Save changes",
      delete: "Delete",
      loading: "Loading…",
    },
  },
} as const;
export type Messages = typeof messages.en;
