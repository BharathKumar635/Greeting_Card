import React from 'react';
import { Heart, ShieldCheck, Sparkles } from 'lucide-react';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-indigo-950 via-slate-950 to-emerald-950/60 px-4 py-8 sm:px-6 lg:px-8">
      {/* Decorative Festive Ambient Glows */}
      <div className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-28 h-96 w-96 rounded-full bg-pink-500/10 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/5 blur-3xl" />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/10 bg-slate-900/80 shadow-[0_24px_80px_rgba(0,0,0,0.7)] backdrop-blur-xl lg:grid-cols-12">
        {/* Left Greeting Card Illustration Showcase */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950/80 p-6 sm:p-8 lg:col-span-5 lg:border-r lg:border-white/10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(251,191,36,0.12),transparent_55%)]" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-xs font-bold tracking-wider text-amber-200 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Digital Greeting Card Game
            </div>
            <h2 className="mt-4 text-2xl font-black tracking-tight text-white sm:text-3xl">
              Share Joy, Match Cards &amp; Celebrate Together
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Challenge friends in real-time two-player greeting card matches
              with Tollywood stars &amp; animated icons.
            </p>
          </div>

          {/* Custom Greeting Card, Envelope, Hearts & Celebration SVG Scene */}
          <div className="relative z-10 my-6 flex items-center justify-center lg:my-8">
            <svg
              viewBox="0 0 360 270"
              className="w-full max-w-[320px] drop-shadow-[0_18px_36px_rgba(0,0,0,0.55)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cardGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
                <linearGradient id="cardRose" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ec4899" />
                  <stop offset="100%" stopColor="#9333ea" />
                </linearGradient>
                <linearGradient id="cardTeal" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#14b8a6" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="envBody" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
              </defs>

              {/* Celebration Confetti & Sparkles */}
              <circle cx="48" cy="48" r="5" fill="#fde68a" opacity="0.85" />
              <circle cx="312" cy="42" r="6" fill="#f472b6" opacity="0.85" />
              <circle cx="328" cy="138" r="4" fill="#38bdf8" opacity="0.85" />
              <circle cx="34" cy="156" r="4" fill="#34d399" opacity="0.85" />
              <path
                d="M78 24 L82 34 L92 38 L82 42 L78 52 L74 42 L64 38 L74 34 Z"
                fill="#fbbf24"
              />
              <path
                d="M286 72 L289 80 L297 83 L289 86 L286 94 L283 86 L275 83 L283 80 Z"
                fill="#fb7185"
              />

              {/* Left Tilted Greeting Card */}
              <g transform="translate(68 46) rotate(-14)">
                <rect
                  x="0"
                  y="0"
                  width="112"
                  height="152"
                  rx="16"
                  fill="url(#cardTeal)"
                  stroke="#93c5fd"
                  strokeWidth="2.5"
                />
                <rect
                  x="10"
                  y="10"
                  width="92"
                  height="132"
                  rx="10"
                  fill="none"
                  stroke="#e0f2fe"
                  strokeOpacity="0.4"
                  strokeDasharray="4 4"
                />
                <circle cx="56" cy="64" r="24" fill="#0f172a" fillOpacity="0.35" />
                <path
                  d="M56 50 L60 60 L71 60 L62 66 L66 76 L56 70 L46 76 L50 66 L41 60 L52 60 Z"
                  fill="#fde68a"
                />
                <rect x="24" y="104" width="64" height="8" rx="4" fill="#ffffff" fillOpacity="0.8" />
                <rect x="34" y="118" width="44" height="6" rx="3" fill="#bae6fd" fillOpacity="0.7" />
              </g>

              {/* Right Tilted Greeting Card */}
              <g transform="translate(182 28) rotate(12)">
                <rect
                  x="0"
                  y="0"
                  width="112"
                  height="152"
                  rx="16"
                  fill="url(#cardRose)"
                  stroke="#fbcfe8"
                  strokeWidth="2.5"
                />
                <rect
                  x="10"
                  y="10"
                  width="92"
                  height="132"
                  rx="10"
                  fill="none"
                  stroke="#fce7f3"
                  strokeOpacity="0.45"
                  strokeDasharray="4 4"
                />
                {/* Heart emblem */}
                <path
                  d="M56 84 C56 84 34 69 34 55 C34 46 41 40 49 40 C53 40 56 43 56 46 C56 43 59 40 63 40 C71 40 78 46 78 55 C78 69 56 84 56 84 Z"
                  fill="#fde68a"
                />
                <rect x="24" y="104" width="64" height="8" rx="4" fill="#ffffff" fillOpacity="0.85" />
                <rect x="32" y="118" width="48" height="6" rx="3" fill="#fbcfe8" fillOpacity="0.75" />
              </g>

              {/* Foreground Greeting Envelope with Golden Seal */}
              <g transform="translate(80 132)">
                <rect
                  x="0"
                  y="0"
                  width="200"
                  height="118"
                  rx="16"
                  fill="url(#envBody)"
                  stroke="url(#cardGold)"
                  strokeWidth="2.5"
                />
                <path
                  d="M4 10 L100 72 L196 10"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 108 L74 56 M196 108 L126 56"
                  stroke="#475569"
                  strokeWidth="2"
                />
                {/* Wax Heart Seal */}
                <circle cx="100" cy="68" r="18" fill="url(#cardGold)" />
                <path
                  d="M100 76 C100 76 90 69 90 63 C90 59 93 57 96 57 C98 57 100 59 100 60 C100 59 102 57 104 57 C107 57 110 59 110 63 C110 69 100 76 100 76 Z"
                  fill="#9f1239"
                />
              </g>
            </svg>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-pink-400" />
              Festive Cards
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              Secure Sessions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              Real-Time Rooms
            </span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
          {children}
        </div>
      </div>
    </div>
  );
}
