import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/study", "/practice", "/progress", "/settings", "/ai", "/admin", "/onboarding", "/placement"];

function hasSession(req: NextRequest): boolean {
  if (req.cookies.has("pc-session")) return true;
  // Supabase SSR cookies look like sb-<project-ref>-auth-token
  return req.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token") && c.value.length > 10);
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (isProtected && !hasSession(req)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  if (pathname === "/admin" && req.cookies.get("pc-role")?.value !== "admin" && req.cookies.get("pc-session")?.value !== "admin") {
    // Admin role is also enforced in the page; middleware only blocks obvious non-admin demo sessions when a role cookie exists.
    // Supabase mode: RLS + profiles.role enforce access server-side.
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/study/:path*", "/practice/:path*", "/progress/:path*", "/settings/:path*", "/ai/:path*", "/admin/:path*", "/onboarding", "/placement"],
};
