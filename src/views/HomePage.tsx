// src/views/HomePage.tsx
import HeroSection from "../components/Home/HeroSection";
import PillarSection from "../components/Home/PillarSection";
import WhyJoinSection from "../components/Home/WHyJoinSection";
import WhoForSection from "../components/Home/WhoForSection";
// import FutureSection from "../components/Home/FutureSection";
import HowItWorksSection from "../components/Home/HowItWorksSection";
import ProgramsSection from "../components/Home/ProgramsSection";
import TestimonialsSection from "../components/Home/TestimonialsSection";
import EventsSliderSection from "../components/Home/EventsSliderSection";
import CommunitySliderSection from "../components/Home/CommunitySliderSection";
import FaqSection from "../components/Home/FaqSection";
import ContactSection from "../components/About/ContactSection";

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <PillarSection />
      <WhyJoinSection />
      <WhoForSection />
      {/* <FutureSection /> */}
      <HowItWorksSection />
      <ProgramsSection />
      <CommunitySliderSection />
      <TestimonialsSection />
      <EventsSliderSection />
      <FaqSection />
      <ContactSection />
    </div>
  );
}
