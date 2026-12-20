import { Coins, Gem, Gift, Plus, Settings, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AuthUser } from '../types/auth';
import { getUserInitials } from '../utils/playerProfile';

interface TopProfileHeaderProps {
  user: AuthUser;
  displayName?: string;
  coins?: number;
  diamonds?: number;
  level?: number;
}

/**
 * Independent floating dark-space HUD controls (Profile upper-left, Coins/Diamonds/Settings upper-right,
 * plus separate Online Friends and Rewards chips).
 */
export function TopProfileHeader({
  user,
  displayName,
  coins = 0,
  diamonds = 0,
  level = 1,
}: TopProfileHeaderProps) {
  const navigate = useNavigate();
  const shownName = (displayName && displayName.trim()) || user.name;
  const initials = getUserInitials(shownName);

  return (
    <div className="relative z-30 mx-auto flex w-[90%] max-w-[1440px] items-start justify-between gap-2 pt-3 sm:pt-4">
      {/* Upper-Left: Independent Profile Avatar & Independent Online Friends Control */}
      <div className="flex flex-col items-start gap-2">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          aria-label="Open player profile"
          className="group flex items-center gap-2.5 rounded-full border border-white/15 bg-black/75 py-1 pr-3.5 pl-1 shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-md transition hover:border-white/45 hover:bg-zinc-900/90"
        >
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/35 bg-gradient-to-br from-zinc-800 to-black text-xs font-black tracking-wide text-white sm:h-10 sm:w-10 sm:text-sm">
            {initials}
            <span
              aria-hidden="true"
              className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-black bg-emerald-400"
            />
          </span>

          <span className="flex min-w-0 flex-col text-left">
            <span className="max-w-[108px] truncate text-xs font-extrabold text-white transition group-hover:text-zinc-200 sm:max-w-[160px] sm:text-sm">
              {shownName}
            </span>
            <span className="text-[10px] font-semibold tracking-wider text-zinc-400">
              Lv. {level} • {user.userCode}
            </span>
          </span>
        </button>

        {/* Independent Online Friends Control */}
        <button
          type="button"
          onClick={() => navigate('/online-battle')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1.5 text-[11px] font-bold text-zinc-100 shadow-md backdrop-blur-md transition hover:border-white/40 hover:bg-zinc-900"
        >
          <Users className="h-3.5 w-3.5 text-zinc-300" />
          <span>Online Friends</span>
        </button>
      </div>

      {/* Upper-Right: Independent Coins, Diamonds, Settings Icon & Independent Rewards Control */}
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Independent Coins Element */}
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 py-1 pr-1 pl-2.5 shadow-[0_8px_20px_rgba(0,0,0,0.85)] backdrop-blur-md">
            <Coins className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" />
            <span className="text-[11px] font-extrabold tabular-nums text-white sm:text-xs">
              {coins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              aria-label="Open shop for coins"
              title="Open Shop"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-black transition hover:bg-zinc-200 active:scale-95"
            >
              <Plus className="h-3 w-3 stroke-[3]" />
            </button>
          </div>

          {/* Independent Diamonds Element */}
          <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 py-1 pr-1 pl-2.5 shadow-[0_8px_20px_rgba(0,0,0,0.85)] backdrop-blur-md">
            <Gem className="h-3.5 w-3.5 text-sky-300 sm:h-4 sm:w-4" />
            <span className="text-[11px] font-extrabold tabular-nums text-white sm:text-xs">
              {diamonds.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              aria-label="Open shop for diamonds"
              title="Open Shop"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-black transition hover:bg-zinc-200 active:scale-95"
            >
              <Plus className="h-3 w-3 stroke-[3]" />
            </button>
          </div>

          {/* Independent Settings Icon */}
          <button
            type="button"
            onClick={() => navigate('/settings')}
            aria-label="Open settings"
            title="Settings"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white shadow-[0_8px_20px_rgba(0,0,0,0.85)] backdrop-blur-md transition hover:border-white/45 hover:bg-zinc-900 sm:h-9 sm:w-9"
          >
            <Settings className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </button>
        </div>

        {/* Independent Rewards Control */}
        <button
          type="button"
          onClick={() => navigate('/events')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1.5 text-[11px] font-bold text-zinc-100 shadow-md backdrop-blur-md transition hover:border-white/40 hover:bg-zinc-900"
        >
          <Gift className="h-3.5 w-3.5 text-zinc-300" />
          <span>Rewards</span>
        </button>
      </div>
    </div>
  );
}
