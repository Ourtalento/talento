"use client";

import Script from "next/script";
import { Globe2 } from "lucide-react";
import type { CSSProperties } from "react";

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

const switcherStyle: CSSProperties = {
  position: "fixed",
  right: "max(0.85rem, env(safe-area-inset-right, 0px))",
  bottom: "calc(4.65rem + env(safe-area-inset-bottom, 0px))",
  zIndex: 9998,
  display: "flex",
  alignItems: "center",
  gap: "0.4rem",
  maxWidth: "calc(100vw - 1.7rem)",
  minHeight: "2.55rem",
  padding: "0.35rem 0.45rem 0.35rem 0.55rem",
  border: "1px solid rgba(37, 37, 37, 0.14)",
  borderRadius: "9999px",
  background: "rgba(255, 251, 248, 0.96)",
  boxShadow: "0 10px 28px rgba(37, 37, 37, 0.16)",
  backdropFilter: "blur(14px)",
};

const iconStyle: CSSProperties = {
  display: "inline-flex",
  flex: "0 0 auto",
  alignItems: "center",
  justifyContent: "center",
  width: "1.75rem",
  height: "1.75rem",
  borderRadius: "9999px",
  background: "rgba(37, 37, 37, 0.08)",
  color: "#252525",
};

const labelStyle: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

const selectStyle: CSSProperties = {
  width: "10.25rem",
  maxWidth: "calc(100vw - 5rem)",
  minHeight: "1.85rem",
  margin: 0,
  padding: "0 1.65rem 0 0.65rem",
  border: 0,
  borderRadius: "9999px",
  background: "transparent",
  color: "#252525",
  fontFamily: "var(--font-body)",
  fontSize: "0.78rem",
  fontWeight: 800,
  outline: "none",
  cursor: "pointer",
};

const engineStyle: CSSProperties = {
  position: "fixed",
  left: "-9999px",
  bottom: 0,
  width: 1,
  height: 1,
  overflow: "hidden",
};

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
        style={switcherStyle}
        aria-label="Choose site language"
      >
        <span
          className="google-translate-switcher__icon"
          style={iconStyle}
          aria-hidden="true"
        >
          <Globe2 size={16} strokeWidth={2.4} />
        </span>
        <span className="google-translate-switcher__label" style={labelStyle}>
          Language
        </span>
        <select
          className="google-translate-switcher__select"
          style={selectStyle}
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

      <div
        id="google_translate_element"
        className="google-translate-engine"
        style={engineStyle}
      />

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
