"use client";
import { usePathname } from "next/navigation";
import { PublicNav, AppShell, AuthGuard } from "./nav";
import { Footer } from "./shared";

const APP_PATHS = [
  "/dashboard",
  "/study",
  "/practice",
  "/progress",
  "/settings",
  "/ai",
  "/admin",
];

export function Chrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isApp = APP_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );
  if (isApp) {
    return (
      <AuthGuard>
        <AppShell>{children}</AppShell>
      </AuthGuard>
    );
  }
  return (
    <>
      <PublicNav />
      {children}
      <Footer />
    </>
  );
}
