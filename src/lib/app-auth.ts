import { SUSPENDED_MESSAGE, sessionStillValid, touchLastSeen } from "./account-security";
import crypto from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { connectToDatabase } from "./db";
import { hashToken } from "./otp";
import { getSession, type SessionPayload } from "./session";
import { toSessionUser } from "./users";
import { AppRefreshToken } from "../models/AppRefreshToken";
import { User } from "../models/User";

/**
 * Sign-in for the mobile app. The website keeps its cookie; the app sends
 * `Authorization: Bearer <access token>` instead. Both carry the same session
 * payload and are signed with the same secret.
 */

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 60;
const ACCESS_TOKEN_TYPE = "app_access";

const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET ?? "talento-dev-session-secret"
);

/** A failure the app API answers with its own status code, such as 401. */
export class AppApiError extends Error {
  constructor(
    message: string,
    public status = 400,
    public details?: unknown
  ) {
    super(message);
  }
}

export type AppTokens = {
  accessToken: string;
  refreshToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
};

type TokenUser = Parameters<typeof toSessionUser>[0];

export async function signAccessToken(payload: SessionPayload) {
  return new SignJWT({ ...payload, typ: ACCESS_TOKEN_TYPE })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secret);
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, secret);
  if (payload.typ !== ACCESS_TOKEN_TYPE) throw new Error("Not an app access token.");
  return payload as unknown as SessionPayload;
}

function newRefreshToken() {
  return crypto.randomBytes(48).toString("base64url");
}

function refreshExpiry() {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

/** Starts an app sign-in: a short-lived access token and a long-lived refresh token. */
export async function issueAppTokens(user: TokenUser, device = ""): Promise<AppTokens> {
  const refreshToken = newRefreshToken();
  await AppRefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: refreshExpiry(),
    device: device.slice(0, 120),
  });

  return {
    accessToken: await signAccessToken(toSessionUser(user)),
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  };
}

/** Swaps a refresh token for new tokens. The old refresh token stops working. */
export async function rotateRefreshToken(refreshToken: string): Promise<AppTokens> {
  await connectToDatabase();
  const record = await AppRefreshToken.findOne({ tokenHash: hashToken(refreshToken) });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new AppApiError("Your session has ended. Log in again.", 401);
  }

  // A token that was already swapped is being replayed: someone copied it.
  // End every app sign-in of this user so the copy is useless.
  if (record.revokedAt) {
    await AppRefreshToken.updateMany({ userId: record.userId, revokedAt: null }, { revokedAt: new Date() });
    throw new AppApiError("Your session has ended. Log in again.", 401);
  }

  const user = await User.findById(record.userId);
  if (!user || user.deletedAt || user.suspendedAt) {
    throw new AppApiError("Your session has ended. Log in again.", 401);
  }

  const next = newRefreshToken();
  const nextHash = hashToken(next);

  // Only one request can swap a given token, even if two arrive together.
  const swapped = await AppRefreshToken.findOneAndUpdate(
    { _id: record._id, revokedAt: null },
    { revokedAt: new Date(), replacedBy: nextHash }
  );
  if (!swapped) throw new AppApiError("Your session has ended. Log in again.", 401);

  await AppRefreshToken.create({
    userId: user._id,
    tokenHash: nextHash,
    expiresAt: refreshExpiry(),
    device: record.device,
  });

  return {
    accessToken: await signAccessToken(toSessionUser(user.toObject())),
    refreshToken: next,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  };
}

export async function revokeRefreshToken(refreshToken: string) {
  await connectToDatabase();
  await AppRefreshToken.updateOne(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { revokedAt: new Date() }
  );
}

export async function revokeAllAppSessions(userId: unknown) {
  await connectToDatabase();
  await AppRefreshToken.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });
}

/** The session from the app's bearer token, or else from the website's cookie. */
export async function getRequestSession(request: Request): Promise<SessionPayload | null> {
  const header = request.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) {
    try {
      return await verifyAccessToken(header.slice(7).trim());
    } catch {
      return null;
    }
  }
  return getSession();
}

/** The signed-in user's document, or a 401 the app understands. */
export async function requireAppUser(request: Request) {
  const session = await getRequestSession(request);
  if (!session) throw new AppApiError("Log in to continue.", 401);

  await connectToDatabase();
  const user = await User.findById(session.userId);
  if (!user || user.deletedAt) throw new AppApiError("Log in to continue.", 401);
  if (user.suspendedAt) throw new AppApiError(SUSPENDED_MESSAGE, 401);
  if (!sessionStillValid(user, (session as { iat?: number }).iat)) throw new AppApiError("Your session has ended. Log in again.", 401);
  await touchLastSeen(user);
  return user;
}
