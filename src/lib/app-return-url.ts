/**
 * The app's own link to come back to: ourtalento://… in a store build, exp://…
 * in Expo Go, or the local web preview. Anything else falls back to ourtalento://.
 */
export function safeAppReturnUrl(value: unknown) {
  const url = typeof value === "string" ? value.trim() : "";
  if (/^(ourtalento|exps?):\/\//i.test(url)) return url;
  if (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) return url;
  return "ourtalento://payment-complete";
}
