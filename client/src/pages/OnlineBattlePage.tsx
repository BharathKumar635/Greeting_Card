import { ArrowLeft, Globe2, Sparkles, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';

export function OnlineBattlePage() {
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#315BFF]/50 bg-[#101B45] px-3 py-1 text-[11px] font-bold tracking-wider text-[#A78BFA] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#315BFF]" />
            Coming Soon
          </span>
        </div>

        <div className="rounded-3xl border border-[#315BFF]/50 bg-gradient-to-b from-[#101B45]/95 to-[#080D25]/95 p-6 text-center shadow-2xl backdrop-blur">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#315BFF]/65 bg-[#315BFF]/20 text-white shadow-[0_0_24px_rgba(49,91,255,0.4)]">
            <Globe2 className="h-8 w-8 text-[#A78BFA]" />
          </div>

          <h1 className="mt-4 text-xl font-black text-white sm:text-2xl">
            Online Battle &amp; Live Lobby
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#A78BFA] sm:text-sm">
            Public random matchmaking and online friends presence are not yet
            enabled in this phase.
          </p>

          <div className="mt-5 rounded-2xl border border-[#853BFF]/45 bg-[#35146B]/30 p-4 text-left">
            <p className="text-xs font-bold text-white">
              Want to play a match right now?
            </p>
            <p className="mt-1 text-xs text-[#A78BFA]">
              Return to the Home lobby and select{' '}
              <span className="font-bold text-white">Play with Friends</span> to
              create a room or join with a 6-character code.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#315BFF] to-[#853BFF] px-4 py-2.5 text-sm font-black text-white shadow transition hover:brightness-110"
            >
              <Users className="h-4 w-4" />
              Back to Home Lobby
            </button>
          </div>
        </div>
      </div>
    </GameShellLayout>
  );
}
