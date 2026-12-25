import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, GripHorizontal, Loader2, X } from 'lucide-react';
import {
  getArrangedInventoryApi,
  saveArrangedInventoryOrderApi,
} from '../services/api';
import { ArrangedCardSlotDto } from '../types/auth';
import { moveCardInArray } from '../utils/cardReorder';

interface CardArrangementPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ActiveDragState {
  fromIndex: number;
  toIndex: number;
  pointerX: number;
  pointerY: number;
  cardWidth: number;
  cardHeight: number;
  slotStride: number;
}

interface PendingPressState {
  pointerId: number;
  pointerType: string;
  index: number;
  startX: number;
  startY: number;
  holdTimer: number | null;
}

interface ArrangeCardItemProps {
  card: ArrangedCardSlotDto;
  slotIndex: number;
  shiftX: number;
  isBeingDragged: boolean;
  isDropTarget: boolean;
  isAnyDragging: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>, index: number) => void;
}

const ArrangeCardItem = React.memo(function ArrangeCardItem({
  card,
  slotIndex,
  shiftX,
  isBeingDragged,
  isDropTarget,
  isAnyDragging,
  onPointerDown,
}: ArrangeCardItemProps) {
  return (
    <div className="relative flex w-[112px] shrink-0 flex-col items-center gap-1.5 select-none sm:w-[128px]">
      {/* Position Number ABOVE and OUTSIDE the card */}
      <span
        data-position-label={slotIndex + 1}
        className={`inline-flex min-w-[28px] items-center justify-center rounded-full border px-2 py-0.5 font-mono text-[11px] font-black tabular-nums transition-colors ${
          isDropTarget
            ? 'border-white bg-white text-black shadow-[0_0_12px_rgba(255,255,255,0.65)]'
            : 'border-white/20 bg-zinc-900/95 text-zinc-200'
        }`}
      >
        {slotIndex + 1}
      </span>

      {/* Card Slot Container (slides smoothly when neighboring cards shift) */}
      <div
        data-arrange-slot={slotIndex}
        onPointerDown={(e) => onPointerDown(e, slotIndex)}
        style={{
          transform: shiftX !== 0 ? `translate3d(${shiftX}px, 0, 0)` : undefined,
          transition: isAnyDragging ? 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined,
        }}
        className={`group relative flex h-[156px] w-[112px] cursor-grab flex-col overflow-hidden rounded-2xl border bg-[#090a0f] shadow-[0_12px_26px_rgba(0,0,0,0.85)] active:cursor-grabbing sm:h-[180px] sm:w-[128px] ${
          isBeingDragged
            ? 'opacity-20 scale-95 border-dashed border-white/40'
            : isDropTarget
              ? 'border-white/75 ring-1 ring-white/40'
              : 'border-white/20 hover:border-white/55'
        } ${isAnyDragging ? 'touch-none' : 'touch-pan-x'}`}
      >
        {/* Small Top Navbar Inside Card — ONLY Hero Name */}
        <div className="flex h-7 shrink-0 items-center justify-center border-b border-white/15 bg-black/90 px-1.5 sm:h-8">
          <span className="arena-player-heading truncate text-[10px] font-black tracking-wide uppercase sm:text-[11px]">
            {card.characterName}
          </span>
        </div>

        {/* Main Content Inside Card — ONLY Hero Image */}
        <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-black">
          <img
            src={card.imageUrl}
            alt={card.characterName}
            draggable={false}
            loading="lazy"
            className="pointer-events-none h-full w-full object-contain object-center"
          />
        </div>
      </div>

      {/* Clear insertion slot indicator while dragging */}
      {isDropTarget && !isBeingDragged && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-7 bottom-0 -left-1.5 w-0.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]"
        />
      )}
    </div>
  );
});

