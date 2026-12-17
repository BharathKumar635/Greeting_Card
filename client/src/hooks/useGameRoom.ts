import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getOrCreateClientToken,
  getRoomApi,
  joinRoomApi,
  leaveRoomApi,
  loadRoomSession,
  saveRoomSession,
} from '../services/api';
import { disconnectSocket, getSocket } from '../services/socket';
import { useGameStore } from '../store/gameStore';
import {
  AuthoritativeGameState,
  LastMatchEventView,
  RoomSessionCredentials,
} from '../types/game';

interface SocketAckResponse {
  ok: boolean;
  roomCode?: string;
  playerId?: string;
  playerNumber?: 1 | 2;
  sessionToken?: string;
  gameState?: AuthoritativeGameState;
  error?: {
    code: string;
    message: string;
  };
}

export function useGameRoom(roomCodeParam: string) {
  const normalizedCode = roomCodeParam.trim().toUpperCase();
  const {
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
  } = useGameStore();

  const [isLoading, setIsLoading] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isCollecting, setIsCollecting] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showCollectionToast = useCallback(
    (match: LastMatchEventView) => {
      setCollectionNotice(match);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setCollectionNotice(null);
      }, 3600);
    },
    [setCollectionNotice]
  );

  useEffect(() => {
    let isMounted = true;
    setErrorMessage(null);
    setConnectionNotice(null);
    setIsLoading(true);

    const socket = getSocket();

    async function bootstrapRoomConnection() {
      try {
        let activeSession: RoomSessionCredentials | null =
          loadRoomSession(normalizedCode);

        if (!activeSession) {
          const clientToken = getOrCreateClientToken();
          const joined = await joinRoomApi({
            roomCode: normalizedCode,
            sessionToken: clientToken,
          });
          activeSession = {
            roomCode: joined.roomCode,
            playerId: joined.playerId,
            playerNumber: joined.playerNumber,
            sessionToken: joined.sessionToken,
          };
          saveRoomSession(activeSession);
        } else {
          const initial = await getRoomApi(normalizedCode);
          if (isMounted) {
            setGameState(initial);
          }
        }

        if (!isMounted) {
          return;
        }

        setSession(activeSession);

        const joinSocketChannel = () => {
          if (!activeSession) return;
          socket.emit(
            'join_room',
            {
              roomCode: activeSession.roomCode,
              sessionToken: activeSession.sessionToken,
            },
            (ack: SocketAckResponse) => {
              if (!isMounted) return;
              setIsLoading(false);
              if (ack.ok && ack.gameState) {
                setGameState(ack.gameState);
                setErrorMessage(null);
              } else if (ack.error) {
                setErrorMessage(ack.error.message);
              }
            }
          );
        };

        const handleConnect = () => {
          if (!isMounted) return;
          setSocketConnected(true);
          setConnectionNotice(null);
          joinSocketChannel();
        };

        const handleDisconnect = () => {
          if (!isMounted) return;
          setSocketConnected(false);
          setConnectionNotice(
            'Connection lost. Attempting to reconnect to the game room...'
          );
        };

        const handleGameStateUpdated = (state: AuthoritativeGameState) => {
          if (!isMounted) return;
          setGameState(state);
          setIsLoading(false);
        };

        const handleMatchDetected = (payload: {
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setGameState(payload.gameState);
        };

        const handleCardsCollected = (payload: {
          match: LastMatchEventView;
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setIsCollecting(false);
          setGameState(payload.gameState);
          if (payload.match) {
            showCollectionToast(payload.match);
          }
        };

        const handlePlayerDisconnected = (payload: {
          playerName: string;
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setGameState(payload.gameState);
          setConnectionNotice(
            `${payload.playerName} disconnected. Waiting for them to reconnect...`
          );
        };

        const handlePlayerReconnected = (payload: {
          playerName: string;
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setGameState(payload.gameState);
          setConnectionNotice(`${payload.playerName} reconnected!`);
          window.setTimeout(() => {
            if (isMounted) setConnectionNotice(null);
          }, 2500);
        };

        const handlePlayerJoined = (payload: {
          playerName: string;
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setGameState(payload.gameState);
          setConnectionNotice(`${payload.playerName} joined the room!`);
          window.setTimeout(() => {
            if (isMounted) setConnectionNotice(null);
          }, 2500);
        };

        const handlePlayerLeft = (payload: {
          playerName: string;
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setGameState(payload.gameState);
          setConnectionNotice(`${payload.playerName} left the room.`);
        };

        const handleRoomClosed = (payload: {
          closedByName: string;
          gameState: AuthoritativeGameState;
        }) => {
          if (!isMounted) return;
          setGameState(payload.gameState);
          setConnectionNotice(
            `${payload.closedByName} closed the room. Voice chat disconnected.`
          );
        };

        const handleRoomError = (err: { code: string; message: string }) => {
          if (!isMounted) return;
          setErrorMessage(err.message);
          setIsDrawing(false);
          setIsCollecting(false);
        };

        const handleConnectError = (err: Error) => {
          if (!isMounted) return;
          setIsLoading(false);
          if (err.message === 'AUTH_REQUIRED') {
            setErrorMessage('Your session has expired. Please sign in again.');
          } else {
            setConnectionNotice('Unable to connect to real-time server. Retrying...');
          }
        };

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('connect_error', handleConnectError);
        socket.on('game_state_updated', handleGameStateUpdated);
        socket.on('match_detected', handleMatchDetected);
        socket.on('cards_collected', handleCardsCollected);
        socket.on('player_disconnected', handlePlayerDisconnected);
        socket.on('player_reconnected', handlePlayerReconnected);
        socket.on('player_joined', handlePlayerJoined);
        socket.on('player_left', handlePlayerLeft);
        socket.on('room_closed', handleRoomClosed);
        socket.on('room_error', handleRoomError);

        if (socket.connected) {
          setSocketConnected(true);
          joinSocketChannel();
        } else {
          socket.connect();
        }

        return () => {
          socket.off('connect', handleConnect);
          socket.off('disconnect', handleDisconnect);
          socket.off('connect_error', handleConnectError);
          socket.off('game_state_updated', handleGameStateUpdated);
          socket.off('match_detected', handleMatchDetected);
          socket.off('cards_collected', handleCardsCollected);
          socket.off('player_disconnected', handlePlayerDisconnected);
          socket.off('player_reconnected', handlePlayerReconnected);
          socket.off('player_joined', handlePlayerJoined);
          socket.off('player_left', handlePlayerLeft);
          socket.off('room_closed', handleRoomClosed);
          socket.off('room_error', handleRoomError);
        };
      } catch (err) {
        if (!isMounted) return;
        setIsLoading(false);
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to connect to room.'
        );
      }
    }

    let cleanupListeners: (() => void) | undefined;
    bootstrapRoomConnection().then((cleanup) => {
      cleanupListeners = cleanup;
    });

    return () => {
      isMounted = false;
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (cleanupListeners) {
        cleanupListeners();
      }
      disconnectSocket();
    };
  }, [
    normalizedCode,
    setConnectionNotice,
    setErrorMessage,
    setGameState,
    setSession,
    showCollectionToast,
  ]);

  const drawCard = useCallback(() => {
    if (!session || isDrawing || isCollecting) {
      return;
    }

    const socket = getSocket();
    if (!socket.connected) {
      setErrorMessage('Still reconnecting to server. Please wait a moment.');
      return;
    }

    setErrorMessage(null);
    setIsDrawing(true);

    socket.emit(
      'draw_card',
      {
        roomCode: session.roomCode,
        sessionToken: session.sessionToken,
      },
      (ack: { ok: boolean; error?: { code: string; message: string } }) => {
        setIsDrawing(false);
        if (!ack.ok && ack.error) {
          setErrorMessage(ack.error.message);
        }
      }
    );
  }, [isCollecting, isDrawing, session, setErrorMessage]);

  const collectMatch = useCallback(() => {
    if (!session || isCollecting) {
      return;
    }

    const socket = getSocket();
    if (!socket.connected) {
      setErrorMessage('Still reconnecting to server. Please wait a moment.');
      return;
    }

    setErrorMessage(null);
    setIsCollecting(true);

    socket.emit(
      'collect_match',
      {
        roomCode: session.roomCode,
        sessionToken: session.sessionToken,
      },
      (ack: { ok: boolean; error?: { code: string; message: string } }) => {
        setIsCollecting(false);
        if (!ack.ok && ack.error) {
          setErrorMessage(ack.error.message);
        }
      }
    );
  }, [isCollecting, session, setErrorMessage]);

  const leaveRoom = useCallback(
    async (options?: { closeRoom?: boolean }) => {
      const code = session?.roomCode || normalizedCode;
      if (!code) return;
      const socket = getSocket();
      const closeRoom = Boolean(options?.closeRoom);

      if (socket.connected) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const timer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              resolve();
            }
          }, 1200);
          socket.emit(
            'leave_room',
            {
              roomCode: code,
              sessionToken: session?.sessionToken,
              closeRoom,
            },
            () => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                resolve();
              }
            }
          );
        });
      } else {
        try {
          await leaveRoomApi({
            roomCode: code,
            sessionToken: session?.sessionToken,
            closeRoom,
          });
        } catch {
          // Safe fallback if room already closed
        }
      }
    },
    [normalizedCode, session]
  );

  return {
    gameState,
    session,
    collectionNotice,
    connectionNotice,
    errorMessage,
    setErrorMessage,
    isLoading,
    isDrawing,
    isCollecting,
    socketConnected,
    drawCard,
    collectMatch,
    leaveRoom,
  };
}
