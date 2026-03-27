// src/pages/HomePage.tsx
import Seo from "../components/Seo";
import HeroSection from "../components/Home/HeroSection";
import PillarSection from "../components/Home/PillarSection";
import WhyJoinSection from "../components/Home/WHyJoinSection";
import WhoForSection from "../components/Home/WhoForSection";
import FutureSection from "../components/Home/FutureSection";
import HowItWorksSection from "../components/Home/HowItWorksSection";
import ProgramsSection from "../components/Home/ProgramsSection";
import EventsSliderSection from "../components/Home/EventsSliderSection";
import FaqSection from "../components/Home/FaqSection";
import ContactSection from "../components/About/ContactSection";

export default function HomePage() {
  return (
    <div>
      <Seo
        title="Live Intentionally, Grow Deliberately"
        description="Talento helps students rediscover identity, grow ethically, and live with purpose through clarity, structure, and intentional learning."
      />
      <HeroSection />
      <PillarSection />
      <WhyJoinSection />
      <WhoForSection />
      <FutureSection />
      <HowItWorksSection />
      <ProgramsSection />
      <EventsSliderSection />
      <FaqSection />
      <ContactSection/>
    </div>
  );
}
