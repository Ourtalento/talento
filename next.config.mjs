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

if (process.env.BUNNY_STATIC_EXPORT === "true") {
  nextConfig.output = "export";
  nextConfig.images = { unoptimized: true };
  nextConfig.trailingSlash = true;
}

export default nextConfig;
