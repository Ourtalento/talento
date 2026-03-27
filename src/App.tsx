// src/App.tsx
import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

import HomePage from "./pages/HomePage";
import About from "./pages/About";
import Resources from "./pages/Resources";
import Events from "./pages/Events";
import RegistrationPage from "./pages/RegistrationPage";
import ScrollToTop from "./components/ScrollToTop";

function MainLayout() {
  const location = useLocation();
  const showLineBackground = ["/", "/about", "/resources", "/events"].includes(
    location.pathname
  );

  return (
    <div className="relative isolate min-h-screen bg-white-soft text-primary">
      {showLineBackground && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-70"
          style={{
            backgroundImage: "url(/homebg.svg)",
            backgroundRepeat: "repeat",
            backgroundSize: "auto",
          }}
        />
      )}

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}

function RootLayout() {
  return (
    <>
      <Toaster position="top-right" />
      <ScrollToTop />
      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        {" "}
        {/* GLOBAL WRAPPER */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<About />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/events" element={<Events />} />
        </Route>
        <Route path="/register" element={<RegistrationPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
