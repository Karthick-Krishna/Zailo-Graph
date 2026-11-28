import React, { useEffect, useRef, useState } from 'react';
import {
  Scissors,
  SlidersHorizontal,
  RotateCw,
  Gauge,
  Film,
  Music,
  Camera,
  Play,
  Download,
} from 'lucide-react';

function formatSecToTimestamp(sec: number): string {
  const s = Math.max(0, sec);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = Math.floor(s % 60);
  return [hrs, mins, rem].map(v => String(v).padStart(2, '0')).join(':');
}

export type VideoStudioAction =
  | 'video-trimmer'
  | 'video-resizer'
  | 'video-rotator'
  | 'video-speed'
  | 'video-fps'
  | 'video-compressor'
  | 'video-converter'
  | 'video-to-gif'
  | 'video-to-mp3'
  | 'video-thumbnail';

export type AudioStudioAction =
  | 'audio-converter'
  | 'audio-trimmer'
  | 'audio-volume'
  | 'audio-speed'
  | 'audio-channels'
  | 'audio-compressor'
  | 'audio-normalizer';

interface MediaVisualEditorProps {
  kind: 'video' | 'audio';
  file: File;
  activeAction: string;
  onChangeAction: (action: string) => void;
  startSec: string;
  endSec: string;
  onChangeStart: (v: string) => void;
  onChangeEnd: (v: string) => void;
  rotateDeg: 90 | 180 | 270;
  onChangeRotate: (deg: 90 | 180 | 270) => void;
  mediaTargetFmt: string;
  onChangeTargetFmt: (fmt: string) => void;
  mediaWidth: number;
  onChangeWidth: (w: number) => void;
  mediaSpeed: number;
  onChangeSpeed: (s: number) => void;
  mediaFps: number;
  onChangeFps: (f: number) => void;
  mediaCrf: number;
  onChangeCrf: (c: number) => void;
  audioBitrate: number;
  onChangeAudioBitrate: (b: number) => void;
  audioChannels: 1 | 2;
  onChangeAudioChannels: (c: 1 | 2) => void;
  audioVolume: number;
  onChangeAudioVolume: (v: number) => void;
  isRunning: boolean;
  onRun: () => void;
}

