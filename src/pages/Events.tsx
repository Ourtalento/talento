import ComingSoonPage from "../components/ComingSoonPage";
import Seo from "../components/Seo";

export default function Events() {
  return (
    <div>
      <Seo
        title="Events"
        description="Discover upcoming Talento events, conversations, and gatherings designed for conscious growth."
      />
      <ComingSoonPage
        eyebrow="Events"
        title="Events Are Coming Soon."
        description="We’re preparing meaningful sessions, community conversations, and live experiences worth showing up for. Check back soon for the first event drops."
      />
    </div>
  );
}
