import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    console.log("Route changed:", location.pathname);
    window.scrollTo(0, 0);
  }, [location]);

  return null;
}
