// src/pages/HomePage.tsx
import HeroSection from "../components/Home/HeroSection";
import PillarSection from "../components/Home/PillarSection";
import WhyJoinSection from "../components/Home/WHyJoinSection";
import WhoForSection from "../components/Home/WhoForSection";
import FutureSection from "../components/Home/FutureSection";
import HowItWorksSection from "../components/Home/HowItWorksSection";
import FaqSection from "../components/Home/FaqSection";

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <PillarSection />
      <WhyJoinSection />
      <WhoForSection />
      <FutureSection />
      <HowItWorksSection />
      <FaqSection />
    </div>
  );
}
