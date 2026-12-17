import { Sparkles } from 'lucide-react';
import { CENTRAL_CHARACTER_IMAGE } from '../data/mediaAssets';

export function HeroBanner() {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-end select-none">
      {/* Subtle Monochrome Silver Atmospheric Halo Behind Central Character */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[38%] left-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.14)_0%,rgba(161,161,170,0.08)_44%,transparent_72%)] blur-xl sm:h-72 sm:w-72 lg:h-88 lg:w-88"
      />

      {/* Stationary Boy Character (Face, Thumbs-Up Hand & Let's Play Always Clear Above Orbit) */}
      <div className="relative flex -translate-x-6 items-end justify-center pb-2 sm:-translate-x-6 sm:pb-4 lg:translate-x-0 lg:pb-5">
        <img
          src={CENTRAL_CHARACTER_IMAGE}
          alt="Central Hero Character giving thumbs up"
          decoding="async"
          draggable={false}
          className="h-[242px] w-auto object-contain object-bottom drop-shadow-[0_20px_32px_rgba(0,0,0,0.95)] sm:h-[324px] lg:h-[404px] xl:h-[436px]"
        />

        {/* Floating "Let's Play" Starting Strictly After the Thumb Finger */}
        <div
          style={{ transform: 'translateZ(24px)' }}
          className="absolute top-[24%] left-full z-30 ml-1.5 flex flex-col items-center rounded-2xl border border-white/45 bg-gradient-to-b from-zinc-900/92 to-black/95 px-2.5 py-1 shadow-[0_12px_28px_rgba(0,0,0,0.9),0_0_20px_rgba(255,255,255,0.2)] backdrop-blur-md sm:top-[26%] sm:ml-3 sm:px-4 sm:py-1.5"
        >
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Sparkles className="h-3 w-3 shrink-0 text-zinc-200 sm:h-4 sm:w-4" />
            <span className="lobby-title-electric whitespace-nowrap text-[10px] font-black tracking-[0.11em] uppercase sm:text-[15px] lg:text-[17px]">
              Let&apos;s Play
            </span>
          </div>
          <div
            aria-hidden="true"
            className="mt-1 h-px w-full bg-gradient-to-r from-transparent via-white/65 to-transparent"
          />
        </div>
      </div>
    </div>
  );
}
