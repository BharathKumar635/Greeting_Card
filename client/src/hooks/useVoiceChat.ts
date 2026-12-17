import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioPresets,
  ConnectionState,
  DisconnectReason,
  Participant,
  RemoteAudioTrack,
  RemoteParticipant,
  RemoteTrack,
  RemoteTrackPublication,
  Room,
  RoomEvent,
  Track,
} from 'livekit-client';
import { ApiRequestError, getVoiceTokenApi } from '../services/api';
import { PlayerStateView, RoomStatusType } from '../types/game';
import {
  AudioDeviceOption,
  PlayerVoiceState,
  VoiceConnectionStatus,
} from '../types/voice';

interface AttachedAudioEntry {
  track: RemoteAudioTrack;
  element: HTMLAudioElement;
}

function parsePlayerIdFromIdentity(identity: string): string | null {
  if (identity.startsWith('player:')) {
    return identity.slice('player:'.length);
  }
  return null;
}

function formatMicrophoneError(err: unknown): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Unable to access microphone.';
  const lower = `${name} ${message}`.toLowerCase();

  if (
    lower.includes('notallowed') ||
    lower.includes('permission') ||
    lower.includes('denied')
  ) {
    return 'Microphone permission denied. Please allow microphone access in your browser settings and try again.';
  }
  if (lower.includes('notfound') || lower.includes('no device')) {
    return 'No microphone detected on this device.';
  }
  if (
    lower.includes('notreadable') ||
    lower.includes('trackstart') ||
    lower.includes('in use')
  ) {
    return 'Your microphone is currently in use by another app or browser tab.';
  }
  return message;
}

function isParticipantMicActive(participant: Participant): boolean {
  if (!participant.isMicrophoneEnabled) {
    return false;
  }
  const micPub = participant.getTrackPublication(Track.Source.Microphone);
  if (!micPub) {
    return participant.isMicrophoneEnabled;
  }
  return !micPub.isMuted;
}

export interface UseVoiceChatParams {
  roomCode: string;
  sessionToken?: string;
  roomStatus?: RoomStatusType;
  players: PlayerStateView[];
  myPlayerId?: string;
  enabled: boolean;
}

