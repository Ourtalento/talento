/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_EMAILJS_SERVICE_ID:
      process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ??
      process.env.VITE_EMAILJS_SERVICE_ID,
    NEXT_PUBLIC_EMAILJS_TEMPLATE_ID:
      process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ??
      process.env.VITE_EMAILJS_TEMPLATE_ID,
    NEXT_PUBLIC_EMAILJS_REGISTRATION_TEMPLATE_ID:
      process.env.NEXT_PUBLIC_EMAILJS_REGISTRATION_TEMPLATE_ID ??
      process.env.VITE_EMAILJS_REGISTRATION_TEMPLATE_ID,
    NEXT_PUBLIC_EMAILJS_CONTACT_TEMPLATE_ID:
      process.env.NEXT_PUBLIC_EMAILJS_CONTACT_TEMPLATE_ID ??
      process.env.VITE_EMAILJS_CONTACT_TEMPLATE_ID,
    NEXT_PUBLIC_EMAILJS_PUBLIC_KEY:
      process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ??
      process.env.VITE_EMAILJS_PUBLIC_KEY,
  },
};

// The mobile app API is called with a bearer token, never cookies, so any
// origin may call it. This only matters for the app's web preview: phones
// don't apply CORS.
const APP_API_CORS = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Access-Control-Allow-Methods", value: "GET, POST, PATCH, DELETE, OPTIONS" },
  { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type" },
  { key: "Access-Control-Max-Age", value: "86400" },
];

nextConfig.headers = async () => [{ source: "/api/app/:path*", headers: APP_API_CORS }];

if (process.env.BUNNY_STATIC_EXPORT === "true") {
  delete nextConfig.headers;
  nextConfig.output = "export";
  nextConfig.images = { unoptimized: true };
  nextConfig.trailingSlash = true;
}

export default nextConfig;
