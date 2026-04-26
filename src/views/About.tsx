import AboutHeroSection from "../components/About/AboutHeroSection";
import AboutStatementSection from "../components/About/AboutStatementSection";
import FaqSection from "../components/Home/FaqSection";
import ContactSection from "../components/About/ContactSection";
import WhoForSection from "../components/Home/WhoForSection";
import AboutAudienceFitSection from "../components/About/AboutAudienceFitSection";
import AboutFounderSection from "../components/About/AboutFounderSection";

export default function About() {
  return (
    <div className="p-6">
      <AboutHeroSection />
      <WhoForSection />
      <AboutAudienceFitSection />
      <AboutFounderSection />
      {/* <AboutPillarsSection /> */}
      {/* <AboutWhoForSection /> */}
      <AboutStatementSection />
      <FaqSection />
      <ContactSection />
    </div>
  );
}
