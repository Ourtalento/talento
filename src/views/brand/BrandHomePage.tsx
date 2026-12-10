import Hero from "../../components/brand/home/Hero";
import Marquee from "../../components/brand/home/Marquee";
import Shift from "../../components/brand/home/Shift";
import Pillars from "../../components/brand/home/Pillars";
import Method from "../../components/brand/home/Method";
import OfferLadder from "../../components/brand/OfferLadder";
import MonthsTimeline from "../../components/brand/MonthsTimeline";
import Audiences from "../../components/brand/home/Audiences";
import VideoTestimonial from "../../components/brand/home/VideoTestimonial";
import Testimonials from "../../components/brand/home/Testimonials";
import Founder from "../../components/brand/home/Founder";
import Ecosystem from "../../components/brand/home/Ecosystem";
import Faq from "../../components/brand/Faq";
import FinalCta from "../../components/brand/FinalCta";

export default function BrandHomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <Shift />
      <Pillars />
      <OfferLadder />
      <MonthsTimeline />
      <Audiences />
      <Method />
      <VideoTestimonial />
      <Testimonials />
      <Founder />
      <Ecosystem />
      <Faq />
      <FinalCta />
    </>
  );
}
