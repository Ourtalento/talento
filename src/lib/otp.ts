import crypto from "node:crypto";

export function generateOtp(length = 6) {
  const digits = "0123456789";
  let otp = "";

  for (let index = 0; index < length; index += 1) {
    otp += digits[Math.floor(Math.random() * digits.length)];
  }

  return otp;
}

export function hashToken(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function getOtpExpiry(minutes = 10) {
  return new Date(Date.now() + minutes * 60 * 1000);
}

export function isOtpValid(code: string, hashedCode?: string | null) {
  if (!hashedCode) return false;
  return hashToken(code) === hashedCode;
}
