// src/components/HeroSection.tsx
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export default function HeroSection() {
    const navigate = useNavigate();
  return (
    <section className="relative">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: "url(/homebg.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "auto",
        }}
      />
      <div className="absolute top-[20%] left-[3%] hidden md:block  ">
        <img src="/images/Yellow curve.png" alt="" className="floating cursor-pointer" />
      </div>
      <div className="absolute top-[30%] right-[18%] hidden md:block ">
        <img src="/images/Blue spring.png" alt="" className="floating cursor-pointer" />
      </div>
      <div className="absolute top-[70%] right-[5%] hidden md:block">
        <img src="/images/Patrick Star.png" alt="" className="floating cursor-pointer" />
      </div>

      <div className="relative mx-auto max-w-6xl px-4">
        <div className="py-16 sm:py-20 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="font-extrabold text-4xl leading-tight sm:text-5xl sm:leading-tight md:text-5xl md:leading-tight"
            >
              Your Growth Is Stagnant
              <br />
              Because You’re Living
              <br />
              Unconsciously
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="font-semibold mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[rgba(37,37,37,0.75)] sm:text-lg"
            >
              In school, most students were taught what to study and what to
              chase, but never taught who they are or how to live intentionally,
              sadly this was the beginning of their chaos in life.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.16 }}
              className="mt-10"
            >
              <button
                onClick={() => navigate("/register")}
                className="bg-primary px-8 py-4 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(0,0,0,0.10)] sm:text-base"
              >
                Apply To Join Talento
              </button>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
