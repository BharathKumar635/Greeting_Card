import { ArrowLeft, Crown, Gift, Sparkles, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';

export function EventsPage() {
  const navigate = useNavigate();

  return (
    <GameShellLayout>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#315BFF]/45 bg-[#080D25]/90 px-3 py-2 text-xs font-bold text-white transition hover:border-[#853BFF]"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#853BFF]/55 bg-[#35146B]/70 px-3 py-1 text-[11px] font-bold tracking-wider text-[#A78BFA] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Coming Soon
          </span>
        </div>

        <div className="rounded-3xl border border-[#853BFF]/50 bg-[#080D25]/90 p-5 text-center shadow-xl backdrop-blur">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#853BFF]/60 bg-[#35146B]/80 text-[#A78BFA]">
            <Crown className="h-7 w-7" />
          </div>
          <h1 className="mt-3 text-xl font-black text-white">
            Events &amp; Rewards
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#A78BFA]">
            Seasonal Greeting Card events, daily check-in rewards, and
            tournaments are planned for a future update.
          </p>
        </div>

        <div className="grid gap-3">
          <div className="flex items-start gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#080D25]/85 p-4 backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#853BFF]/45 bg-[#35146B]/70 text-[#A78BFA]">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Daily Login Rewards
              </h2>
              <p className="mt-0.5 text-xs text-[#A78BFA]/85">
                Streak bonuses and reward claiming are not active yet.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#080D25]/85 p-4 backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#315BFF]/45 bg-[#101B45] text-white">
              <Trophy className="h-5 w-5 text-[#315BFF]" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Weekend Greeting Cups
              </h2>
              <p className="mt-0.5 text-xs text-[#A78BFA]/85">
                Scheduled brackets and event badges are coming soon.
              </p>
            </div>
          </div>
        </div>
      </div>
    </GameShellLayout>
  );
}
