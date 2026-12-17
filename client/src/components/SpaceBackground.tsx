import { SPACE_BACKGROUND_IMAGE } from '../data/mediaAssets';

export function SpaceBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050507] select-none"
    >
      {/* Pure Black Space & Crisp Starfield Layer */}
      <img
        src={SPACE_BACKGROUND_IMAGE}
        alt=""
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover opacity-90"
      />

      {/* Subtle Dark Architectural Space Grid */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(ellipse at 50% 38%, black 25%, transparent 82%)',
          WebkitMaskImage:
            'radial-gradient(ellipse at 50% 38%, black 25%, transparent 82%)',
        }}
      />

      {/* Subtle Outer Space Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,transparent_45%,rgba(0,0,0,0.75)_100%)]" />
    </div>
  );
}
