import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";

export type SessionRole = "student" | "admin" | "coach" | "mentor" | "manager" | "support";

export type SessionPayload = {
  userId: string;
  role: SessionRole;
  email: string;
  emailVerified: boolean;
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
};

const COOKIE_NAME = "talento_session";
const SESSION_TTL = 60 * 60 * 24 * 7;
const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET ?? "talento-dev-session-secret"
);

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL}s`)
    .sign(secret);
}

export async function verifySession(token: string) {
  const { payload } = await jwtVerify(token, secret);
  return payload as unknown as SessionPayload;
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    return await verifySession(token);
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSession(payload);
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
