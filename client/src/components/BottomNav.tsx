import {
  Crown,
  Home,
  Settings,
  ShoppingCart,
  UserCircle2,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

interface NavItem {
  label: string;
  path: string;
  key: 'home' | 'shop' | 'events' | 'profile' | 'settings';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home', path: '/', key: 'home' },
  { label: 'Shop', path: '/shop', key: 'shop' },
  { label: 'Events', path: '/events', key: 'events' },
  { label: 'Profile', path: '/profile', key: 'profile' },
  { label: 'Settings', path: '/settings', key: 'settings' },
];

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const renderIcon = (key: NavItem['key'], isActive: boolean) => {
    const activeCls = isActive
      ? 'text-white'
      : 'text-zinc-400 group-hover:text-white';

    switch (key) {
      case 'home':
        return <Home className={`h-5 w-5 ${activeCls}`} />;
      case 'shop':
        return <ShoppingCart className={`h-5 w-5 ${activeCls}`} />;
      case 'events':
        return <Crown className={`h-5 w-5 ${activeCls}`} />;
      case 'profile':
        return <UserCircle2 className={`h-5 w-5 ${activeCls}`} />;
      case 'settings':
        return <Settings className={`h-5 w-5 ${activeCls}`} />;
    }
  };

  return (
    <nav
      aria-label="Primary Bottom Navigation"
      className="safe-area-pb fixed inset-x-0 bottom-0 z-40 border-t border-white/12 bg-black/88 pt-1 backdrop-blur-xl shadow-[0_-10px_32px_rgba(0,0,0,0.9)]"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path);

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.path)}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                isActive ? 'bg-white/10' : 'hover:bg-white/5'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 h-0.5 w-10 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.6)]"
                />
              )}

              {renderIcon(item.key, isActive)}

              <span
                className={`text-[11px] font-bold tracking-wide transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-zinc-400 group-hover:text-white'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
