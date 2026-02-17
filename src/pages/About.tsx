import AboutHeroSection from "../components/About/AboutHeroSection";
import WhyTalentoExists from "../components/About/WhyTalentoExists";
import Seo from "../components/Seo";

export default function About() {
  return (
    <div className="p-6">
      <Seo
        title="About"
        description="Learn about Talento's mission to help students grow consciously, build character, and live intentionally."
      />
     <AboutHeroSection/>
     <WhyTalentoExists/>
    </div>
  );
}
