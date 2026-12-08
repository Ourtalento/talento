"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { SITE } from "../../../lib/site";
import { Accent, Container, Eyebrow } from "../primitives";
import { Reveal } from "../motion";

const VIDEO = {
  src: "/videos/joyous-joy-testimonial.mp4",
  poster: "/images/testimonials/joyous-joy-poster.jpg",
  seconds: 82,
  name: "Joyous Joy",
  role: "Event Host & Founder, Legacy Gathering",
};

// Moments in the video, so visitors can jump straight to the part they care about.
const CHAPTERS = [
  { at: 0, label: "Meet Joy" },
  { at: 17, label: "Doing well wasn't enough" },
  { at: 36, label: "Deeper than branding" },
  { at: 48, label: "More than a strategy" },
  { at: 59, label: "Held accountable" },
  { at: 68, label: "Who it's for" },
];

function formatTime(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export default function VideoTestimonial() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(VIDEO.seconds);

  const play = useCallback((from?: number) => {
    const video = videoRef.current;
    if (!video) return;
    if (typeof from === "number") {
      video.currentTime = from;
      setTime(from);
    }
    setStarted(true);
    void video.play().catch(() => setPlaying(false));
  }, []);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) play();
    else video.pause();
  }, [play]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  // Smooth progress while playing.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      if (videoRef.current) setTime(videoRef.current.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // Pause once the video is scrolled mostly out of view.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !playing) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.25) videoRef.current?.pause();
      },
      { threshold: 0.25 }
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [playing]);

  function seekFromBar(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    play(ratio * duration);
  }

  const progress = duration ? Math.min(1, time / duration) : 0;
  const activeIndex = started
    ? CHAPTERS.reduce((current, chapter, index) => (time >= chapter.at ? index : current), 0)
    : -1;

  return (
    <section className="relative overflow-hidden pt-16 sm:pt-36">
      <div aria-hidden className="absolute -right-40 top-1/4 h-[28rem] w-[28rem] rounded-full bg-gold/[0.07] blur-[140px]" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "VideoObject",
            name: `${VIDEO.name} on working with Ourtalento`,
            description:
              "Joyous Joy, an early Ourtalento client, on how personal brand consulting with Precious Evans gave her a clear, intentional brand.",
            thumbnailUrl: `${SITE.url}${VIDEO.poster}`,
            contentUrl: `${SITE.url}${VIDEO.src}`,
            uploadDate: "2026-12-08",
            duration: `PT1M${VIDEO.seconds - 60}S`,
          }),
        }}
      />

      <Container className="relative grid gap-10 lg:grid-cols-[minmax(0,23rem)_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-20 lg:gap-y-10">
        <Reveal className="lg:col-start-2 lg:row-start-1 lg:self-end">
          <Eyebrow>In her own words</Eyebrow>
          <h2 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl lg:text-6xl">
            Don&apos;t take our word for it. <Accent>Take hers.</Accent>
          </h2>
        </Reveal>

        <Reveal delay={0.05} className="lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div ref={frameRef} className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
            <div aria-hidden className="absolute -inset-8 rounded-[3rem] bg-gold/[0.08] blur-3xl" />
            <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] bg-ink-900 ring-1 ring-white/10">
              <video
                ref={videoRef}
                src={VIDEO.src}
                poster={VIDEO.poster}
                preload="none"
                playsInline
                onClick={toggle}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  setPlaying(false);
                  setStarted(false);
                  setTime(0);
                }}
                onLoadedMetadata={(event) => {
                  if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
                }}
                aria-label={`Video testimonial from ${VIDEO.name}`}
                className="absolute inset-0 size-full cursor-pointer object-cover"
              />

              {started ? (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 via-ink-950/40 to-transparent px-4 pb-4 pt-12">
                  <div
                    onClick={seekFromBar}
                    aria-hidden
                    className="group/bar relative -my-2 cursor-pointer py-2"
                  >
                    <div className="h-[3px] overflow-hidden rounded-full bg-white/20">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${progress * 100}%` }} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-bone">
                    <button
                      type="button"
                      onClick={toggle}
                      aria-label={playing ? "Pause video" : "Play video"}
                      className="grid size-9 place-items-center rounded-full bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                    >
                      {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="ml-0.5 size-4" fill="currentColor" />}
                    </button>
                    <span className="font-mono text-xs tabular-nums text-bone/80">
                      {formatTime(time)} / {formatTime(duration)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMuted((value) => !value)}
                      aria-label={muted ? "Unmute video" : "Mute video"}
                      className="ml-auto grid size-9 place-items-center rounded-full bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                    >
                      {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => play()}
                  aria-label={`Play ${VIDEO.name}'s video testimonial, ${formatTime(VIDEO.seconds)}`}
                  className="group absolute inset-0 flex flex-col justify-end overflow-hidden p-6 text-left"
                >
                  <img
                    src={VIDEO.poster}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/5 via-30% to-ink-950/15" />
                  <span className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-bone/95 text-ink-950 shadow-[0_0_0_10px_rgba(245,184,61,0.18)] transition duration-300 group-hover:scale-105 group-hover:shadow-[0_0_0_14px_rgba(245,184,61,0.22)]">
                    <Play className="ml-1 size-7" fill="currentColor" />
                  </span>
                  <span className="relative flex items-end justify-between gap-4">
                    <span>
                      <span className="block font-display text-xl text-bone">{VIDEO.name}</span>
                      <span className="mt-0.5 block text-sm text-ash">Watch her story</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 font-mono text-xs tabular-nums text-bone backdrop-blur-md">
                      {formatTime(VIDEO.seconds)}
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="lg:col-start-2 lg:row-start-2">
          <figure>
            <blockquote className="relative font-serif-accent text-2xl italic leading-snug text-bone sm:text-3xl">
              <span aria-hidden className="absolute -left-1 -top-6 font-serif-accent text-6xl leading-none text-gold/40 sm:-left-8 sm:-top-3">
                &ldquo;
              </span>
              We didn&apos;t just create a strategy. We built something that feels so aligned, so
              intentional, that now I carry my brand with a completely new level of clarity and confidence.
            </blockquote>
            <figcaption className="mt-6 text-sm text-ash">
              <span className="text-bone">{VIDEO.name}</span> · {VIDEO.role}
            </figcaption>
          </figure>

          <div className="mt-10">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-smoke">Jump to a moment</p>
            <ol className="mt-3 grid sm:grid-cols-2 sm:gap-x-8">
              {CHAPTERS.map((chapter, index) => {
                const next = CHAPTERS[index + 1]?.at ?? duration;
                const active = index === activeIndex;
                const fill = active ? Math.min(1, Math.max(0, (time - chapter.at) / (next - chapter.at))) : 0;
                return (
                  <li key={chapter.at} className="relative border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => play(chapter.at)}
                      aria-current={active ? "true" : undefined}
                      className="group flex w-full items-center gap-4 py-3.5 text-left"
                    >
                      <span className={`w-9 font-mono text-xs tabular-nums transition-colors ${active ? "text-gold" : "text-smoke group-hover:text-ash"}`}>
                        {formatTime(chapter.at)}
                      </span>
                      <span className={`flex-1 transition-colors ${active ? "text-bone" : "text-ash group-hover:text-bone"}`}>
                        {chapter.label}
                      </span>
                      <Play
                        aria-hidden
                        className={`size-3.5 transition ${active ? "text-gold opacity-100" : "text-ash opacity-0 group-hover:opacity-100"}`}
                        fill="currentColor"
                      />
                    </button>
                    <span aria-hidden className="absolute -top-px left-0 h-px bg-gold" style={{ width: `${fill * 100}%` }} />
                  </li>
                );
              })}
            </ol>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
