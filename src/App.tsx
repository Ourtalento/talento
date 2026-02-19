// src/App.tsx
import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

import HomePage from "./pages/HomePage";
import About from "./pages/About";
import Resources from "./pages/Resources";
import RegistrationPage from "./pages/RegistrationPage";
import ScrollToTop from "./components/ScrollToTop";

function MainLayout() {
  return (
    <div className="min-h-screen bg-white-soft text-primary flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function RootLayout() {
  return (
    <>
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
        </Route>
        <Route path="/register" element={<RegistrationPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
