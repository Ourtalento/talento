"use client";

import Script from "next/script";
import { Globe2 } from "lucide-react";

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate?: {
        TranslateElement: new (
          options: {
            pageLanguage: string;
            includedLanguages?: string;
            layout?: unknown;
            autoDisplay?: boolean;
          },
          elementId: string,
        ) => void;
      };
    };
  }
}

const LANGUAGES = [
  { code: "en", label: "English (Original)" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
  { code: "pt", label: "Portuguese" },
  { code: "ar", label: "Arabic" },
  { code: "sw", label: "Swahili" },
  { code: "ha", label: "Hausa" },
  { code: "yo", label: "Yoruba" },
  { code: "ig", label: "Igbo" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "zh-CN", label: "Chinese" },
  { code: "hi", label: "Hindi" },
] as const;

const INCLUDED_LANGUAGES = LANGUAGES.map((language) => language.code).join(",");

function clearGoogleTranslateCookie() {
  const expires = "Thu, 01 Jan 1970 00:00:00 GMT";
  const hostname = window.location.hostname;
  const domains = new Set<string>([hostname]);
  const paths = ["/", window.location.pathname];

  if (hostname.includes(".")) {
    domains.add(`.${hostname}`);

    const parts = hostname.split(".");
    if (parts.length > 2) {
      domains.add(`.${parts.slice(-2).join(".")}`);
    }
  }

  paths.forEach((path) => {
    document.cookie = `googtrans=; expires=${expires}; path=${path}`;

    domains.forEach((domain) => {
      document.cookie = `googtrans=; expires=${expires}; path=${path}; domain=${domain}`;
    });
  });

  try {
    localStorage.removeItem("googtrans");
    sessionStorage.removeItem("googtrans");
  } catch {
    // Storage can be unavailable in strict privacy modes.
  }
}

function setGoogleTranslateCookie(language: string) {
  if (language === "en") {
    clearGoogleTranslateCookie();
    return;
  }

  const value = `/en/${language}`;
  const expires = new Date();
  expires.setFullYear(expires.getFullYear() + 1);

  const cookie = `googtrans=${value}; expires=${expires.toUTCString()}; path=/`;
  document.cookie = cookie;

  if (window.location.hostname.includes(".")) {
    document.cookie = `${cookie}; domain=.${window.location.hostname}`;
  }
}

export default function GoogleTranslateSwitcher() {
  function handleLanguageChange(language: string) {
    setGoogleTranslateCookie(language);
    window.location.reload();
  }

  return (
    <>
      <div
        className="google-translate-switcher"
        aria-label="Choose site language"
      >
        <span className="google-translate-switcher__icon" aria-hidden="true">
          <Globe2 size={16} strokeWidth={2.4} />
        </span>
        <span className="google-translate-switcher__label">Language</span>
        <select
          className="google-translate-switcher__select"
          defaultValue=""
          onChange={(event) => handleLanguageChange(event.target.value)}
          aria-label="Choose site language"
        >
          <option value="" disabled>
            Choose language
          </option>
          {LANGUAGES.map((language) => (
            <option key={language.code} value={language.code}>
              {language.label}
            </option>
          ))}
        </select>
      </div>

      <div id="google_translate_element" className="google-translate-engine" />

      <Script id="google-translate-init" strategy="afterInteractive">
        {`
          window.googleTranslateElementInit = function () {
            if (!window.google || !window.google.translate) return;

            new window.google.translate.TranslateElement(
              {
                pageLanguage: "en",
                includedLanguages: "${INCLUDED_LANGUAGES}",
                autoDisplay: false
              },
              "google_translate_element"
            );
          };
        `}
      </Script>
      <Script
        src="//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"
        strategy="afterInteractive"
      />
    </>
  );
}
