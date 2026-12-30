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

export function Chrome({
  children,
  buildRevision = "",
}: {
  children: React.ReactNode;
  buildRevision?: string;
}) {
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
      <Footer buildRevision={buildRevision} />
    </>
  );
}
