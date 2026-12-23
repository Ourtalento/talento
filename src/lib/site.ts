export const SITE = {
  name: "Ourtalento",
  // The address search engines should treat as the real one (ourtalento.com redirects here).
  url: "https://www.ourtalento.com",
  title: "Ourtalento | Personal Brand Consulting & Coaching",
  tagline: "It is impossible for you not to be great.",
  description:
    "Ourtalento makes it impossible for talented young people to not be great. Through personal brand consulting, the T.R.U.E. Method™ and accountability, we build identity, influence and value around your talent.",
  founder: "Precious Evans",
};

/**
 * Structured data that tells search engines the site's name is "Ourtalento"
 * (not "Talento") and what the business does.
 */
export function getSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE.url}/#website`,
        name: SITE.name,
        alternateName: ["Our Talento", "ourtalento.com"],
        url: `${SITE.url}/`,
        publisher: { "@id": `${SITE.url}/#organization` },
      },
      {
        "@type": "ProfessionalService",
        "@id": `${SITE.url}/#organization`,
        name: SITE.name,
        url: `${SITE.url}/`,
        logo: `${SITE.url}/brand/ourtalento-icon-512.png`,
        image: `${SITE.url}/opengraph-image`,
        description: SITE.description,
        slogan: SITE.tagline,
        founder: { "@type": "Person", name: SITE.founder, url: "https://preciousevans.com" },
        areaServed: ["Nigeria", "Spain", "Europe"],
        email: "contact@ourtalento.com",
        sameAs: ["https://preciousevans.com"],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Personal brand consulting and coaching",
          itemListElement: [
            { "@type": "Offer", name: "Brand Audit", price: 24700, priceCurrency: "NGN", url: `${SITE.url}/audit` },
            { "@type": "Offer", name: "Brand Build", price: 463000, priceCurrency: "NGN", url: `${SITE.url}/brand-build` },
            { "@type": "Offer", name: "Growth Circle", price: 4800, priceCurrency: "NGN", url: `${SITE.url}/growth-circle` },
          ],
        },
      },
    ],
  };
}

/**
 * Store listings for the Ourtalento app. Leave a link as null until that
 * listing is live: its badge then shows "Coming soon" instead of linking.
 */
export const APP_LINKS: { appStore: string | null; playStore: string | null } = {
  appStore: null,
  playStore: null,
};

/** Where privacy and data requests go. */
export const PRIVACY_EMAIL = "support@ourtalento.com";
