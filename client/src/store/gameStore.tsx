import React, { createContext, useContext, useState } from 'react';
import {
  AuthoritativeGameState,
  LastMatchEventView,
  RoomSessionCredentials,
} from '../types/game';

interface GameContextValue {
  gameState: AuthoritativeGameState | null;
  setGameState: React.Dispatch<
    React.SetStateAction<AuthoritativeGameState | null>
  >;
  session: RoomSessionCredentials | null;
  setSession: React.Dispatch<
    React.SetStateAction<RoomSessionCredentials | null>
  >;
  collectionNotice: LastMatchEventView | null;
  setCollectionNotice: React.Dispatch<
    React.SetStateAction<LastMatchEventView | null>
  >;
  connectionNotice: string | null;
  setConnectionNotice: React.Dispatch<React.SetStateAction<string | null>>;
  errorMessage: string | null;
  setErrorMessage: React.Dispatch<React.SetStateAction<string | null>>;
  resetGameStore: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [gameState, setGameState] = useState<AuthoritativeGameState | null>(
    null
  );
  const [session, setSession] = useState<RoomSessionCredentials | null>(null);
  const [collectionNotice, setCollectionNotice] =
    useState<LastMatchEventView | null>(null);
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetGameStore = () => {
    setGameState(null);
    setSession(null);
    setCollectionNotice(null);
    setConnectionNotice(null);
    setErrorMessage(null);
  };

  return (
    <GameContext.Provider
      value={{
        gameState,
        setGameState,
        session,
        setSession,
        collectionNotice,
        setCollectionNotice,
        connectionNotice,
        setConnectionNotice,
        errorMessage,
        setErrorMessage,
        resetGameStore,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGameStore(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGameStore must be used inside GameProvider');
  }
  return ctx;
}
