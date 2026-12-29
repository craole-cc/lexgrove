export const FEATURES = {
  billing: process.env.NEXT_PUBLIC_ENABLE_BILLING === "true",
  ai: process.env.NEXT_PUBLIC_ENABLE_AI !== "false",
};