export function useVoiceChat({
  roomCode,
  sessionToken,
  roomStatus,
  players,
  myPlayerId,
  enabled,
}: UseVoiceChatParams) {
  const [connectionStatus, setConnectionStatus] =
    useState<VoiceConnectionStatus>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(false);
  const [isTogglingMic, setIsTogglingMic] = useState(false);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [canPlaybackAudio, setCanPlaybackAudio] = useState(true);
  const [audioInputDevices, setAudioInputDevices] = useState<
    AudioDeviceOption[]
  >([]);
  const [selectedMicDeviceId, setSelectedMicDeviceId] = useState<string>('');
  const [playerVoiceMap, setPlayerVoiceMap] = useState<
    Record<string, PlayerVoiceState>
  >({});

  const roomRef = useRef<Room | null>(null);
  const activeKeyRef = useRef<string | null>(null);
  const connectingRef = useRef(false);
  const speakerEnabledRef = useRef(true);
  const playersRef = useRef<PlayerStateView[]>(players);
  const audioElementsRef = useRef<Map<string, AttachedAudioEntry>>(new Map());
  const audioContainerRef = useRef<HTMLDivElement | null>(null);

  playersRef.current = players;

  const ensureAudioContainer = useCallback((): HTMLDivElement | null => {
    if (typeof document === 'undefined') {
      return null;
    }
    if (!audioContainerRef.current || !audioContainerRef.current.isConnected) {
      const container = document.createElement('div');
      container.setAttribute('data-voice-audio-container', 'true');
      container.style.display = 'none';
      document.body.appendChild(container);
      audioContainerRef.current = container;
    }
    return audioContainerRef.current;
  }, []);

  const clearAllAttachedAudio = useCallback(() => {
    for (const entry of audioElementsRef.current.values()) {
      try {
        entry.track.detach(entry.element);
      } catch {
        // Ignore cleanup errors on already-disposed tracks
      }
      entry.element.srcObject = null;
      entry.element.remove();
    }
    audioElementsRef.current.clear();
  }, []);

  const syncParticipantVoiceStates = useCallback(
    (room: Room | null, activeSpeakers?: Participant[]) => {
      const nextMap: Record<string, PlayerVoiceState> = {};

      if (!room) {
        setPlayerVoiceMap(nextMap);
        return;
      }

      const activeSpeakerSet = new Set(
        (activeSpeakers ?? room.activeSpeakers).map((p) => p.identity)
      );

      const allParticipants: Participant[] = [
        room.localParticipant,
        ...Array.from(room.remoteParticipants.values()),
      ];

      for (const participant of allParticipants) {
        const playerId = parsePlayerIdFromIdentity(participant.identity);
        if (!playerId) continue;

        const matchingPlayer = playersRef.current.find(
          (p) => p.id === playerId
        );
        const micActive = isParticipantMicActive(participant);
        const speaking =
          micActive &&
          (activeSpeakerSet.has(participant.identity) ||
            participant.isSpeaking);

        nextMap[playerId] = {
          playerId,
          playerNumber: matchingPlayer?.playerNumber ?? 1,
          playerName: matchingPlayer?.playerName ?? participant.name ?? 'Player',
          joinedVoice: true,
          micEnabled: micActive,
          isSpeaking: speaking,
          audioLevel: participant.audioLevel ?? 0,
        };
      }

      setPlayerVoiceMap(nextMap);
    },
    []
  );

  const refreshAudioDevices = useCallback(async () => {
    try {
      const devices = await Room.getLocalDevices('audioinput');
      const mapped = devices
        .filter((d) => Boolean(d.deviceId))
        .map((d, index) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${index + 1}`,
        }));
      setAudioInputDevices(mapped);
    } catch {
      // Browser may hide device labels until mic permission is granted
    }
  }, []);

  const disconnectVoice = useCallback(
    async (nextStatus: VoiceConnectionStatus = 'disconnected') => {
      activeKeyRef.current = null;
      connectingRef.current = false;

      const currentRoom = roomRef.current;
      roomRef.current = null;

      clearAllAttachedAudio();

      if (currentRoom) {
        try {
          await currentRoom.localParticipant.setMicrophoneEnabled(false);
        } catch {
          // Ignore mic stop errors during disconnect
        }
        try {
          await currentRoom.disconnect(true);
        } catch {
          // Ignore disconnect errors
        }
      }

      setMicEnabled(false);
      setIsTogglingMic(false);
      setPlayerVoiceMap({});
      setConnectionStatus(nextStatus);
    },
    [clearAllAttachedAudio]
  );

  const attachRemoteAudioTrack = useCallback(
    (
      track: RemoteTrack,
      publication: RemoteTrackPublication,
      _participant: RemoteParticipant
    ) => {
      if (track.kind !== Track.Kind.Audio) {
        return;
      }

      const remoteAudio = track as RemoteAudioTrack;
      const trackKey =
        publication.trackSid || track.sid || `${Date.now()}-${Math.random()}`;

      // Prevent duplicate audio tracks/elements for the same SID
      const existing = audioElementsRef.current.get(trackKey);
      if (existing) {
        try {
          existing.track.detach(existing.element);
        } catch {
          // Ignore
        }
        existing.element.remove();
        audioElementsRef.current.delete(trackKey);
      }

      const element = remoteAudio.attach() as HTMLAudioElement;
      element.autoplay = true;
      element.setAttribute('playsinline', 'true');
      element.muted = !speakerEnabledRef.current;

      const container = ensureAudioContainer();
      if (container) {
        container.appendChild(element);
      }

      remoteAudio.setVolume(speakerEnabledRef.current ? 1 : 0);
      audioElementsRef.current.set(trackKey, {
        track: remoteAudio,
        element,
      });

      const currentRoom = roomRef.current;
      if (currentRoom) {
        setCanPlaybackAudio(currentRoom.canPlaybackAudio);
      }
    },
    [ensureAudioContainer]
  );

  const detachRemoteAudioTrack = useCallback(
    (
      track: RemoteTrack,
      publication: RemoteTrackPublication
    ) => {
      if (track.kind !== Track.Kind.Audio) {
        return;
      }

      const trackKey = publication.trackSid || track.sid;
      if (trackKey && audioElementsRef.current.has(trackKey)) {
        const entry = audioElementsRef.current.get(trackKey)!;
        try {
          entry.track.detach(entry.element);
        } catch {
          // Ignore
        }
        entry.element.srcObject = null;
        entry.element.remove();
        audioElementsRef.current.delete(trackKey);
      } else {
        const detached = track.detach();
        for (const el of detached) {
          el.remove();
        }
      }
    },
    []
  );

  const connectVoice = useCallback(async () => {
    const normalizedCode = roomCode.trim().toUpperCase();
    if (!normalizedCode || !myPlayerId) {
      return;
    }

    const connectionKey = `${normalizedCode}:${myPlayerId}:${sessionToken ?? ''}`;
    if (
      connectingRef.current ||
      (roomRef.current &&
        activeKeyRef.current === connectionKey &&
        roomRef.current.state !== ConnectionState.Disconnected)
    ) {
      return;
    }

    connectingRef.current = true;
    setVoiceError(null);
    setConnectionStatus('connecting');

    try {
      const tokenData = await getVoiceTokenApi({
        roomCode: normalizedCode,
        sessionToken,
      });

      if (!connectingRef.current) {
        return;
      }

      if (roomRef.current) {
        await disconnectVoice('connecting');
        connectingRef.current = true;
      }

      const room = new Room({
        adaptiveStream: false,
        dynacast: false,
        stopLocalTrackOnUnpublish: true,
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        publishDefaults: {
          dtx: true,
          red: true,
          audioPreset: AudioPresets.speech,
        },
      });

      room
        .on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
          if (roomRef.current !== room) return;
          if (state === ConnectionState.Connecting) {
            setConnectionStatus('connecting');
          } else if (state === ConnectionState.Connected) {
            setConnectionStatus('connected');
            setVoiceError(null);
            setCanPlaybackAudio(room.canPlaybackAudio);
            syncParticipantVoiceStates(room);
            void refreshAudioDevices();
          } else if (
            state === ConnectionState.Reconnecting ||
            state === ConnectionState.SignalReconnecting
          ) {
            setConnectionStatus('reconnecting');
          } else if (state === ConnectionState.Disconnected) {
            setMicEnabled(false);
            setPlayerVoiceMap({});
          }
        })
        .on(RoomEvent.Reconnecting, () => {
          if (roomRef.current !== room) return;
          setConnectionStatus('reconnecting');
        })
        .on(RoomEvent.Reconnected, () => {
          if (roomRef.current !== room) return;
          setConnectionStatus('connected');
          setVoiceError(null);
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
          if (roomRef.current !== room) return;
          clearAllAttachedAudio();
          setMicEnabled(false);
          setPlayerVoiceMap({});
          roomRef.current = null;
          activeKeyRef.current = null;

          if (
            reason === DisconnectReason.ROOM_DELETED ||
            reason === DisconnectReason.PARTICIPANT_REMOVED
          ) {
            setConnectionStatus('disconnected');
          } else if (reason === DisconnectReason.CLIENT_INITIATED) {
            setConnectionStatus('disconnected');
          } else {
            setConnectionStatus('failed');
            setVoiceError('Voice connection dropped. Click Retry to reconnect.');
          }
        })
        .on(RoomEvent.ParticipantConnected, () => {
          if (roomRef.current !== room) return;
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.ParticipantDisconnected, () => {
          if (roomRef.current !== room) return;
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
          if (roomRef.current !== room) return;
          attachRemoteAudioTrack(track, publication, participant);
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.TrackUnsubscribed, (track, publication) => {
          if (roomRef.current !== room) return;
          detachRemoteAudioTrack(track, publication);
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.TrackMuted, (_pub, participant) => {
          if (roomRef.current !== room) return;
          if (participant.isLocal) {
            setMicEnabled(isParticipantMicActive(participant));
          }
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.TrackUnmuted, (_pub, participant) => {
          if (roomRef.current !== room) return;
          if (participant.isLocal) {
            setMicEnabled(isParticipantMicActive(participant));
          }
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.LocalTrackPublished, () => {
          if (roomRef.current !== room) return;
          setMicEnabled(isParticipantMicActive(room.localParticipant));
          syncParticipantVoiceStates(room);
          void refreshAudioDevices();
        })
        .on(RoomEvent.LocalTrackUnpublished, () => {
          if (roomRef.current !== room) return;
          setMicEnabled(isParticipantMicActive(room.localParticipant));
          syncParticipantVoiceStates(room);
        })
        .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
          if (roomRef.current !== room) return;
          syncParticipantVoiceStates(room, speakers);
        })
        .on(RoomEvent.AudioPlaybackStatusChanged, () => {
          if (roomRef.current !== room) return;
          setCanPlaybackAudio(room.canPlaybackAudio);
        })
        .on(RoomEvent.MediaDevicesChanged, () => {
          void refreshAudioDevices();
        })
        .on(RoomEvent.MediaDevicesError, (error: Error) => {
          if (roomRef.current !== room) return;
          setMicError(formatMicrophoneError(error));
          setMicEnabled(false);
          setIsTogglingMic(false);
        });

      roomRef.current = room;
      activeKeyRef.current = connectionKey;

      await room.connect(tokenData.url, tokenData.token, {
        autoSubscribe: true,
      });

      if (roomRef.current !== room) {
        await room.disconnect(true);
        return;
      }

      // Never auto-enable microphone on connect; wait for explicit user action.
      setMicEnabled(false);
      setCanPlaybackAudio(room.canPlaybackAudio);
      setConnectionStatus('connected');
      syncParticipantVoiceStates(room);
      void refreshAudioDevices();
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'VOICE_NOT_CONFIGURED') {
        setConnectionStatus('unavailable');
        setVoiceError(
          'LiveKit credentials are not configured on the server yet.'
        );
      } else if (
        err instanceof ApiRequestError &&
        err.code === 'ROOM_UNAVAILABLE'
      ) {
        setConnectionStatus('disconnected');
        setVoiceError(err.message);
      } else {
        setConnectionStatus('failed');
        setVoiceError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to room voice chat.'
        );
      }
      roomRef.current = null;
      activeKeyRef.current = null;
    } finally {
      connectingRef.current = false;
    }
  }, [
    attachRemoteAudioTrack,
    clearAllAttachedAudio,
    detachRemoteAudioTrack,
    disconnectVoice,
    myPlayerId,
    refreshAudioDevices,
    roomCode,
    sessionToken,
    syncParticipantVoiceStates,
  ]);

  const isRoomActiveForVoice =
    enabled &&
    Boolean(roomCode) &&
    Boolean(myPlayerId) &&
    (roomStatus === 'WAITING' || roomStatus === 'IN_PROGRESS');

  useEffect(() => {
    if (isRoomActiveForVoice) {
      void connectVoice();
    } else {
      void disconnectVoice('disconnected');
    }
  }, [connectVoice, disconnectVoice, isRoomActiveForVoice]);

  useEffect(() => {
    const room = roomRef.current;
    if (room && room.state === ConnectionState.Connected) {
      syncParticipantVoiceStates(room);
    }
  }, [players, syncParticipantVoiceStates]);

  // Clean up LiveKit connection immediately on browser tab close or unmount
  useEffect(() => {
    const handleTabClose = () => {
      const currentRoom = roomRef.current;
      roomRef.current = null;
      activeKeyRef.current = null;
      clearAllAttachedAudio();
      if (currentRoom) {
        void currentRoom.disconnect(true);
      }
    };

    window.addEventListener('pagehide', handleTabClose);
    window.addEventListener('beforeunload', handleTabClose);

    return () => {
      window.removeEventListener('pagehide', handleTabClose);
      window.removeEventListener('beforeunload', handleTabClose);
      void disconnectVoice('disconnected');
      if (audioContainerRef.current) {
        audioContainerRef.current.remove();
        audioContainerRef.current = null;
      }
    };
  }, [clearAllAttachedAudio, disconnectVoice]);

  const toggleMicrophone = useCallback(async () => {
    const room = roomRef.current;
    if (!room || room.state !== ConnectionState.Connected || isTogglingMic) {
      return;
    }

    setMicError(null);
    setIsTogglingMic(true);
    const targetEnabled = !micEnabled;

    try {
      await room.localParticipant.setMicrophoneEnabled(targetEnabled, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        deviceId: selectedMicDeviceId || undefined,
      });
      setMicEnabled(isParticipantMicActive(room.localParticipant));
      syncParticipantVoiceStates(room);
      await refreshAudioDevices();
    } catch (err) {
      setMicError(formatMicrophoneError(err));
      setMicEnabled(false);
    } finally {
      setIsTogglingMic(false);
    }
  }, [
    isTogglingMic,
    micEnabled,
    refreshAudioDevices,
    selectedMicDeviceId,
    syncParticipantVoiceStates,
  ]);

  const toggleSpeaker = useCallback(async () => {
    const nextSpeakerEnabled = !speakerEnabledRef.current;
    speakerEnabledRef.current = nextSpeakerEnabled;
    setSpeakerEnabled(nextSpeakerEnabled);

    for (const entry of audioElementsRef.current.values()) {
      entry.element.muted = !nextSpeakerEnabled;
      entry.track.setVolume(nextSpeakerEnabled ? 1 : 0);
    }

    const room = roomRef.current;
    if (nextSpeakerEnabled && room && !room.canPlaybackAudio) {
      try {
        await room.startAudio();
        setCanPlaybackAudio(room.canPlaybackAudio);
      } catch {
        // Ignore if autoplay still blocked
      }
    }
  }, []);

  const enableAudioPlayback = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.startAudio();
      setCanPlaybackAudio(room.canPlaybackAudio);
    } catch {
      // Ignore
    }
  }, []);

  const selectMicrophone = useCallback(
    async (deviceId: string) => {
      setSelectedMicDeviceId(deviceId);
      setMicError(null);
      const room = roomRef.current;
      if (!room || room.state !== ConnectionState.Connected || !deviceId) {
        return;
      }
      try {
        await room.switchActiveDevice('audioinput', deviceId);
      } catch (err) {
        setMicError(formatMicrophoneError(err));
      }
    },
    []
  );

  const retryConnection = useCallback(() => {
    activeKeyRef.current = null;
    void connectVoice();
  }, [connectVoice]);

  return {
    connectionStatus,
    voiceError,
    micError,
    micEnabled,
    isTogglingMic,
    speakerEnabled,
    canPlaybackAudio,
    audioInputDevices,
    selectedMicDeviceId,
    playerVoiceMap,
    toggleMicrophone,
    toggleSpeaker,
    enableAudioPlayback,
    selectMicrophone,
    retryConnection,
    disconnectVoice,
  };
}
