// src/components/Navbar.tsx
import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

type NavItem = { label: string; to: string; end?: boolean };

const NAV_ITEMS: NavItem[] = [
  { label: "Home", to: "/", end: true },
  { label: "About Us", to: "/about" },
  { label: "Resources", to: "/resources" },
  { label: "Events", to: "/events" },
];

export default function Navbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  return (
    <header className="sticky top-0 z-50">
      <div className="mx-auto max-w-6xl px-4">
        <div
          className={[
            "mt-8 mb-2 rounded-none sm:rounded-md",
            "border border-b-4 border-r-4 border-navbar-border",
            "bg-white/55 backdrop-blur-md",
            "shadow-[0_10px_30px_rgba(0,0,0,0.06)]",
            "transition-all",
            scrolled ? "translate-y-0" : "translate-y-0",
          ].join(" ")}
        >
          {/* Desktop: 3 columns (logo | centered links | CTA) */}
          <div className="grid grid-cols-2 items-center gap-3 px-4 py-3 md:grid-cols-[auto_1fr_auto]">
            {/* Left */}
            <div className="flex items-center">
              <NavLink to="/" className="flex items-center gap-2">
                <img src="/logo.svg" alt="Talento" className="h-7 w-auto" />
              </NavLink>
            </div>

            {/* Center (desktop only) */}
            <div className="hidden min-w-0 md:flex justify-center">
              <div className="relative flex w-max items-center gap-2 bg-white-soft px-2 py-2">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className="relative shrink-0 whitespace-nowrap px-5 py-2 text-sm font-semibold text-primary"
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="navActivePill"
                            className="absolute inset-0 bg-primary"
                            transition={{
                              type: "spring",
                              stiffness: 520,
                              damping: 40,
                            }}
                          />
                        )}
                        <span
                          className={[
                            "relative z-10 whitespace-nowrap transition-colors",
                            isActive ? "text-white" : "text-primary",
                          ].join(" ")}
                        >
                          {item.label}
                        </span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center justify-end gap-3">
              {/* Desktop CTA */}
              <NavLink
                to="/"
                className="hidden md:inline-flex items-center gap-2 bg-primary px-5 py-3 text-sm font-semibold text-white"
              >
                Send us an email
                <img src="/text-icon.svg" alt="" className="h-4 w-4" />
              </NavLink>

              {/* Mobile hamburger */}
              <button
                type="button"
                className="md:hidden inline-flex h-10 w-10 items-center justify-center border border-navbar-border bg-white/60 backdrop-blur-md"
                onClick={() => setOpen((v) => !v)}
                aria-label="Open menu"
                aria-expanded={open}
              >
                <div className="flex flex-col gap-1.5">
                  <span
                    className={[
                      "block h-0.5 w-5 bg-primary transition-transform",
                      open ? "translate-y-2 rotate-45" : "",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "block h-0.5 w-5 bg-primary transition-opacity",
                      open ? "opacity-0" : "opacity-100",
                    ].join(" ")}
                  />
                  <span
                    className={[
                      "block h-0.5 w-5 bg-primary transition-transform",
                      open ? "-translate-y-2 -rotate-45" : "",
                    ].join(" ")}
                  />
                </div>
              </button>
            </div>
          </div>

          {/* Mobile dropdown */}
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="md:hidden overflow-hidden border-t border-navbar-border"
              >
                <div className="px-4 py-3">
                  <div className="flex flex-col gap-2 bg-navbar-ash p-2">
                    {NAV_ITEMS.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className="relative px-4 py-3 text-sm font-semibold"
                      >
                        {({ isActive }) => (
                          <div className="relative">
                            {isActive && (
                              <motion.span
                                layoutId="navActivePillMobile"
                                className="absolute inset-0 bg-primary py-3"
                                transition={{
                                  type: "spring",
                                  stiffness: 520,
                                  damping: 40,
                                }}
                              />
                            )}
                            <span
                              className={[
                                "relative z-10 pt-4 ml-4",
                                isActive ? "text-white" : "",
                              ].join(" ")}
                            >
                              {item.label}
                            </span>
                          </div>
                        )}
                      </NavLink>
                    ))}
                  </div>

                  <NavLink
                    to="/"
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-semibold text-white"
                  >
                    Send us an email
                    <img src="/text-icon.svg" alt="" className="h-4 w-4" />
                  </NavLink>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-2" />
      </div>
    </header>
  );
}
