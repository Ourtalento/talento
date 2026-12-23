import Image from "next/image";

/** Matches the app's cream background, so the status bar blends into each screen. */
const SCREEN_BG = "#F6EEE2";

/**
 * An iPhone 16 Pro Max drawn in CSS (titanium band, black bezel, Dynamic
 * Island, status bar and side buttons) around an app screenshot.
 * Screenshots are 440x902 points: the screen below the 54-point status bar.
 * Sizes use container units, so the frame scales with whatever width it gets.
 */
export default function PhoneFrame({
  src,
  alt,
  priority = false,
  sizes = "(min-width: 1024px) 320px, 70vw",
  className = "",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  return (
    <figure className={`[container-type:inline-size] ${className}`}>
      <div className="relative">
        {/* Side buttons: action button and volume on the left, side button and Camera Control on the right. */}
        <span aria-hidden className="absolute -left-[0.7cqw] top-[19%] h-[6%] w-[0.9cqw] rounded-l-sm bg-[#5b5751]" />
        <span aria-hidden className="absolute -left-[0.7cqw] top-[28%] h-[10%] w-[0.9cqw] rounded-l-sm bg-[#5b5751]" />
        <span aria-hidden className="absolute -left-[0.7cqw] top-[40%] h-[10%] w-[0.9cqw] rounded-l-sm bg-[#5b5751]" />
        <span aria-hidden className="absolute -right-[0.7cqw] top-[30%] h-[15%] w-[0.9cqw] rounded-r-sm bg-[#5b5751]" />
        <span aria-hidden className="absolute -right-[0.5cqw] top-[62%] h-[8%] w-[0.7cqw] rounded-r-sm bg-[#4a4742]" />

        {/* Titanium band */}
        <div className="rounded-[17cqw] bg-gradient-to-br from-[#8d877e] via-[#3d3a36] to-[#76716a] p-[0.9cqw] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.06)]">
          {/* Black bezel */}
          <div className="rounded-[16.2cqw] bg-black p-[3.1cqw]">
            {/* Screen: 440x956 points */}
            <div
              className="relative aspect-[440/956] overflow-hidden rounded-[13.2cqw] [container-type:inline-size]"
              style={{ backgroundColor: SCREEN_BG }}
            >
              <StatusBar />
              <Image
                src={src}
                alt={alt}
                width={880}
                height={1804}
                sizes={sizes}
                priority={priority}
                className="absolute inset-x-0 bottom-0 h-auto w-full"
              />
              {/* Home indicator */}
              <span
                aria-hidden
                className="absolute bottom-[1.8cqw] left-1/2 h-[1.15cqw] w-[31.6cqw] -translate-x-1/2 rounded-full bg-black/85"
              />
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

/** 54-point status bar: time, Dynamic Island, signal, Wi-Fi and battery. Units are % of screen width. */
function StatusBar() {
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 z-10 h-[12.27cqw] text-black">
      <span className="absolute left-[9.5cqw] top-[4.4cqw] text-[3.9cqw] font-semibold leading-none tracking-tight">
        9:41
      </span>
      <span className="absolute left-1/2 top-[2.5cqw] h-[8.4cqw] w-[28.6cqw] -translate-x-1/2 rounded-full bg-black" />
      <span className="absolute right-[7.5cqw] top-[4.5cqw] flex items-center gap-[1.4cqw]">
        <svg viewBox="0 0 18 12" className="h-[2.7cqw] w-auto" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 16 12" className="h-[2.7cqw] w-auto" fill="currentColor">
          <path d="M8 2.3c2.4 0 4.6.9 6.2 2.5l1.2-1.2A10.4 10.4 0 0 0 8 .5 10.4 10.4 0 0 0 .6 3.6l1.2 1.2A8.7 8.7 0 0 1 8 2.3Zm0 3.5c1.5 0 2.8.6 3.8 1.5L13 6.1A7.1 7.1 0 0 0 8 4a7.1 7.1 0 0 0-5 2.1l1.2 1.2c1-.9 2.3-1.5 3.8-1.5Zm0 3.5c.6 0 1.1.2 1.5.6L8 11.5 6.5 9.9c.4-.4.9-.6 1.5-.6Z" />
        </svg>
        <svg viewBox="0 0 27 13" className="h-[2.9cqw] w-auto">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" strokeOpacity="0.4" />
          <rect x="2" y="2" width="20" height="9" rx="2" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="currentColor" fillOpacity="0.4" />
        </svg>
      </span>
    </div>
  );
}
