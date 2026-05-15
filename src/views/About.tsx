import AboutHeroSection from "../components/About/AboutHeroSection";
import AboutStatementSection from "../components/About/AboutStatementSection";
import FaqSection from "../components/Home/FaqSection";
import ContactSection from "../components/About/ContactSection";
import AboutFounderSection from "../components/About/AboutFounderSection";
import InsideTalento from "../components/About/InsideTalento";

export default function About() {
  return (
    <div className="">
      <AboutHeroSection />
      <InsideTalento />
      {/* <AboutAudienceFitSection /> */}
      <AboutFounderSection />
      {/* <AboutPillarsSection /> */}
      {/* <AboutWhoForSection /> */}
      <AboutStatementSection />
      <FaqSection />
      <ContactSection />
    </div>
  );
}
