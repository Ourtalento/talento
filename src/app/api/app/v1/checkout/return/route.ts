export const dynamic = "force-dynamic";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Same rule as checkout: only the app's own links, never another website. */
function appLink(app: string | null, reference: string) {
  const fallback = "ourtalento://payment-complete";
  const safe =
    app && (/^(ourtalento|exps?):\/\//i.test(app) ||
      (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(app)))
      ? app
      : fallback;
  const url = new URL(safe);
  url.searchParams.set("reference", reference);
  return url.toString();
}

/**
 * Paystack's callback for app payments. Sends the person straight back into
 * the app, which then checks the order. Also shows a button in case the phone
 * doesn't follow the redirect by itself.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const reference = (params.get("reference") ?? params.get("trxref") ?? "").slice(0, 120);
  const link = appLink(params.get("app"), reference);
  const href = escapeHtml(link);

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Back to Ourtalento</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0b;color:#fff;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
a{display:inline-block;margin-top:16px;padding:14px 28px;border-radius:999px;background:#f0a04b;color:#141414;font-weight:600;text-decoration:none}</style>
</head><body><main><h1 style="font-size:22px;margin:0 0 8px">Payment received</h1>
<p style="margin:0;color:#bbb">Taking you back to the Ourtalento app…</p>
<a href="${href}">Return to the app</a></main>
<script>location.replace(${JSON.stringify(link).replace(/</g, "\\u003c")});</script>
</body></html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
