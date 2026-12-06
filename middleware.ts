import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "talento_session";
const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET ?? "talento-dev-session-secret"
);

type SessionPayload = {
  role: "student" | "admin" | "coach";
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

function homeFor(role: SessionPayload["role"]) {
  if (role === "admin") return "/silencekeepsitgoingtalentoprecious/dashboard";
  if (role === "coach") return "/coach";
  return "/dashboard";
}

export async function middleware(request: NextRequest) {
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

  if (studentProtectedRoutes.some((route) => pathname.startsWith(route))) {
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

  // Coach portal: coaches and admins only.
  if (pathname.startsWith("/coach") && pathname !== "/coach/login") {
    if (!session) {
      return NextResponse.redirect(new URL("/coach/login", request.url));
    }
    if (session.role !== "coach" && session.role !== "admin") {
      return NextResponse.redirect(new URL(homeFor(session.role), request.url));
    }
  }

  if (pathname === "/coach/login" && (session?.role === "coach" || session?.role === "admin")) {
    return NextResponse.redirect(new URL("/coach", request.url));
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