export function CardArrangementPanel({
  isOpen,
  onClose,
}: CardArrangementPanelProps) {
  const [cards, setCards] = useState<ArrangedCardSlotDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<ArrangedCardSlotDto[]>(cards);
  const dragStateRef = useRef<ActiveDragState | null>(null);
  const pressRef = useRef<PendingPressState | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  cardsRef.current = cards;
  dragStateRef.current = dragState;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoading(true);
    setErrorMessage(null);

    getArrangedInventoryApi()
      .then((res) => {
        if (!active) return;
        setCards(res.cards);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load your card collection.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  const clearPendingPress = useCallback(() => {
    const press = pressRef.current;
    if (press?.holdTimer !== null && press?.holdTimer !== undefined) {
      window.clearTimeout(press.holdTimer);
    }
    pressRef.current = null;
  }, []);

  const persistOrder = useCallback(async (nextCards: ArrangedCardSlotDto[]) => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await saveArrangedInventoryOrderApi(nextCards.map((c) => c.cardId));
      setSavedFlag(true);
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        setSavedFlag(false);
      }, 1800);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save card order.'
      );
    } finally {
      setIsSaving(false);
    }
  }, []);

  const computeTargetIndex = useCallback(
    (clientX: number, slotStride: number, count: number): number => {
      const track = trackRef.current;
      if (!track || count <= 1 || slotStride <= 0) return 0;
      const trackRect = track.getBoundingClientRect();
      // 16px = px-4 track left padding
      const xInTrack = clientX - trackRect.left - 16;
      const rawIdx = Math.floor((xInTrack + slotStride * 0.35) / slotStride);
      return Math.max(0, Math.min(count - 1, rawIdx));
    },
    []
  );

  const beginDrag = useCallback(
    (index: number, clientX: number, clientY: number) => {
      const track = trackRef.current;
      const slotEl = track?.querySelector<HTMLElement>(
        `[data-arrange-slot="${index}"]`
      );
      const rect = slotEl?.getBoundingClientRect();
      const cardWidth = rect?.width ?? 112;
      const cardHeight = rect?.height ?? 156;
      // 12px = gap-3
      const slotStride = cardWidth + 12;

      setDragState({
        fromIndex: index,
        toIndex: index,
        pointerX: clientX,
        pointerY: clientY,
        cardWidth,
        cardHeight,
        slotStride,
      });
    },
    []
  );

  const startAutoScrollLoop = useCallback(() => {
    stopAutoScroll();
    const tick = () => {
      const activeDrag = dragStateRef.current;
      const container = scrollContainerRef.current;
      if (!activeDrag || !container) {
        autoScrollRafRef.current = null;
        return;
      }

      const rect = container.getBoundingClientRect();
      const edgeZone = 60;
      let delta = 0;

      if (activeDrag.pointerX < rect.left + edgeZone) {
        const intensity = Math.max(
          0.25,
          (rect.left + edgeZone - activeDrag.pointerX) / edgeZone
        );
        delta = -Math.round(14 * intensity);
      } else if (activeDrag.pointerX > rect.right - edgeZone) {
        const intensity = Math.max(
          0.25,
          (activeDrag.pointerX - (rect.right - edgeZone)) / edgeZone
        );
        delta = Math.round(14 * intensity);
      }

      if (delta !== 0) {
        container.scrollLeft += delta;
        const nextToIndex = computeTargetIndex(
          activeDrag.pointerX,
          activeDrag.slotStride,
          cardsRef.current.length
        );
        if (nextToIndex !== activeDrag.toIndex) {
          setDragState((prev) =>
            prev ? { ...prev, toIndex: nextToIndex } : null
          );
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(tick);
    };

    autoScrollRafRef.current = requestAnimationFrame(tick);
  }, [computeTargetIndex, stopAutoScroll]);

  const isDraggingActive = Boolean(dragState);

  useEffect(() => {
    if (isDraggingActive) {
      startAutoScrollLoop();
    } else {
      stopAutoScroll();
    }
    return stopAutoScroll;
  }, [isDraggingActive, startAutoScrollLoop, stopAutoScroll]);

  const handleCardPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, index: number) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      clearPendingPress();

      const startX = e.clientX;
      const startY = e.clientY;
      const pointerType = e.pointerType;
      const pointerId = e.pointerId;

      if (pointerType === 'touch' || pointerType === 'pen') {
        const holdTimer = window.setTimeout(() => {
          const pending = pressRef.current;
          if (!pending || pending.pointerId !== pointerId) return;
          pressRef.current = null;
          beginDrag(index, pending.startX, pending.startY);
        }, 150);

        pressRef.current = {
          pointerId,
          pointerType,
          index,
          startX,
          startY,
          holdTimer,
        };
      } else {
        pressRef.current = {
          pointerId,
          pointerType,
          index,
          startX,
          startY,
          holdTimer: null,
        };
      }
    },
    [beginDrag, clearPendingPress]
  );

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerMove = (e: PointerEvent) => {
      const pending = pressRef.current;
      if (pending && pending.pointerId === e.pointerId) {
        const dx = e.clientX - pending.startX;
        const dy = e.clientY - pending.startY;
        const dist = Math.hypot(dx, dy);

        if (pending.pointerType === 'mouse') {
          if (dist > 5) {
            clearPendingPress();
            beginDrag(pending.index, e.clientX, e.clientY);
          }
        } else {
          // On touch: horizontal swipe scrolls horizontally; vertical pull starts drag immediately
          if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
            clearPendingPress();
            beginDrag(pending.index, e.clientX, e.clientY);
          } else if (Math.abs(dx) > 8) {
            clearPendingPress();
          } else {
            pending.startX = e.clientX;
            pending.startY = e.clientY;
          }
        }
        return;
      }

      const activeDrag = dragStateRef.current;
      if (!activeDrag) return;

      if (e.cancelable) {
        e.preventDefault();
      }

      const nextToIndex = computeTargetIndex(
        e.clientX,
        activeDrag.slotStride,
        cardsRef.current.length
      );

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              pointerX: e.clientX,
              pointerY: e.clientY,
              toIndex: nextToIndex,
            }
          : null
      );
    };

    const finishDrag = () => {
      clearPendingPress();
      const activeDrag = dragStateRef.current;
      if (!activeDrag) return;

      stopAutoScroll();
      setDragState(null);

      if (activeDrag.fromIndex !== activeDrag.toIndex) {
        const reordered = moveCardInArray(
          cardsRef.current,
          activeDrag.fromIndex,
          activeDrag.toIndex
        ).map((card, idx) => ({
          ...card,
          position: idx + 1,
        }));
        setCards(reordered);
        void persistOrder(reordered);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [
    beginDrag,
    clearPendingPress,
    computeTargetIndex,
    isOpen,
    persistOrder,
    stopAutoScroll,
  ]);

  useEffect(() => {
    return () => {
      clearPendingPress();
      stopAutoScroll();
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [clearPendingPress, stopAutoScroll]);

  if (!isOpen) {
    return null;
  }

  const draggedCard =
    dragState !== null ? cards[dragState.fromIndex] ?? null : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Arrange Card Collection"
      className="fixed inset-0 z-40 overflow-hidden select-none"
    >
      {/* Translucent top/bottom backdrop leaving ~25% top and ~25% bottom Game Page visible */}
      <div
        onClick={() => {
          if (!dragState) onClose();
        }}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      {/* Exact Middle 50%-Height Arrangement Panel */}
      <section className="fixed inset-x-0 top-[25dvh] z-50 mx-auto flex h-[50dvh] w-[96%] max-w-xl flex-col overflow-hidden rounded-3xl border border-white/25 bg-[#050507]/95 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-xl">
        {/* Subtle Home Page Architectural Grid & Space Glow Inside Panel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_0%,rgba(0,0,0,0.65)_85%)]"
        />

        {/* Compact Panel Header */}
        <header className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-black/75 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <GripHorizontal className="h-4 w-4 text-zinc-300" />
            <h2 className="arena-player-heading text-sm font-black tracking-wider uppercase sm:text-base">
              Arrange Cards
            </h2>
            <span className="rounded-full border border-white/15 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
              {cards.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isSaving && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving
              </span>
            )}
            {savedFlag && !isSaving && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                <Check className="h-3 w-3" />
                Saved
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close card arrangement panel"
              className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-zinc-900 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-white uppercase transition hover:border-white/60"
            >
              <span>Done</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="relative z-10 mx-4 mt-2 flex items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-950/80 px-3 py-1.5 text-xs font-medium text-rose-200"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span className="truncate">{errorMessage}</span>
          </div>
        )}

        {/* Horizontal Scrollable Card Sequence (Zero vertical scroll inside panel) */}
        <div
          ref={scrollContainerRef}
          onWheel={(e) => {
            const container = scrollContainerRef.current;
            if (!container || dragStateRef.current) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              container.scrollLeft += e.deltaY;
            }
          }}
          className={`relative z-10 flex min-h-0 flex-1 items-center overflow-x-auto overflow-y-hidden ${
            dragState ? 'scroll-auto touch-none' : 'scroll-smooth touch-pan-x'
          }`}
        >
          {isLoading ? (
            <div className="flex w-full items-center justify-center gap-2 text-xs font-bold text-zinc-300">
              <Loader2 className="h-5 w-5 animate-spin text-white" />
              Loading your {cards.length || ''} cards...
            </div>
          ) : cards.length === 0 ? (
            <div className="w-full px-6 text-center text-xs text-zinc-400">
              You do not own any cards in your inventory yet.
            </div>
          ) : (
            <div
              ref={trackRef}
              className="flex flex-row items-center gap-3 px-4 py-2"
            >
              {cards.map((card, index) => {
                let shiftX = 0;
                if (dragState) {
                  const { fromIndex, toIndex, slotStride } = dragState;
                  if (fromIndex < toIndex && index > fromIndex && index <= toIndex) {
                    shiftX = -slotStride;
                  } else if (
                    toIndex < fromIndex &&
                    index >= toIndex &&
                    index < fromIndex
                  ) {
                    shiftX = slotStride;
                  }
                }

                return (
                  <ArrangeCardItem
                    key={card.instanceId}
                    card={card}
                    slotIndex={index}
                    shiftX={shiftX}
                    isBeingDragged={dragState?.fromIndex === index}
                    isDropTarget={dragState?.toIndex === index}
                    isAnyDragging={Boolean(dragState)}
                    onPointerDown={handleCardPointerDown}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Subtle Bottom Hint */}
        <footer className="relative z-10 shrink-0 border-t border-white/10 bg-black/75 px-4 py-1.5 text-center text-[10px] font-medium tracking-wide text-zinc-400">
          {dragState
            ? `Moving card #${dragState.fromIndex + 1} → position #${dragState.toIndex + 1}`
            : 'Swipe horizontally to browse • Drag (or hold on mobile) any card to reorder'}
        </footer>
      </section>

      {/* Floating Drag Ghost Following Cursor / Touch */}
      {dragState && draggedCard && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: dragState.pointerX - dragState.cardWidth / 2,
            top: dragState.pointerY - dragState.cardHeight / 2,
            width: dragState.cardWidth,
            height: dragState.cardHeight,
            zIndex: 70,
            pointerEvents: 'none',
          }}
          className="flex scale-105 flex-col overflow-hidden rounded-2xl border-2 border-white bg-[#090a0f] shadow-[0_20px_50px_rgba(0,0,0,0.95),0_0_24px_rgba(255,255,255,0.45)]"
        >
          <div className="flex h-7 shrink-0 items-center justify-center border-b border-white/20 bg-black/95 px-1.5 sm:h-8">
            <span className="arena-player-heading truncate text-[10px] font-black tracking-wide uppercase sm:text-[11px]">
              {draggedCard.characterName}
            </span>
          </div>
          <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-black">
            <img
              src={draggedCard.imageUrl}
              alt=""
              className="h-full w-full object-contain object-center"
            />
          </div>
        </div>
      )}
    </div>
  );
}
