"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { ChevronDown, Globe2, X } from "lucide-react";
import { useEffect, useState } from "react";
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
  bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
  zIndex: 9998,
  display: "flex",
  alignItems: "center",
  gap: "0.55rem",
};

const triggerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: "2.85rem",
  height: "2.85rem",
  border: "1px solid rgba(245,243,238, 0.14)",
  borderRadius: "9999px",
  background: "rgba(16, 16, 16, 0.96)",
  boxShadow: "0 10px 28px rgba(0,0,0, 0.5)",
  backdropFilter: "blur(14px)",
  color: "#F5F3EE",
  cursor: "pointer",
};

const panelStyle: CSSProperties = {
  position: "absolute",
  right: 0,
  bottom: "3.45rem",
  display: "grid",
  gap: "0.55rem",
  width: "min(15.5rem, calc(100vw - 1.7rem))",
  padding: "0.75rem",
  border: "1px solid rgba(245,243,238, 0.14)",
  borderRadius: "1rem",
  background: "rgba(16, 16, 16, 0.98)",
  boxShadow: "0 18px 45px rgba(0,0,0, 0.6)",
  backdropFilter: "blur(16px)",
};

const panelHeaderStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.75rem",
};

const panelTitleStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45rem",
  color: "#F5F3EE",
  fontSize: "0.78rem",
  fontWeight: 900,
};

const closeButtonStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "1.75rem",
  height: "1.75rem",
  border: 0,
  borderRadius: "9999px",
  background: "rgba(245,243,238, 0.08)",
  color: "#F5F3EE",
  cursor: "pointer",
};

const labelStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: "2.25rem",
  padding: "0 0.8rem",
  border: "1px solid rgba(245,243,238, 0.12)",
  borderRadius: "9999px",
  background: "rgba(16, 16, 16, 0.96)",
  boxShadow: "0 8px 22px rgba(0,0,0, 0.45)",
  backdropFilter: "blur(14px)",
  color: "#F5F3EE",
  fontSize: "0.72rem",
  fontWeight: 900,
  letterSpacing: "0.01em",
  whiteSpace: "nowrap",
};

const selectStyle: CSSProperties = {
  width: "100%",
  minHeight: "2.45rem",
  margin: 0,
  padding: "0 2rem 0 0.8rem",
  border: "1px solid rgba(245,243,238, 0.14)",
  borderRadius: "0.75rem",
  background: "#151515",
  color: "#F5F3EE",
  fontFamily: "var(--font-body)",
  fontSize: "0.85rem",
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
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [attention, setAttention] = useState(false);

  useEffect(() => {
    let animationTimer: number | undefined;

    const interval = window.setInterval(() => {
      if (open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      setAttention(true);
      animationTimer = window.setTimeout(() => setAttention(false), 1100);
    }, 10_000);

    return () => {
      window.clearInterval(interval);
      if (animationTimer) window.clearTimeout(animationTimer);
    };
  }, [open]);

  function handleLanguageChange(language: string) {
    setGoogleTranslateCookie(language);
    window.location.reload();
  }

  // The team's dashboards are in English and the button covers their menus.
  if (pathname.startsWith("/coach") || pathname.startsWith("/silencekeepsitgoingtalentoprecious")) return null;

  return (
    <>
      <div
        className="google-translate-switcher"
        style={switcherStyle}
        aria-label="Choose site language"
      >
        {open ? (
          <div className="google-translate-switcher__panel" style={panelStyle}>
            <div style={panelHeaderStyle}>
              <span style={panelTitleStyle}>
                <Globe2 size={15} strokeWidth={2.4} aria-hidden="true" />
                Language
              </span>
              <button
                type="button"
                style={closeButtonStyle}
                onClick={() => setOpen(false)}
                aria-label="Close language selector"
              >
                <X size={15} strokeWidth={2.5} />
              </button>
            </div>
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
        ) : null}

        <span
          className="google-translate-switcher__prompt"
          style={labelStyle}
        >
          Select language
        </span>

        <button
          type="button"
          className={[
            "google-translate-switcher__trigger",
            attention ? "google-translate-switcher__trigger--attention" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{
            ...triggerStyle,
            animation: attention
              ? "talento-language-nudge 1.25s cubic-bezier(0.2, 0.8, 0.2, 1)"
              : "none",
          }}
          onClick={() => setOpen((current) => !current)}
          aria-label={open ? "Close language selector" : "Open language selector"}
          aria-expanded={open}
        >
          {open ? (
            <ChevronDown size={19} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Globe2 size={18} strokeWidth={2.4} aria-hidden="true" />
          )}
        </button>

      </div>

      <style>{`
        @keyframes talento-language-nudge {
          0%, 100% {
            transform: translateY(0) rotate(0deg) scale(1);
            box-shadow: 0 10px 28px rgba(0,0,0, 0.5);
          }
          18% {
            transform: translateY(-7px) rotate(-8deg) scale(1.13);
            box-shadow: 0 14px 34px rgba(0,0,0, 0.6);
          }
          36% {
            transform: translateY(1px) rotate(7deg) scale(1.08);
          }
          54% {
            transform: translateY(-5px) rotate(-5deg) scale(1.11);
          }
          72% {
            transform: translateY(0) rotate(4deg) scale(1.06);
          }
          88% {
            transform: translateY(-2px) rotate(-2deg) scale(1.03);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .google-translate-switcher__trigger {
            animation: none !important;
          }
        }
      `}</style>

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
