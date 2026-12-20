import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  Loader2,
  Trophy,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';
import { claimDailyRewardApi } from '../services/api';
import { useAuth } from '../store/authStore';

export function EventsPage() {
  const navigate = useNavigate();
  const { accountProfile, refreshAccount } = useAuth();

  const [claiming, setClaiming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshAccount();
  }, [refreshAccount]);

  const canClaimDaily = Boolean(accountProfile?.wallet.canClaimDailyReward);
  const coins = accountProfile?.wallet.coins ?? 0;

  const handleClaimDaily = async () => {
    setNotice(null);
    setError(null);
    setClaiming(true);
    try {
      const res = await claimDailyRewardApi();
      setNotice(res.message);
      await refreshAccount();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to claim daily reward.'
      );
    } finally {
      setClaiming(false);
    }
  };

  return (
    <GameShellLayout>
      <div className="flex flex-col gap-4 pb-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#315BFF]/45 bg-[#080D25]/90 px-3 py-2 text-xs font-bold text-white transition hover:border-[#853BFF]"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#853BFF]/55 bg-[#35146B]/70 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            <Coins className="h-3.5 w-3.5" />
            {coins.toLocaleString()} Coins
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
            Claim daily coin bonuses and earn match rewards synced directly to
            your permanent account.
          </p>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#080D25]/85 p-4 backdrop-blur">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#853BFF]/45 bg-[#35146B]/70 text-[#A78BFA]">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Daily Login Reward (+50 Coins)
                </h2>
                <p className="mt-0.5 text-xs text-[#A78BFA]/85">
                  {canClaimDaily
                    ? 'Available now! Claim +50 Coins once every 24 hours.'
                    : 'Already claimed for today. Come back after 24 hours.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!canClaimDaily || claiming}
              onClick={() => void handleClaimDaily()}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black transition ${
                canClaimDaily
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 hover:brightness-110'
                  : 'cursor-not-allowed border border-slate-700 bg-slate-900 text-slate-500'
              }`}
            >
              {claiming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : canClaimDaily ? (
                'Claim'
              ) : (
                'Claimed'
              )}
            </button>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#080D25]/85 p-4 backdrop-blur">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#315BFF]/45 bg-[#101B45] text-white">
              <Trophy className="h-5 w-5 text-[#315BFF]" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Match Victory Rewards
              </h2>
              <p className="mt-0.5 text-xs text-[#A78BFA]/85">
                Every completed multiplayer match grants +50 Coins (winner),
                +20 Coins (draw), or +10 Coins (participation) automatically.
              </p>
            </div>
          </div>
        </div>
      </div>
    </GameShellLayout>
  );
}
