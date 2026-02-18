import AboutHeroSection from "../components/About/AboutHeroSection";
import AboutPillarsSection from "../components/About/AboutPillarSection";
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
      <div>
        <h1 className="text-center text-3xl sm:text-4xl font-bold text-primary mt-12">
          Talento is not a destination.
          <br />
          It is a starting point for conscious living.
        </h1>
        <div className="flex justify-center items-center my-3 md:my-8">
          <img src="/images/zigzag line.png" alt="" />
        </div>
      </div>
      <FaqSection/>
      <ContactSection/>
    </div>
  );
}
