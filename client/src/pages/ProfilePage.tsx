import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Coins,
  Gem,
  History,
  Layers,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  Trophy,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';
import { getInventoryApi, getTransactionsApi } from '../services/api';
import { useAuth } from '../store/authStore';
import { useGameStore } from '../store/gameStore';
import { UserInventoryCardDto, WalletTransactionDto } from '../types/auth';
import {
  getSavedTableName,
  getUserInitials,
  saveTableName,
} from '../utils/playerProfile';

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, accountProfile, refreshAccount, logout } = useAuth();
  const { resetGameStore } = useGameStore();

  const [tableName, setTableName] = useState(
    () => getSavedTableName(user?.id) || user?.name || ''
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [inventory, setInventory] = useState<UserInventoryCardDto[]>([]);
  const [totalCards, setTotalCards] = useState(0);
  const [transactions, setTransactions] = useState<WalletTransactionDto[]>([]);
  const [loadingAccountData, setLoadingAccountData] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingAccountData(true);
      try {
        const [, invRes, txRes] = await Promise.all([
          refreshAccount(),
          getInventoryApi(),
          getTransactionsApi(20),
        ]);
        if (!active) return;
        setInventory(invRes.cards);
        setTotalCards(invRes.totalCards);
        setTransactions(txRes.transactions);
      } catch {
        // Ignore transient load error
      } finally {
        if (active) setLoadingAccountData(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [refreshAccount]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    saveTableName(user.id, tableName);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      resetGameStore();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const initials = getUserInitials(user?.name);
  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString()
    : '—';

  const wallet = accountProfile?.wallet;
  const stats = accountProfile?.stats;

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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#315BFF]/50 bg-[#101B45] px-3 py-1 text-[11px] font-bold text-[#A78BFA] uppercase">
            <ShieldCheck className="h-3.5 w-3.5" />
            {user?.userCode ?? 'Player Profile'}
          </span>
        </div>

        {/* Account Summary Card */}
        <div className="rounded-3xl border border-[#315BFF]/45 bg-[#080D25]/90 p-5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#853BFF] bg-gradient-to-br from-[#101B45] to-[#35146B] text-xl font-black text-white shadow-[0_0_20px_rgba(133,59,255,0.4)]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-lg font-black text-white">
                  {user?.name}
                </h1>
                <span className="rounded-md border border-[#853BFF]/45 bg-[#35146B]/60 px-2 py-0.5 font-mono text-[10px] font-bold text-[#A78BFA]">
                  {user?.userCode}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#A78BFA]">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#315BFF]" />
                {user?.email}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#A78BFA]/75">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#853BFF]" />
                Joined {memberSince} • Lv. {stats?.level ?? 1} ({stats?.xp ?? 0} XP)
              </p>
            </div>
          </div>

          {/* Permanent Wallet & Stats Grid */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-amber-400/30 bg-[#050611]/75 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                Coins
              </div>
              <p className="mt-1 text-base font-black text-white tabular-nums">
                {(wallet?.coins ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-sky-400/30 bg-[#050611]/75 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                <Gem className="h-3.5 w-3.5" />
                Diamonds
              </div>
              <p className="mt-1 text-base font-black text-white tabular-nums">
                {(wallet?.diamonds ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[#853BFF]/35 bg-[#050611]/75 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#A78BFA]">
                <Layers className="h-3.5 w-3.5" />
                My Cards
              </div>
              <p className="mt-1 text-base font-black text-white tabular-nums">
                {accountProfile?.inventorySummary.totalCardsOwned ?? totalCards}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-400/30 bg-[#050611]/75 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                Wins / Played
              </div>
              <p className="mt-1 text-base font-black text-white tabular-nums">
                {stats?.gamesWon ?? 0} / {stats?.gamesPlayed ?? 0}
              </p>
            </div>
          </div>
        </div>

        {/* Editable Table Display Name */}
        <form
          onSubmit={handleSaveName}
          className="rounded-3xl border border-[#315BFF]/35 bg-[#080D25]/85 p-5 backdrop-blur"
        >
          <label
            htmlFor="profileTableName"
            className="flex items-center gap-2 text-xs font-bold tracking-wider text-white uppercase"
          >
            <User className="h-4 w-4 text-[#A78BFA]" />
            Table Display Name
          </label>
          <p className="mt-1 text-xs text-[#A78BFA]/85">
            Shown to your opponent on the game table and top HUD (defaults to
            your account name).
          </p>
          <div className="mt-3 flex gap-2">
            <input
              id="profileTableName"
              type="text"
              maxLength={24}
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              placeholder={user?.name || 'Player'}
              className="min-w-0 flex-1 rounded-xl border border-[#315BFF]/45 bg-[#050611] px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 focus:border-[#853BFF] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#315BFF] to-[#853BFF] px-4 py-2.5 text-xs font-black text-white transition hover:brightness-110"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4" />
                  Saved
                </>
              ) : (
                'Save'
              )}
            </button>
          </div>
        </form>

        {/* Permanent Card Inventory */}
        <div className="rounded-3xl border border-[#315BFF]/35 bg-[#080D25]/85 p-5 backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-bold tracking-wider text-white uppercase">
              <Layers className="h-4 w-4 text-[#A78BFA]" />
              Card Inventory ({totalCards} Total • {inventory.length} Designs)
            </h2>
          </div>

          {loadingAccountData ? (
            <div className="flex items-center justify-center py-6 text-xs text-[#A78BFA]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading your permanent card collection...
            </div>
          ) : inventory.length === 0 ? (
            <p className="mt-3 text-xs text-[#A78BFA]/80">
              No cards in your permanent inventory yet. Once catalog cards are
              uploaded or collected in matches, they will appear here.
            </p>
          ) : (
            <div className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
              {inventory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#315BFF]/25 bg-[#050611]/80 p-2"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.characterName}
                    className="h-12 w-9 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-white">
                      {item.characterName}
                    </p>
                    <p className="truncate text-[10px] text-[#A78BFA]/75">
                      {item.tagline}
                    </p>
                    <span className="mt-1 inline-block rounded-md bg-[#315BFF]/25 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                      ×{item.quantity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Wallet Transaction History */}
        <div className="rounded-3xl border border-[#315BFF]/35 bg-[#080D25]/85 p-5 backdrop-blur">
          <h2 className="flex items-center gap-2 text-xs font-bold tracking-wider text-white uppercase">
            <History className="h-4 w-4 text-amber-300" />
            Wallet Transaction History
          </h2>
          {transactions.length === 0 ? (
            <p className="mt-3 text-xs text-[#A78BFA]/80">
              No wallet transactions recorded yet.
            </p>
          ) : (
            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050611]/75 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">
                      {tx.description}
                    </p>
                    <p className="text-[10px] text-[#A78BFA]/75">
                      {tx.type} • {new Date(tx.createdAt).toLocaleString()} •{' '}
                      {tx.previousBalance} → {tx.newBalance}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-black tabular-nums ${
                      tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} {tx.currency}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sign Out */}
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex items-center justify-center gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-5 py-3.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          Sign Out
        </button>
      </div>
    </GameShellLayout>
  );
}
