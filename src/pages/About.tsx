import AboutHeroSection from "../components/About/AboutHeroSection";
import AboutPillarsSection from "../components/About/AboutPillarSection";
import AboutStatementSection from "../components/About/AboutStatementSection";
import WhyTalentoExists from "../components/About/WhyTalentoExists";
import AboutWhoForSection from "../components/About/AboutWhoForSection";
import Seo from "../components/Seo";
import FaqSection from "../components/Home/FaqSection";
import ContactSection from "../components/About/ContactSection";

export default function About() {
  return (
    <div className="p-6">
      <Seo
        title="About"
        description="Learn about Talento's mission to help students grow consciously, build character, and live intentionally."
      />
      <AboutHeroSection />
      <WhyTalentoExists />
      <AboutPillarsSection />
      <AboutWhoForSection />
      <AboutStatementSection />
      <FaqSection />
      <ContactSection />
    </div>
  );
}
