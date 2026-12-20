import { Loader2 } from 'lucide-react';

interface CardDeckButtonProps {
  role: 'opponent' | 'current';
  remainingCount: number;
  isActiveTurn: boolean;
  canDraw: boolean;
  isDrawing?: boolean;
  onDraw?: () => void;
}

/**
 * Pure stacked bunch-of-cards deck logo replacing the NEXT CARD button.
 * Renders only the card-stack logo (no count badge, no chevron/dropdown arrow).
 */
export function CardDeckButton({
  role,
  remainingCount,
  isActiveTurn,
  canDraw,
  isDrawing = false,
  onDraw,
}: CardDeckButtonProps) {
  const isOpponent = role === 'opponent';
  const isInteractive = !isOpponent && canDraw && Boolean(onDraw);

  return (
    <button
      type="button"
      onClick={isInteractive ? onDraw : undefined}
      disabled={!isInteractive}
      aria-label={
        isOpponent
          ? `Opponent card deck (${remainingCount} remaining)`
          : canDraw
            ? `Play next card (${remainingCount} remaining)`
            : `Your card deck (${remainingCount} remaining)`
      }
      title={
        isOpponent
          ? `Opponent's deck`
          : canDraw
            ? 'Tap deck to play next card'
            : 'Wait for your turn'
      }
      className={`group relative flex h-10 w-14 items-center justify-center rounded-xl transition-all duration-200 ${
        isInteractive
          ? 'cursor-pointer drop-shadow-[0_0_12px_rgba(255,255,255,0.55)] hover:scale-105 active:scale-95'
          : isOpponent && isActiveTurn
            ? 'cursor-default opacity-90 drop-shadow-[0_0_8px_rgba(255,255,255,0.25)]'
            : 'cursor-not-allowed opacity-45'
      }`}
    >
      {isDrawing ? (
        <Loader2 className="h-6 w-6 animate-spin text-white" />
      ) : (
        <svg
          viewBox="0 0 40 28"
          aria-hidden="true"
          className="h-8 w-12 overflow-visible"
        >
          {/* Back-left tilted card */}
          <rect
            x="4"
            y="4"
            width="14"
            height="20"
            rx="2.5"
            transform="rotate(-14 11 14)"
            fill="#111115"
            stroke={isInteractive ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.38)'}
            strokeWidth="1.4"
          />
          {/* Back-right tilted card */}
          <rect
            x="22"
            y="4"
            width="14"
            height="20"
            rx="2.5"
            transform="rotate(14 29 14)"
            fill="#16161b"
            stroke={isInteractive ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.4)'}
            strokeWidth="1.4"
          />
          {/* Middle layered card */}
          <rect
            x="10"
            y="3"
            width="16"
            height="22"
            rx="2.8"
            transform="rotate(-4 18 14)"
            fill="#121217"
            stroke={isInteractive ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.55)'}
            strokeWidth="1.4"
          />
          {/* Front hero deck card */}
          <rect
            x="13"
            y="2"
            width="16"
            height="22"
            rx="3"
            fill="#0b0b0f"
            stroke={isInteractive ? '#ffffff' : 'rgba(255,255,255,0.85)'}
            strokeWidth="1.7"
          />
          {/* Inner card frame & four-point star emblem */}
          <rect
            x="15.5"
            y="4.5"
            width="11"
            height="17"
            rx="1.5"
            fill="none"
            stroke={isInteractive ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.3)'}
            strokeWidth="0.9"
          />
          <path
            d="M21 8.5L22.2 11.8L25.5 13L22.2 14.2L21 17.5L19.8 14.2L16.5 13L19.8 11.8Z"
            fill={isInteractive ? '#ffffff' : 'rgba(255,255,255,0.82)'}
          />
        </svg>
      )}
    </button>
  );
}
