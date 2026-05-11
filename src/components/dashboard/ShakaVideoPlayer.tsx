"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    shaka?: {
      Player: new (video: HTMLVideoElement) => {
        configure: (config: Record<string, unknown>) => void;
        load: (src: string) => Promise<void>;
        destroy: () => Promise<void>;
      };
      polyfill?: { installAll?: () => void };
    };
  }
}

function loadShakaScript() {
  return new Promise<NonNullable<typeof window.shaka>>((resolve, reject) => {
    const resolveLoaded = () => {
      if (window.shaka) {
        resolve(window.shaka);
      } else {
        reject(new Error("Shaka Player did not load."));
      }
    };

    if (window.shaka) {
      resolve(window.shaka);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-shaka-player="true"]'
    );
    if (existing) {
      existing.addEventListener("load", resolveLoaded);
      existing.addEventListener("error", reject);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/shaka-player/4.12.6/shaka-player.compiled.min.js";
    script.async = true;
    script.dataset.shakaPlayer = "true";
    script.onload = resolveLoaded;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export default function ShakaVideoPlayer({
  src,
  poster,
  onProgress,
}: {
  src: string;
  poster?: string;
  onProgress?: (seconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState("");
  const youtubeId = getYoutubeId(src);

  useEffect(() => {
    if (youtubeId) return;

    let player:
      | {
          destroy: () => Promise<void>;
          configure: (config: Record<string, unknown>) => void;
          load: (src: string) => Promise<void>;
        }
      | undefined;
    let cancelled = false;

    async function setup() {
      const video = videoRef.current;
      if (!video) return;

      try {
        const shaka = await loadShakaScript();
        if (cancelled) return;

        const Player = shaka?.Player;
        if (!Player) return;

        shaka.polyfill?.installAll?.();
        player = new Player(video);
        player.configure({
          streaming: { bufferingGoal: 30, rebufferingGoal: 5 },
          drm: { servers: {} },
        });
        await player.load(src);
      } catch (setupError) {
        console.info("Using native video playback fallback.", setupError);
        if (!cancelled) {
          video.src = src;
        } else {
          setError("This video could not be loaded.");
        }
      }
    }

    setup();

    return () => {
      cancelled = true;
      if (player?.destroy) void player.destroy();
    };
  }, [src, youtubeId]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !onProgress) return;

    const handler = () => onProgress(video.currentTime);
    video.addEventListener("timeupdate", handler);
    return () => video.removeEventListener("timeupdate", handler);
  }, [onProgress]);

  if (youtubeId) {
    return (
      <div className="overflow-hidden rounded-[28px] bg-black">
        <iframe
          src={`https://www.youtube.com/embed/${youtubeId}`}
          title="Video player"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="aspect-video w-full bg-black"
        />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[28px] bg-black">
      <video
        ref={videoRef}
        controls
        playsInline
        poster={poster}
        className="aspect-video w-full bg-black"
      />
      {error ? <p className="p-4 text-sm text-white">{error}</p> : null}
    </div>
  );
}

function getYoutubeId(src: string) {
  try {
    const url = new URL(src);
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.replace("/", "");
    }
    if (url.hostname.includes("youtube.com")) {
      return url.searchParams.get("v") || url.pathname.split("/embed/")[1] || "";
    }
  } catch {
    return "";
  }

  return "";
}