export const MediaVisualEditor: React.FC<MediaVisualEditorProps> = ({
  kind,
  file,
  activeAction,
  onChangeAction,
  startSec,
  endSec,
  onChangeStart,
  onChangeEnd,
  rotateDeg,
  onChangeRotate,
  mediaTargetFmt,
  onChangeTargetFmt,
  mediaWidth,
  onChangeWidth,
  mediaSpeed,
  onChangeSpeed,
  mediaFps,
  onChangeFps,
  mediaCrf,
  onChangeCrf,
  audioBitrate,
  onChangeAudioBitrate,
  audioChannels,
  onChangeAudioChannels,
  audioVolume,
  onChangeAudioVolume,
  isRunning,
  onRun,
}) => {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const mediaElRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setMediaUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const inputClass =
    'w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 min-h-[40px]';

  const videoTabs: Array<{ id: VideoStudioAction; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'video-trimmer', label: 'Trim Clip', icon: Scissors },
    { id: 'video-converter', label: 'Format', icon: Film },
    { id: 'video-compressor', label: 'Shrink Size', icon: SlidersHorizontal },
    { id: 'video-resizer', label: 'Resize', icon: Play },
    { id: 'video-rotator', label: 'Rotate', icon: RotateCw },
    { id: 'video-speed', label: 'Speed', icon: Gauge },
    { id: 'video-to-mp3', label: 'Get Audio', icon: Music },
    { id: 'video-thumbnail', label: 'Snapshot', icon: Camera },
  ];

  const audioTabs: Array<{ id: AudioStudioAction; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'audio-converter', label: 'Format', icon: Music },
    { id: 'audio-trimmer', label: 'Trim Audio', icon: Scissors },
    { id: 'audio-volume', label: 'Volume', icon: SlidersHorizontal },
    { id: 'audio-speed', label: 'Speed', icon: Gauge },
    { id: 'audio-channels', label: 'Mono / Stereo', icon: Play },
    { id: 'audio-compressor', label: 'Shrink Size', icon: Download },
  ];

  const tabs = kind === 'video' ? videoTabs : audioTabs;

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 p-4">
      {/* Studio Feature Group Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-neutral-200 dark:border-neutral-800">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = activeAction === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeAction(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[36px] transition ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 hover:border-blue-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live In-App Player */}
      {mediaUrl && kind === 'video' && (
        <div className="rounded-xl bg-black/95 overflow-hidden flex items-center justify-center max-h-[340px]">
          <video
            ref={el => { mediaElRef.current = el; }}
            src={mediaUrl}
            controls
            onLoadedMetadata={e => {
              const dur = e.currentTarget.duration || 0;
              setDurationSec(dur);
              if (dur > 0 && endSec === '00:00:10') {
                onChangeEnd(formatSecToTimestamp(Math.min(dur, 30)));
              }
            }}
            onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
            style={
              activeAction === 'video-rotator'
                ? { transform: `rotate(${rotateDeg}deg)`, transition: 'transform 150ms' }
                : undefined
            }
            className="max-h-[320px] w-full object-contain"
          />
        </div>
      )}

      {mediaUrl && kind === 'audio' && (
        <div className="p-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2">
          <audio
            ref={el => { mediaElRef.current = el; }}
            src={mediaUrl}
            controls
            onLoadedMetadata={e => {
              const dur = e.currentTarget.duration || 0;
              setDurationSec(dur);
              if (dur > 0 && endSec === '00:00:10') {
                onChangeEnd(formatSecToTimestamp(Math.min(dur, 30)));
              }
            }}
            onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime)}
            className="w-full"
          />
          <div className="flex items-center justify-between text-xs font-mono text-neutral-500">
            <span>Playhead: {formatSecToTimestamp(currentTime)}</span>
            {durationSec > 0 && <span>Length: {formatSecToTimestamp(durationSec)}</span>}
          </div>
        </div>
      )}

      {/* Active Mode Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(activeAction === 'video-trimmer' || activeAction === 'audio-trimmer' || activeAction === 'video-thumbnail') && (
          <>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold">
                  {activeAction === 'video-thumbnail' ? 'Frame Time (HH:MM:SS)' : 'Start Time'}
                </label>
                <button
                  type="button"
                  onClick={() => onChangeStart(formatSecToTimestamp(currentTime))}
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Use Current ({formatSecToTimestamp(currentTime)})
                </button>
              </div>
              <input value={startSec} onChange={e => onChangeStart(e.target.value)} className={inputClass + ' font-mono'} />
            </div>
            {activeAction !== 'video-thumbnail' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold">End Time</label>
                  <button
                    type="button"
                    onClick={() => onChangeEnd(formatSecToTimestamp(currentTime))}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Use Current ({formatSecToTimestamp(currentTime)})
                  </button>
                </div>
                <input value={endSec} onChange={e => onChangeEnd(e.target.value)} className={inputClass + ' font-mono'} />
              </div>
            )}
          </>
        )}

        {(activeAction === 'video-converter' || activeAction === 'audio-converter' || activeAction === 'video-to-mp3') && (
          <div>
            <label className="text-xs font-semibold block mb-1">Save As Format</label>
            <select value={mediaTargetFmt} onChange={e => onChangeTargetFmt(e.target.value)} className={inputClass}>
              {kind === 'video' && activeAction !== 'video-to-mp3' ? (
                <>
                  <option value="mp4">MP4 (Best Compatibility)</option>
                  <option value="mov">MOV (Apple QuickTime)</option>
                  <option value="webm">WebM (Web Video)</option>
                  <option value="mkv">MKV (Matroska)</option>
                  <option value="gif">Animated GIF</option>
                </>
              ) : (
                <>
                  <option value="mp3">MP3 (Standard Audio)</option>
                  <option value="wav">WAV (Uncompressed)</option>
                  <option value="aac">AAC</option>
                  <option value="flac">FLAC (Lossless)</option>
                  <option value="m4a">M4A</option>
                  <option value="ogg">OGG</option>
                </>
              )}
            </select>
          </div>
        )}

        {activeAction === 'video-rotator' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Rotate Angle</label>
            <select value={rotateDeg} onChange={e => onChangeRotate(Number(e.target.value) as any)} className={inputClass}>
              <option value={90}>90° Clockwise</option>
              <option value={180}>180° Upside Down</option>
              <option value={270}>90° Counter-Clockwise</option>
            </select>
          </div>
        )}

        {activeAction === 'video-resizer' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Video Resolution</label>
            <select value={mediaWidth} onChange={e => onChangeWidth(Number(e.target.value))} className={inputClass}>
              <option value={1920}>Full HD (1080p)</option>
              <option value={1280}>HD (720p)</option>
              <option value={854}>Compact (480p)</option>
              <option value={640}>Small Mobile (360p)</option>
            </select>
          </div>
        )}

        {(activeAction === 'video-speed' || activeAction === 'audio-speed') && (
          <div>
            <label className="text-xs font-semibold block mb-1">Playback Speed ({mediaSpeed}x)</label>
            <input type="range" min={0.5} max={2.0} step={0.1} value={mediaSpeed} onChange={e => onChangeSpeed(Number(e.target.value))} className="w-full accent-blue-600" />
          </div>
        )}

        {activeAction === 'video-fps' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Frame Rate (FPS)</label>
            <select value={mediaFps} onChange={e => onChangeFps(Number(e.target.value))} className={inputClass}>
              <option value={24}>24 fps (Cinema)</option>
              <option value={30}>30 fps (Standard)</option>
              <option value={60}>60 fps (Smooth)</option>
            </select>
          </div>
        )}

        {activeAction === 'video-compressor' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Video Size vs Clarity</label>
            <select value={mediaCrf} onChange={e => onChangeCrf(Number(e.target.value))} className={inputClass}>
              <option value={21}>Best Quality (Larger)</option>
              <option value={26}>Balanced (Recommended)</option>
              <option value={32}>Smallest Size</option>
            </select>
          </div>
        )}

        {activeAction === 'audio-volume' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Volume Level ({Math.round(audioVolume * 100)}%)</label>
            <input type="range" min={0.25} max={3.0} step={0.15} value={audioVolume} onChange={e => onChangeAudioVolume(Number(e.target.value))} className="w-full accent-blue-600" />
          </div>
        )}

        {activeAction === 'audio-channels' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Audio Channels</label>
            <select value={audioChannels} onChange={e => onChangeAudioChannels(Number(e.target.value) as 1 | 2)} className={inputClass}>
              <option value={1}>Mono (1 Channel)</option>
              <option value={2}>Stereo (2 Channels)</option>
            </select>
          </div>
        )}

        {activeAction === 'audio-compressor' && (
          <div>
            <label className="text-xs font-semibold block mb-1">Audio Quality (Bitrate)</label>
            <select value={audioBitrate} onChange={e => onChangeAudioBitrate(Number(e.target.value))} className={inputClass}>
              <option value={96}>96 kbps (Compact)</option>
              <option value={128}>128 kbps (Standard)</option>
              <option value={192}>192 kbps (High)</option>
              <option value={320}>320 kbps (Max)</option>
            </select>
          </div>
        )}
      </div>

      <div className="pt-1 flex justify-end">
        <button
          type="button"
          disabled={isRunning}
          onClick={onRun}
          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer min-h-[42px]"
        >
          <Download className="w-4 h-4" />
          <span>{isRunning ? 'Processing...' : 'Apply & Export'}</span>
        </button>
      </div>
    </div>
  );
};
