import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlayerStateView } from '../types/game';
import {
  AudioDeviceOption,
  PlayerVoiceState,
  VoiceConnectionStatus,
} from '../types/voice';

interface VoiceChatBarProps {
  connectionStatus: VoiceConnectionStatus;
  voiceError: string | null;
  micError: string | null;
  micEnabled: boolean;
  isTogglingMic: boolean;
  speakerEnabled: boolean;
  canPlaybackAudio: boolean;
  audioInputDevices: AudioDeviceOption[];
  selectedMicDeviceId: string;
  players: PlayerStateView[];
  myPlayerId?: string;
  playerVoiceMap: Record<string, PlayerVoiceState>;
  onToggleMicrophone: () => void;
  onToggleSpeaker: () => void;
  onEnableAudioPlayback: () => void;
  onSelectMicrophone: (deviceId: string) => void;
  onRetryConnection: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function renderStatusBadge(status: VoiceConnectionStatus) {
  switch (status) {
    case 'connecting':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200">
          <Loader2 className="h-3 w-3 animate-spin" />
          Connecting...
        </span>
      );
    case 'connected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          Connected
        </span>
      );
    case 'reconnecting':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
          <Loader2 className="h-3 w-3 animate-spin" />
          Reconnecting...
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/45 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-200">
          <AlertCircle className="h-3 w-3" />
          Connection failed
        </span>
      );
    case 'unavailable':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600 bg-slate-800/80 px-2.5 py-1 text-[11px] font-bold text-slate-300">
          Voice unconfigured
        </span>
      );
    case 'disconnected':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-bold text-slate-400">
          Disconnected
        </span>
      );
  }
}

export function VoiceChatBar({
  connectionStatus,
  voiceError,
  micError,
  micEnabled,
  isTogglingMic,
  speakerEnabled,
  canPlaybackAudio,
  audioInputDevices,
  selectedMicDeviceId,
  players,
  myPlayerId,
  playerVoiceMap,
  onToggleMicrophone,
  onToggleSpeaker,
  onEnableAudioPlayback,
  onSelectMicrophone,
  onRetryConnection,
}: VoiceChatBarProps) {
  const isVoiceConnected = connectionStatus === 'connected';

  return (
    <section
      aria-label="Room Voice Chat Controls"
      className="rounded-2xl border border-white/10 bg-slate-900/90 px-3.5 py-2.5 shadow-lg backdrop-blur sm:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Voice Title & LiveKit Connection Status */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-200 uppercase">
            <Radio className="h-3.5 w-3.5 text-amber-400" />
            Voice Chat
          </span>
          {renderStatusBadge(connectionStatus)}

          {connectionStatus === 'failed' && (
            <button
              type="button"
              onClick={onRetryConnection}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>

        {/* Center: Player Voice Activity Indicators */}
        <div className="flex flex-wrap items-center gap-2">
          {players.map((player) => {
            const voice = playerVoiceMap[player.id];
            const isSpeaking = Boolean(voice?.isSpeaking);
            const playerMicOn = Boolean(voice?.micEnabled);
            const joinedVoice = Boolean(voice?.joinedVoice);
            const isMe = player.id === myPlayerId;

            return (
              <div
                key={player.id}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1 transition-all ${
                  isSpeaking
                    ? 'border-emerald-400 bg-emerald-500/20 shadow-[0_0_14px_rgba(16,185,129,0.35)]'
                    : joinedVoice
                      ? 'border-slate-700 bg-slate-950/75'
                      : 'border-slate-800 bg-slate-950/40 opacity-75'
                }`}
              >
                <span
                  className={`relative flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black transition ${
                    isSpeaking
                      ? 'bg-emerald-400 text-slate-950 ring-2 ring-emerald-300/80'
                      : player.playerNumber === 1
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-sky-500/25 text-sky-200'
                  }`}
                >
                  {getInitials(player.playerName)}
                </span>

                <span className="max-w-[96px] truncate text-xs font-bold text-slate-100">
                  {player.playerName}
                  {isMe ? ' (You)' : ''}
                </span>

                {playerMicOn ? (
                  <Mic
                    className={`h-3.5 w-3.5 ${
                      isSpeaking
                        ? 'animate-pulse text-emerald-300'
                        : 'text-emerald-400'
                    }`}
                  />
                ) : (
                  <MicOff className="h-3.5 w-3.5 text-slate-500" />
                )}

                {isSpeaking && (
                  <span className="text-[10px] font-extrabold tracking-wide text-emerald-300 uppercase">
                    Speaking
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Mic Toggle, Speaker Toggle & Mic Device Picker */}
        <div className="flex flex-wrap items-center gap-2">
          {!canPlaybackAudio && isVoiceConnected && (
            <button
              type="button"
              onClick={onEnableAudioPlayback}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/30"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Tap to Hear Audio
            </button>
          )}

          {audioInputDevices.length > 0 && isVoiceConnected && (
            <select
              aria-label="Select microphone input device"
              value={selectedMicDeviceId}
              onChange={(e) => onSelectMicrophone(e.target.value)}
              className="max-w-[140px] rounded-xl border border-slate-700 bg-slate-950/90 px-2 py-1.5 text-[11px] font-semibold text-slate-200 outline-none focus:border-amber-400"
            >
              <option value="">Default Mic</option>
              {audioInputDevices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onToggleMicrophone}
            disabled={!isVoiceConnected || isTogglingMic}
            aria-pressed={micEnabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              !isVoiceConnected
                ? 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                : micEnabled
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 shadow-sm shadow-emerald-500/20 hover:bg-emerald-500/30'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400/60 hover:text-white'
            }`}
          >
            {isTogglingMic ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : micEnabled ? (
              <Mic className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <MicOff className="h-3.5 w-3.5 text-rose-300" />
            )}
            <span>{micEnabled ? 'Mic On' : 'Mic Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSpeaker}
            disabled={!isVoiceConnected}
            aria-pressed={speakerEnabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              !isVoiceConnected
                ? 'cursor-not-allowed border-slate-800 bg-slate-900 text-slate-500'
                : speakerEnabled
                  ? 'border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                  : 'border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
            }`}
          >
            {speakerEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-sky-300" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-rose-300" />
            )}
            <span>{speakerEnabled ? 'Speaker On' : 'Muted'}</span>
          </button>
        </div>
      </div>

      {/* Permission / Connection Errors */}
      {(micError || voiceError) && (
        <div
          role="alert"
          className="mt-2 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{micError || voiceError}</span>
        </div>
      )}
    </section>
  );
}
