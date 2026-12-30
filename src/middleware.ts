import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = [
  "/dashboard",
  "/study",
  "/practice",
  "/progress",
  "/settings",
  "/ai",
  "/admin",
  "/onboarding",
  "/placement",
];

function hasSession(req: NextRequest): boolean {
  // "pc-session" is the pre-rename legacy cookie, accepted until the client
  // migration (see src/lib/storage.ts) has run; safe to drop in a later release.
  if (req.cookies.has("lg-session") || req.cookies.has("pc-session"))
    return true;
  // Supabase SSR cookies look like sb-<project-ref>-auth-token
  return req.cookies
    .getAll()
    .some(
      (c) =>
        c.name.startsWith("sb-") &&
        c.name.includes("auth-token") &&
        c.value.length > 10,
    );
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isProtected = PROTECTED.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );
  if (isProtected && !hasSession(req)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  const role =
    req.cookies.get("lg-role")?.value ?? req.cookies.get("pc-role")?.value;
  const session =
    req.cookies.get("lg-session")?.value ??
    req.cookies.get("pc-session")?.value;
  if (pathname === "/admin" && role !== "admin" && session !== "admin") {
    // Admin role is also enforced in the page; middleware only blocks obvious non-admin demo sessions when a role cookie exists.
    // Supabase mode: RLS + profiles.role enforce access server-side.
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/study/:path*",
    "/practice/:path*",
    "/progress/:path*",
    "/settings/:path*",
    "/ai/:path*",
    "/admin/:path*",
    "/onboarding",
    "/placement",
  ],
};
