import Footer, { type FooterVariant } from "../Footer";
import Navbar from "../Navbar";

type PortalLayoutFrameProps = {
  children: React.ReactNode;
  footerVariant: FooterVariant;
};

export default function PortalLayoutFrame({
  children,
  footerVariant,
}: PortalLayoutFrameProps) {
  return (
    <div className="relative isolate min-h-screen bg-white-soft text-primary">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
        style={{
          backgroundImage: "url(/homebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer variant={footerVariant} />
      </div>
    </div>
  );
}
