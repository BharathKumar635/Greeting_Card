export type VoiceConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'failed'
  | 'unavailable';

export interface VoiceTokenData {
  token: string;
  url: string;
  roomName: string;
  identity: string;
  playerId: string;
  playerNumber: 1 | 2;
  participantName: string;
  expiresInSeconds: number;
}

export interface PlayerVoiceState {
  playerId: string;
  playerNumber: 1 | 2;
  playerName: string;
  joinedVoice: boolean;
  micEnabled: boolean;
  isSpeaking: boolean;
  audioLevel: number;
}

export interface AudioDeviceOption {
  deviceId: string;
  label: string;
}
