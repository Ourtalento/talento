import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { isEuroCountry, isUsdCountry } from "./lib/programs";
import { USD_COOKIE } from "./lib/offers";

const SESSION_COOKIE = "talento_session";
const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET ?? "talento-dev-session-secret"
);

type SessionPayload = {
  role: "student" | "admin" | "coach" | "mentor" | "manager" | "support";
  email?: string;
  emailVerified?: boolean;
};

async function getSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

const ROLE_PAGES: Partial<Record<SessionPayload["role"], string[]>> = {
  mentor: ["/coach/calls", "/coach/my-profile"],
  manager: ["/coach/my-communities"],
  support: ["/coach/support"],
};

function homeFor(role: SessionPayload["role"]) {
  if (role === "admin") return "/silencekeepsitgoingtalentoprecious/dashboard";
  if (role === "coach") return "/coach";
  if (role === "mentor") return "/coach/calls";
  if (role === "manager") return "/coach/my-communities";
  if (role === "support") return "/coach/support";
  return "/dashboard";
}

// European visitors stay on the community model; the consulting offers are for Nigeria.
const REGION_COOKIE = "ot_region";
const CONSULTING_PAGES = ["/", "/audit", "/brand-sprint", "/brand-sprint/cohort-1", "/brand-build", "/growth-circle", "/start"];
// European countries outside the euro area that join the Spain / Europe community.
const OTHER_EUROPEAN_COUNTRIES = new Set(["GB", "CH", "NO", "SE", "DK", "IS", "PL", "CZ", "HU", "RO", "BG", "HR", "LI"]);

function isEuropeanVisitor(request: NextRequest) {
  const country = (request.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
  return Boolean(country) && (isEuroCountry(country) || OTHER_EUROPEAN_COUNTRIES.has(country));
}

/** "eu", "ng" or null. A ?region= override (from the Europe page footer) sticks for 30 days. */
function regionRoute(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (!CONSULTING_PAGES.includes(pathname)) return null;

  const override = searchParams.get("region");
  if (override === "ng" || override === "eu") {
    const url = request.nextUrl.clone();
    url.searchParams.delete("region");
    const response = NextResponse.redirect(url);
    response.cookies.set(REGION_COOKIE, override, { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax" });
    return response;
  }

  const region = request.cookies.get(REGION_COOKIE)?.value ?? (isEuropeanVisitor(request) ? "eu" : "ng");
  if (region !== "eu") return null;
  if (pathname === "/") return NextResponse.rewrite(new URL("/europe", request.url));
  return NextResponse.redirect(new URL("/", request.url));
}

/** Lets the marketing pages show dollar prices to visitors from dollar countries. */
function withCurrencyCookie(request: NextRequest, response: NextResponse) {
  const country = request.headers.get("x-vercel-ip-country");
  if (!country) return response; // local development: leave any test cookie alone
  if (isUsdCountry(country)) {
    response.cookies.set(USD_COOKIE, "1", { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax" });
  } else if (request.cookies.has(USD_COOKIE)) {
    response.cookies.delete(USD_COOKIE);
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const regional = regionRoute(request);
  if (regional) return regional;
  if (CONSULTING_PAGES.includes(request.nextUrl.pathname)) {
    return withCurrencyCookie(request, NextResponse.next());
  }

  const session = await getSession(request);
  const { pathname } = request.nextUrl;

  const studentProtectedRoutes = ["/dashboard", "/checkout", "/my-programme"];
  const adminProtectedRoutes = [
    "/admin/dashboard",
    "/silencekeepsitgoingtalentoprecious/dashboard",
  ];
  const studentAuthRoutes = [
    "/login",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/register",
  ];
  const adminAuthRoutes = [
    "/silencekeepsitgoingtalentoprecious/login",
    "/silencekeepsitgoingtalentoprecious/register",
  ];

  // Guest checkouts land on /checkout/complete without an account.
  const isGuestPage = pathname === "/checkout/complete";

  if (!isGuestPage && studentProtectedRoutes.some((route) => pathname.startsWith(route))) {
    if (!session) {
      // Remember where the student was going (e.g. /dashboard?renew=1 from a
      // renewal email) so login can send them straight back.
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== "student") {
      return NextResponse.redirect(new URL(homeFor(session.role), request.url));
    }

    if (!session.emailVerified) {
      const verifyUrl = new URL("/verify-email", request.url);
      if (session.email) verifyUrl.searchParams.set("email", session.email);
      return NextResponse.redirect(verifyUrl);
    }
  }

  if (adminProtectedRoutes.some((route) => pathname.startsWith(route))) {
    if (!session) {
      return NextResponse.redirect(
        new URL("/silencekeepsitgoingtalentoprecious/login", request.url)
      );
    }

    if (session.role !== "admin") {
      return NextResponse.redirect(new URL(homeFor(session.role), request.url));
    }
  }

  // Team portal: admins, coaches, mentors and community managers.
  if (pathname.startsWith("/coach") && pathname !== "/coach/login") {
    if (!session) {
      return NextResponse.redirect(new URL("/coach/login", request.url));
    }
    if (session.role === "student") {
      return NextResponse.redirect(new URL(homeFor(session.role), request.url));
    }
    // Mentors and community managers only have their own pages.
    const own = ROLE_PAGES[session.role];
    if (own && !own.some((page) => pathname === page || pathname.startsWith(`${page}/`))) {
      return NextResponse.redirect(new URL(homeFor(session.role), request.url));
    }
  }

  // "?ended" comes from the portal when the account behind the cookie is gone or
  // deactivated: show the form instead of bouncing back to the portal forever.
  // Admins and coaches land on /coach (which sends a stale cookie back here with
  // "?ended"); mentors and managers on their own page.
  if (pathname === "/coach/login" && !request.nextUrl.searchParams.has("ended") && session && session.role !== "student") {
    const home = session.role === "mentor" || session.role === "manager" || session.role === "support" ? homeFor(session.role) : "/coach";
    return NextResponse.redirect(new URL(home, request.url));
  }

  if (session?.role === "student" && studentAuthRoutes.includes(pathname)) {
    if (!session.emailVerified && pathname === "/verify-email") {
      return NextResponse.next();
    }

    const next = request.nextUrl.searchParams.get("next");
    const target =
      next && ["/dashboard", "/checkout", "/my-programme"].some((prefix) => next.startsWith(prefix))
        ? next
        : "/dashboard";
    return NextResponse.redirect(new URL(target, request.url));
  }

  if (session?.role === "admin" && adminAuthRoutes.includes(pathname)) {
    return NextResponse.redirect(
      new URL("/silencekeepsitgoingtalentoprecious/dashboard", request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/audit",
    "/brand-sprint",
    "/brand-sprint/cohort-1",
    "/brand-build",
    "/growth-circle",
    "/start",
    "/dashboard/:path*",
    "/checkout/:path*",
    "/checkout",
    "/my-programme",
    "/coach/:path*",
    "/coach",
    "/silencekeepsitgoingtalentoprecious/:path*",
    "/login",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/register",
  ],
};
