import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Gem,
  Layers,
  Loader2,
  ShoppingCart,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';
import { buyShopPackApi, getShopPacksApi } from '../services/api';
import { useAuth } from '../store/authStore';
import { ShopPackDto } from '../types/auth';

export function ShopPage() {
  const navigate = useNavigate();
  const { accountProfile, refreshAccount } = useAuth();

  const [packs, setPacks] = useState<ShopPackDto[]>([]);
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    void refreshAccount();
    getShopPacksApi()
      .then((list) => setPacks(list))
      .catch(() => {
        // Ignore transient shop load issue
      });
  }, [refreshAccount]);

  const coins = accountProfile?.wallet.coins ?? 0;
  const diamonds = accountProfile?.wallet.diamonds ?? 0;
  const totalCards = accountProfile?.inventorySummary.totalCardsOwned ?? 0;

  const handleBuyPack = async (packId: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setBuyingPackId(packId);
    try {
      const res = await buyShopPackApi(packId);
      setStatusMessage(res.message);
      await refreshAccount();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to complete purchase.'
      );
    } finally {
      setBuyingPackId(null);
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#853BFF]/55 bg-[#35146B]/70 px-3 py-1 text-[11px] font-bold tracking-wider text-[#A78BFA] uppercase">
            <Layers className="h-3.5 w-3.5" />
            {totalCards} Cards Owned
          </span>
        </div>

        <div className="rounded-3xl border border-[#315BFF]/45 bg-[#080D25]/90 p-5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#853BFF]/60 bg-[#35146B]/70 text-[#A78BFA]">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">Card Shop</h1>
              <p className="text-xs text-[#A78BFA]">
                Spend your coins on verified card packs added directly to your
                permanent PostgreSQL inventory.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-[#853BFF]/40 bg-[#050611]/75 p-3">
              <Coins className="h-5 w-5 text-amber-400" />
              <div>
                <p className="text-[11px] font-semibold text-[#A78BFA]">Coins</p>
                <p className="text-sm font-black text-white tabular-nums">
                  {coins.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-[#315BFF]/40 bg-[#050611]/75 p-3">
              <Gem className="h-5 w-5 text-[#A78BFA]" />
              <div>
                <p className="text-[11px] font-semibold text-[#A78BFA]">
                  Diamonds
                </p>
                <p className="text-sm font-black text-white tabular-nums">
                  {diamonds.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <h2 className="text-xs font-bold tracking-wider text-[#A78BFA] uppercase">
            Available Card Packs
          </h2>
          {packs.map((pack) => {
            const canAfford = coins >= pack.priceCoins;
            const isBuying = buyingPackId === pack.id;
            return (
              <div
                key={pack.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#080D25]/85 p-4 backdrop-blur"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#315BFF]/55 bg-[#315BFF]/15 text-[#A78BFA]">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      {pack.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#A78BFA]/85">
                      {pack.description}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canAfford || isBuying}
                  onClick={() => void handleBuyPack(pack.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                    canAfford
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 hover:brightness-110'
                      : 'cursor-not-allowed border border-slate-700 bg-slate-900 text-slate-500'
                  }`}
                >
                  {isBuying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Coins className="h-3.5 w-3.5" />
                  )}
                  {pack.priceCoins}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </GameShellLayout>
  );
}
