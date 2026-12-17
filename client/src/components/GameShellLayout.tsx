import React from 'react';
import { BottomNav } from './BottomNav';
import { SpaceBackground } from './SpaceBackground';

interface GameShellLayoutProps {
  children: React.ReactNode;
  fullWidth?: boolean;
}

export function GameShellLayout({
  children,
  fullWidth = false,
}: GameShellLayoutProps) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-black text-white">
      {/* Stationary Dark Space Nebula & Starfield Background */}
      <SpaceBackground />

      {/* Main Content Wrapper */}
      <div
        className={`relative z-10 flex min-h-screen w-full flex-col pb-20 sm:pb-24 ${
          fullWidth ? '' : 'mx-auto max-w-xl px-4 pt-4'
        }`}
      >
        {children}
      </div>

      {/* Fixed Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
