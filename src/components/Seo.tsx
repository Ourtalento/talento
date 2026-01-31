import { useLocation } from "react-router-dom";

const SITE = {
  name: "Talento",
  defaultTitle: "Talento | Live Intentionally, Grow Deliberately",
  defaultDescription:
    "Talento helps students rediscover identity, grow ethically, and live with purpose through clarity, structure, and intentional learning.",
  defaultImage: "/logo.svg",
};

type SeoProps = {
  title?: string;
  description?: string;
  image?: string;
  type?: "website" | "article";
};

export default function Seo({
  title,
  description,
  image,
  type = "website",
}: SeoProps) {
  const { pathname } = useLocation();
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const canonical = origin ? `${origin}${pathname}` : pathname;
  const resolvedTitle = title ? `${title} | ${SITE.name}` : SITE.defaultTitle;
  const resolvedDescription = description ?? SITE.defaultDescription;
  const imagePath = image ?? SITE.defaultImage;
  const imageUrl = origin && imagePath ? `${origin}${imagePath}` : undefined;
  const siteUrl = origin || canonical;

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: siteUrl,
    logo: imageUrl,
  };

  return (
    <>
      <title>{resolvedTitle}</title>
      <meta name="description" content={resolvedDescription} />
      <link rel="canonical" href={canonical} />

      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:title" content={resolvedTitle} />
      <meta property="og:description" content={resolvedDescription} />
      <meta property="og:type" content={type} />
      {imageUrl ? <meta property="og:image" content={imageUrl} /> : null}
      <meta property="og:url" content={canonical} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={resolvedTitle} />
      <meta name="twitter:description" content={resolvedDescription} />
      {imageUrl ? <meta name="twitter:image" content={imageUrl} /> : null}

      <script type="application/ld+json">
        {JSON.stringify(organizationJsonLd)}
      </script>
    </>
  );
}
