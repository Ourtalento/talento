import { useNavigate } from "react-router-dom";

// src/components/Footer.tsx
export default function Footer() {
     const navigate = useNavigate();
  return (
    <footer className="mt-10 border-t border-[rgba(76,76,76,0.25)] bg-white-soft">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <img src="/logo.svg" alt="Talento" className="h-7 w-auto" />

            <button
              onClick={() => navigate("/register")}
              className="bg-primary px-8 py-4 text-sm font-semibold text-white"
            >
              Apply to Join Talento
            </button>
          </div>

          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <p className="text-sm text-[rgba(37,37,37,0.7)]">
              Copyright © 2026 Talento | All Rights Reserved
            </p>

            <div className="flex items-center gap-6">
              <a
                href="#"
                aria-label="X"
                className="opacity-80 hover:opacity-100"
              >
                <img src="/x.svg" alt="" className="h-5 w-5" />
              </a>
              <a
                href="#"
                aria-label="Instagram"
                className="opacity-80 hover:opacity-100"
              >
                <img src="/smiley.png" alt="" className="h-5 w-5" />
              </a>
              <a
                href="#"
                aria-label="LinkedIn"
                className="opacity-80 hover:opacity-100"
              >
                <img src="/ln.svg" alt="" className="h-5 w-5" />
              </a>
              <a
                href="#"
                aria-label="YouTube"
                className="opacity-80 hover:opacity-100"
              >
                <img src="/yt.svg" alt="" className="h-5 w-5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
