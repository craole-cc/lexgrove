import { COPY } from "@/typescript/lib/content/copy";

/** UI strings — sourced from content/site/en/shared/messages.toml via the copy generator. */
export const messages = { en: COPY.messages } as const;
export type Messages = typeof messages.en;
