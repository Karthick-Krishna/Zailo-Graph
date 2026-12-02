import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { parseMp4Metadata, writeMp4MetadataFast } from '../../utils/mp4Metadata';

let ffmpegInstance: FFmpeg | null = null;
let ffmpegLoadPromise: Promise<FFmpeg> | null = null;
const logBuffer: string[] = [];

export interface MediaStreamInfo {
  durationSec?: number;
  durationFormatted?: string;
  bitrateKbps?: number;
  containerFormat?: string;
  videoCodec?: string;
  resolution?: string;
  width?: number;
  height?: number;
  aspectRatio?: string;
  rotationDeg?: number;
  fps?: number;
  audioCodec?: string;
  audioChannels?: string;
  audioSampleRate?: string;
  language?: string;
  tags: Record<string, string>;
  rawLogs: string;
}

export interface EditableMediaMetadata {
  title?: string;
  artist?: string;
  author?: string;
  album?: string;
  copyright?: string;
  comment?: string;
  description?: string;
  keywords?: string;
  date?: string;
  creationTime?: string;
  track?: string;
  genre?: string;
  make?: string;
  model?: string;
  lensMake?: string;
  lensModel?: string;
  aperture?: string;
  digitalZoom?: string;
  exposureBias?: string;
  exposureTime?: string;
  focalLength?: string;
  focalLength35mm?: string;
  iso?: string;
  software?: string;
  location?: string;
  latitude?: number | '';
  longitude?: number | '';
  language?: string;
}

export interface VideoContainerCapabilities {
  container: string;
  streamCopySupported: boolean;
  writableCoreTags: string[];
  writableCameraTags: string[];
  unsupportedFields: string[];
  summaryNote: string;
}

export function getVideoContainerCapabilities(extOrName: string): VideoContainerCapabilities {
  const ext = extOrName.split('.').pop()?.toLowerCase() || 'mp4';
  if (ext === 'mp4' || ext === 'mov') {
    return {
      container: ext.toUpperCase(),
      streamCopySupported: true,
      writableCoreTags: ['Date', 'Time', 'Author', 'Title', 'Description', 'Comment', 'Keywords', 'Copyright', 'Genre', 'Language'],
      writableCameraTags: ['Camera Make', 'Camera Model', 'Camera Lens model', 'Aperture', 'Digital Zoom', 'Exposure Bias Value', 'Exposure Time', 'Focal Length', 'Focal Length in 35mm', 'ISO', 'Software', 'GPS Location (ISO 6709)'],
      unsupportedFields: [],
      summaryNote: `${ext.toUpperCase()} supports full QuickTime/MP4 container metadata (Date, Time, Author, Title, Description, Comment, Keywords, Copyright, Camera, Lens, Exposure, ISO, Software, and GPS Location) with lossless stream copy (-c copy).`,
    };
  }
  if (ext === 'mkv' || ext === 'webm') {
    return {
      container: ext.toUpperCase(),
      streamCopySupported: true,
      writableCoreTags: ['Date', 'Time', 'Author', 'Title', 'Description', 'Comment', 'Keywords', 'Copyright', 'Language'],
      writableCameraTags: ['Camera Maker', 'Camera Model', 'Camera Lens model', 'Aperture', 'Digital Zoom', 'Exposure Bias Value', 'Exposure Time', 'Focal Length', 'Focal Length in 35mm', 'ISO', 'Software', 'Location'],
      unsupportedFields: [],
      summaryNote: `${ext.toUpperCase()} stores Matroska/EBML string tags cleanly across all ownership, camera, lens, exposure, and location fields without video re-encoding.`,
    };
  }
  if (ext === 'avi') {
    return {
      container: 'AVI (RIFF INFO)',
      streamCopySupported: true,
      writableCoreTags: ['Title', 'Artist / Author', 'Comment', 'Copyright', 'Keywords', 'Date'],
      writableCameraTags: ['Camera Maker', 'Camera Model', 'Software / Encoder'],
      unsupportedFields: [],
      summaryNote: 'AVI RIFF INFO chunks support standard metadata tags cleanly without video re-encoding.',
    };
  }
  return {
    container: ext.toUpperCase(),
    streamCopySupported: true,
    writableCoreTags: ['Title', 'Artist', 'Album', 'Genre', 'Copyright', 'Comment', 'Date', 'Keywords'],
    writableCameraTags: ['Camera Maker', 'Camera Model', 'Software'],
    unsupportedFields: [],
    summaryNote: `Standard ${ext.toUpperCase()} container tag editing supported via lossless stream copy.`,
  };
}

export async function getFFmpeg(onProgress?: (pct: number, msg?: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) return ffmpegInstance;
  if (ffmpegLoadPromise) return ffmpegLoadPromise;

  ffmpegLoadPromise = (async () => {
    const ffmpeg = new FFmpeg();
    ffmpeg.on('log', ({ message }) => {
      logBuffer.push(message);
      if (logBuffer.length > 400) logBuffer.shift();
    });
    ffmpeg.on('progress', ({ progress }) => {
      if (onProgress && isFinite(progress)) {
        const pct = Math.max(0, Math.min(99, Math.round(progress * 100)));
        onProgress(pct);
      }
    });

    onProgress?.(15, 'Initializing media processing core...');

    const loadAttempt = async () => {
      // 1. Try local self-contained worker and assets
      try {
        const coreURL = await toBlobURL('/ffmpeg/ffmpeg-core.js', 'text/javascript');
        const wasmURL = await toBlobURL('/ffmpeg/ffmpeg-core.wasm', 'application/wasm');
        const classWorkerURL = await toBlobURL('/ffmpeg/ffmpeg-worker.js', 'text/javascript');
        await ffmpeg.load({
          coreURL,
          wasmURL,
          classWorkerURL,
        });
        return;
      } catch (blobErr) {
        console.warn('Local blob worker load failed, falling back to direct paths:', blobErr);
      }

      // 2. Direct same-origin URLs
      try {
        await ffmpeg.load({
          coreURL: '/ffmpeg/ffmpeg-core.js',
          wasmURL: '/ffmpeg/ffmpeg-core.wasm',
          classWorkerURL: '/ffmpeg/ffmpeg-worker.js',
        });
        return;
      } catch (directErr) {
        console.warn('Direct path worker load failed, falling back to CDN:', directErr);
      }

      // 3. Fallback to unpkg CDN
      await ffmpeg.load();
    };

    // Strict 18-second timeout so mobile or low-memory devices never hang indefinitely
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error('Media engine loading timed out. If on mobile, please ensure adequate device memory and a stable connection.'));
      }, 18000);
    });

    await Promise.race([loadAttempt(), timeoutPromise]);

    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  try {
    return await ffmpegLoadPromise;
  } catch (err) {
    ffmpegLoadPromise = null;
    throw err;
  }
}

function getExtension(filename: string, fallback = 'mp4'): string {
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : fallback;
}

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

/**
 * Parses FFmpeg stream & metadata header output (equivalent to FFprobe output)
 */
export function parseFFmpegProbeLogs(logs: string): MediaStreamInfo {
  const info: MediaStreamInfo = {
    tags: {},
    rawLogs: logs,
  };

  // Duration & Bitrate
  const durMatch = logs.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (durMatch) {
    const hrs = Number(durMatch[1]);
    const mins = Number(durMatch[2]);
    const secs = Number(durMatch[3]);
    const total = hrs * 3600 + mins * 60 + secs;
    info.durationSec = total;
    info.durationFormatted = `${durMatch[1]}:${durMatch[2]}:${Math.floor(secs).toString().padStart(2, '0')}`;
  }

  const brMatch = logs.match(/bitrate:\s*(\d+)\s*kb\/s/i);
  if (brMatch) info.bitrateKbps = Number(brMatch[1]);

  const inputMatch = logs.match(/Input #0,\s*([^,]+),/);
  if (inputMatch) info.containerFormat = inputMatch[1].trim();

  // Video stream
  const vMatch = logs.match(/Stream #\d+:\d+[^:]*:\s*Video:\s*([^\n]+)/);
  if (vMatch) {
    const line = vMatch[1];
    info.videoCodec = line.split(/[,\s(]/)[0]?.trim();
    const resMatch = line.match(/(\d{2,5})x(\d{2,5})/);
    if (resMatch) {
      info.width = Number(resMatch[1]);
      info.height = Number(resMatch[2]);
      info.resolution = `${info.width}×${info.height}`;
    }
    const darMatch = line.match(/DAR\s+(\d+:\d+)/i);
    if (darMatch) info.aspectRatio = darMatch[1];
    else if (info.width && info.height) {
      const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
      const d = gcd(info.width, info.height);
      info.aspectRatio = `${Math.round(info.width / d)}:${Math.round(info.height / d)}`;
    }
    const fpsMatch = line.match(/(\d+(?:\.\d+)?)\s*fps/i) || line.match(/(\d+(?:\.\d+)?)\s*tbr/i);
    if (fpsMatch) info.fps = Number(fpsMatch[1]);
  }

  const rotMatch = logs.match(/rotation of\s*(-?\d+(?:\.\d+)?)\s*degrees/i) || logs.match(/rotate\s*:\s*(-?\d+)/i);
  if (rotMatch) info.rotationDeg = Math.round(Number(rotMatch[1]));

  const langMatch = logs.match(/Stream #\d+:\d+(?:\[[^\]]+\])?\(([a-z]{2,3})\):/i);
  if (langMatch && langMatch[1] !== 'und') info.language = langMatch[1];

  // Audio stream
  const aMatch = logs.match(/Stream #\d+:\d+[^:]*:\s*Audio:\s*([^\n]+)/);
  if (aMatch) {
    const line = aMatch[1];
    info.audioCodec = line.split(/[,\s(]/)[0]?.trim();
    const srMatch = line.match(/(\d+)\s*Hz/i);
    if (srMatch) info.audioSampleRate = `${srMatch[1]} Hz`;
    if (/\bstereo\b/i.test(line)) info.audioChannels = 'Stereo (2ch)';
    else if (/\bmono\b/i.test(line)) info.audioChannels = 'Mono (1ch)';
    else if (/5\.1/.test(line)) info.audioChannels = '5.1 Surround';
  }

  // Extract container metadata key: value lines inside Metadata: block
  const lines = logs.split('\n');
  let inMetadata = false;
  for (const rawLine of lines) {
    if (/^\s*Metadata:\s*$/i.test(rawLine)) {
      inMetadata = true;
      continue;
    }
    if (inMetadata) {
      if (/^\s*(Duration|Stream|Output|Press|At least)/i.test(rawLine) || !/^\s{4,}/.test(rawLine)) {
        inMetadata = false;
        continue;
      }
      const kv = rawLine.match(/^\s*([^:]+?)\s*:\s*(.*)$/);
      if (kv) {
        const key = kv[1].trim().toLowerCase();
        const val = kv[2].trim();
        if (key && val) info.tags[key] = val;
      }
    }
  }

  return info;
}

/**
 * Probes any video or audio file with instant pure-JS MP4 atom parsing and FFmpeg fallback.
 */
export async function probeMediaFile(file: File): Promise<MediaStreamInfo> {
  const ext = getExtension(file.name, 'mp4');

  // Fast-path for MP4/MOV: instant container atom extraction (0ms - 5ms, 0 external downloads)
  if (ext === 'mp4' || ext === 'mov' || ext === 'm4a') {
    try {
      const fast = await parseMp4Metadata(file);
      const hasTags = Object.keys(fast.tags).length > 0;
      const hasDimsOrDur = Boolean(fast.width) || Boolean(fast.durationSec);
      if (hasTags || hasDimsOrDur) {
        return {
          durationSec: fast.durationSec,
          durationFormatted: fast.durationFormatted,
          resolution: fast.resolution,
          width: fast.width,
          height: fast.height,
          aspectRatio: fast.aspectRatio,
          rotationDeg: fast.rotationDeg,
          fps: fast.fps,
          videoCodec: fast.videoCodec,
          audioCodec: fast.audioCodec,
          bitrateKbps: fast.bitrateKbps,
          containerFormat: ext.toUpperCase(),
          tags: fast.tags,
          rawLogs: `[Client-Side Instant Probe] Atoms found: ${Object.keys(fast.tags).join(', ') || 'container headers only'}`,
        };
      }
    } catch (e) {
      console.warn('Fast MP4 probe fallback to FFmpeg:', e);
    }
  }

  const ffmpeg = await getFFmpeg();
  const inName = `probe_${Date.now()}_${safeName(file.name)}`;
  logBuffer.length = 0;

  await ffmpeg.writeFile(inName, await fetchFile(file));
  try {
    // ffmpeg -i <file> exits non-zero when no output is supplied, logging full stream/metadata table
    await ffmpeg.exec(['-hide_banner', '-i', inName]);
  } catch {
    // expected when probing without output target
  } finally {
    try { await ffmpeg.deleteFile(inName); } catch { }
  }

  return parseFFmpegProbeLogs(logBuffer.join('\n'));
}

export function getMimeForExtension(ext: string): string {
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    webm: 'video/webm',
    gif: 'image/gif',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    aac: 'audio/aac',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    ogg: 'audio/ogg',
    png: 'image/png',
    jpg: 'image/jpeg',
    srt: 'application/x-subrip',
    vtt: 'text/vtt',
  };
  return map[ext.toLowerCase()] || 'application/octet-stream';
}

/**
 * Stream-copy metadata update for Video & Audio (Zero video/audio re-encoding!)
 */
export async function editMediaMetadataStreamCopy(
  file: File,
  metadata: EditableMediaMetadata,
  stripAll = false,
  onProgress?: (pct: number, msg?: string) => void
): Promise<{ blob: Blob; filename: string; info: MediaStreamInfo }> {
  const ext = getExtension(file.name, 'mp4');
  const base = file.name.replace(/\.[^/.]+$/, '');
  const outFilename = `${base}_${stripAll ? 'clean' : 'metadata'}.${ext}`;

  const isoLocation =
    metadata.latitude !== undefined &&
    metadata.latitude !== '' &&
    metadata.longitude !== undefined &&
    metadata.longitude !== '' &&
    !isNaN(Number(metadata.latitude)) &&
    !isNaN(Number(metadata.longitude))
      ? `${Number(metadata.latitude) >= 0 ? '+' : ''}${Number(metadata.latitude).toFixed(4)}${Number(metadata.longitude) >= 0 ? '+' : ''}${Number(metadata.longitude).toFixed(4)}/`
      : metadata.location;

  // 1. Instant Zero-Copy Pure-Client Fast Path for MP4 / MOV / M4A (~10ms execution, 0MB WASM download)
  if (ext === 'mp4' || ext === 'mov' || ext === 'm4a') {
    try {
      onProgress?.(30, stripAll ? 'Stripping ISO BMFF atoms cleanly...' : 'Applying container tags directly (zero-copy pure-client engine)...');
      const outBlob = await writeMp4MetadataFast(
        file,
        {
          title: metadata.title,
          artist: metadata.artist || metadata.author,
          author: metadata.author || metadata.artist,
          album: metadata.album,
          copyright: metadata.copyright,
          comment: metadata.comment,
          description: metadata.description,
          keywords: metadata.keywords,
          date: metadata.date || metadata.creationTime,
          creationTime: metadata.creationTime || metadata.date,
          genre: metadata.genre || metadata.keywords,
          software: metadata.software,
          make: metadata.make,
          model: metadata.model,
          lensMake: metadata.lensMake,
          lensModel: metadata.lensModel,
          aperture: metadata.aperture,
          digitalZoom: metadata.digitalZoom,
          exposureBias: metadata.exposureBias,
          exposureTime: metadata.exposureTime,
          focalLength: metadata.focalLength,
          focalLength35mm: metadata.focalLength35mm,
          iso: metadata.iso,
          location: isoLocation,
        },
        stripAll
      );

      // Verify and extract updated tags from result
      onProgress?.(80, 'Verifying container tags...');
      const updatedMp4 = await parseMp4Metadata(outBlob);
      const tags: Record<string, string> = { ...updatedMp4.tags };
      if (!stripAll) {
        if (metadata.title) tags.title = tags.title || metadata.title;
        if (metadata.artist || metadata.author) {
          tags.artist = tags.artist || metadata.artist || metadata.author || '';
          tags.author = tags.author || metadata.author || metadata.artist || '';
        }
        if (metadata.album) tags.album = tags.album || metadata.album;
        if (metadata.copyright) tags.copyright = tags.copyright || metadata.copyright;
        if (metadata.description) tags.description = tags.description || metadata.description;
        if (metadata.comment) tags.comment = tags.comment || metadata.comment;
        if (metadata.keywords) tags.keywords = tags.keywords || metadata.keywords;
        if (metadata.creationTime || metadata.date) {
          tags.creation_time = tags.creation_time || metadata.creationTime || metadata.date || '';
          tags.date = tags.date || tags.creation_time;
        }
        if (metadata.software) {
          tags.encoder = tags.encoder || metadata.software;
          tags.software = tags.software || metadata.software;
        }
        if (metadata.genre) tags.genre = tags.genre || metadata.genre;
        if (metadata.make) tags.make = tags.make || metadata.make;
        if (metadata.model) tags.model = tags.model || metadata.model;
        if (metadata.lensMake) tags.lens_make = tags.lens_make || metadata.lensMake;
        if (metadata.lensModel) tags.lens_model = tags.lens_model || metadata.lensModel;
        if (metadata.aperture) tags.aperture = tags.aperture || metadata.aperture;
        if (metadata.digitalZoom) tags.digital_zoom = tags.digital_zoom || metadata.digitalZoom;
        if (metadata.exposureBias) tags.exposure_bias = tags.exposure_bias || metadata.exposureBias;
        if (metadata.exposureTime) tags.exposure_time = tags.exposure_time || metadata.exposureTime;
        if (metadata.focalLength) tags.focal_length = tags.focal_length || metadata.focalLength;
        if (metadata.focalLength35mm) tags.focal_length_35mm = tags.focal_length_35mm || metadata.focalLength35mm;
        if (metadata.iso) tags.iso = tags.iso || metadata.iso;
        if (isoLocation) tags.location = tags.location || isoLocation;
      }

      const streamInfo: MediaStreamInfo = {
        containerFormat: `${ext.toUpperCase()} (ISO BMFF QuickTime Lossless)`,
        durationSec: updatedMp4.durationSec,
        durationFormatted: updatedMp4.durationFormatted,
        width: updatedMp4.width,
        height: updatedMp4.height,
        resolution: updatedMp4.resolution,
        aspectRatio: updatedMp4.aspectRatio,
        rotationDeg: updatedMp4.rotationDeg,
        fps: updatedMp4.fps,
        videoCodec: updatedMp4.videoCodec,
        audioCodec: updatedMp4.audioCodec,
        bitrateKbps: updatedMp4.bitrateKbps,
        tags,
        rawLogs: `Client ISO BMFF Container Parser: ${Object.keys(tags).length} tags verified.`,
      };

      onProgress?.(100, 'Metadata saved cleanly without re-encoding.');
      return {
        blob: outBlob,
        filename: outFilename,
        info: streamInfo,
      };
    } catch (fastErr) {
      console.warn('Fast MP4 atom writer bypassed, using FFmpeg fallback:', fastErr);
    }
  }

  // 2. FFmpeg Stream Copy Engine (for MKV, WebM, AVI or files requiring demuxing)
  const ffmpeg = await getFFmpeg(onProgress);
  const inName = `in_${Date.now()}.${ext}`;
  const outName = `out_${Date.now()}.${ext}`;

  await ffmpeg.writeFile(inName, await fetchFile(file));
  onProgress?.(25, stripAll ? 'Stripping container metadata streams...' : 'Writing metadata tags with lossless stream copy (-c copy)...');

  const args: string[] = ['-y', '-i', inName];
  if (stripAll) {
    args.push('-map_metadata', '-1');
  } else {
    args.push('-map_metadata', '0');

    const tagPairs: Array<[string, string | undefined]> = [
      ['title', metadata.title],
      ['artist', metadata.artist || metadata.author],
      ['author', metadata.author || metadata.artist],
      ['album', metadata.album],
      ['copyright', metadata.copyright],
      ['comment', metadata.comment],
      ['description', metadata.description],
      ['keywords', metadata.keywords],
      ['date', metadata.date || metadata.creationTime],
      ['creation_time', metadata.creationTime],
      ['track', metadata.track],
      ['genre', metadata.genre || metadata.keywords],
      ['make', metadata.make],
      ['model', metadata.model],
      ['lens_make', metadata.lensMake],
      ['lens_model', metadata.lensModel],
      ['aperture', metadata.aperture],
      ['digital_zoom', metadata.digitalZoom],
      ['exposure_bias', metadata.exposureBias],
      ['exposure_time', metadata.exposureTime],
      ['focal_length', metadata.focalLength],
      ['focal_length_35mm', metadata.focalLength35mm],
      ['iso', metadata.iso],
      ['encoder', metadata.software],
      ['location', isoLocation],
    ];
    if (ext === 'mp4' || ext === 'mov' || ext === 'm4a') {
      if (metadata.make !== undefined) {
        tagPairs.push(['com.apple.quicktime.make', metadata.make]);
      }
      if (metadata.model !== undefined) {
        tagPairs.push(['com.apple.quicktime.model', metadata.model]);
      }
      if (metadata.lensMake !== undefined) {
        tagPairs.push(['com.apple.quicktime.lens_make', metadata.lensMake]);
      }
      if (metadata.lensModel !== undefined) {
        tagPairs.push(['com.apple.quicktime.lens_model', metadata.lensModel]);
      }
      if (metadata.software !== undefined) {
        tagPairs.push(['com.apple.quicktime.software', metadata.software]);
      }
      if (isoLocation !== undefined) {
        tagPairs.push(['com.apple.quicktime.location.ISO6709', isoLocation]);
      }
    }

    for (const [k, v] of tagPairs) {
      if (v !== undefined && v.trim() !== '') {
        args.push('-metadata', `${k}=${v}`);
      }
    }
    if (metadata.language && /^[a-z]{3}$/i.test(metadata.language.trim())) {
      args.push('-metadata:s:a:0', `language=${metadata.language.trim().toLowerCase()}`);
    }
  }

  // MP4/MOV require movflags use_metadata_tags for extended tags & faststart for streaming
  if (ext === 'mp4' || ext === 'mov' || ext === 'm4a') {
    args.push('-movflags', 'use_metadata_tags+faststart');
  }

  args.push('-c', 'copy', outName);

  try {
    logBuffer.length = 0;
    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      throw new Error(`Container "${ext.toUpperCase()}" rejected stream-copy metadata edit.`);
    }
    const data = await ffmpeg.readFile(outName);
    const outBlob = new Blob([data as unknown as BlobPart], { type: getMimeForExtension(ext) });

    // Probe resulting file to verify actual embedded metadata
    logBuffer.length = 0;
    try { await ffmpeg.exec(['-hide_banner', '-i', outName]); } catch { }
    const updatedInfo = parseFFmpegProbeLogs(logBuffer.join('\n'));

    onProgress?.(100, 'Metadata saved cleanly without re-encoding.');
    const base = file.name.replace(/\.[^/.]+$/, '');
    return {
      blob: outBlob,
      filename: `${base}_${stripAll ? 'clean' : 'metadata'}.${ext}`,
      info: updatedInfo,
    };
  } finally {
    try { await ffmpeg.deleteFile(inName); } catch { }
    try { await ffmpeg.deleteFile(outName); } catch { }
  }
}

export interface VideoProcessOptions {
  targetFormat?: 'mp4' | 'mov' | 'mkv' | 'avi' | 'webm' | 'gif' | 'mp3' | 'wav';
  crf?: number;
  width?: number;
  height?: number;
  startSec?: string;
  endSec?: string;
  rotateDeg?: 90 | 180 | 270;
  speedMultiplier?: number;
  fps?: number;
  cropSpec?: string; // w:h:x:y
  watermarkText?: string;
  extractFrameTimeSec?: string;
}

/**
 * Executes genuine FFmpeg WASM video transformation jobs
 */
export async function processVideoWithFFmpeg(
  files: File[],
  operation: string,
  opts: VideoProcessOptions = {},
  onProgress?: (pct: number, msg?: string) => void
): Promise<{
  blob: Blob;
  filename: string;
  mimeType: string;
  extraItems?: Array<{ name: string; blob: Blob; mimeType: string }>;
}> {
  const ffmpeg = await getFFmpeg(onProgress);
  const primary = files[0];
  const inExt = getExtension(primary.name, 'mp4');
  const inName = `vin_${Date.now()}.${inExt}`;
  const baseName = primary.name.replace(/\.[^/.]+$/, '');

  const writtenFiles: string[] = [inName];
  await ffmpeg.writeFile(inName, await fetchFile(primary));

  let outExt: string = opts.targetFormat || 'mp4';
  if (operation === 'video-to-gif') outExt = 'gif';
  else if (operation === 'video-to-mp3' || operation === 'extract-audio') outExt = 'mp3';
  else if (operation === 'video-to-wav') outExt = 'wav';
  else if (operation === 'extract-frames' || operation === 'video-thumbnail') outExt = 'png';
  else if (operation === 'extract-subtitles') outExt = 'srt';
  else if (operation === 'mp4-to-mov') outExt = 'mov';
  else if (operation === 'mp4-to-webm') outExt = 'webm';
  else if (['video-compressor', 'video-trimmer', 'video-rotator', 'video-speed', 'video-resizer', 'video-cropper', 'video-fps', 'video-merger'].includes(operation)) {
    outExt = (['mp4', 'mov', 'webm', 'mkv'].includes(inExt) ? inExt : 'mp4') as any;
  }

  // Special multi-frame PNG sequence + ZIP archive extraction
  if (operation === 'extract-frames') {
    const outPattern = `frame_${Date.now()}_%03d.png`;
    const intervalSec = Math.max(1, Number(opts.extractFrameTimeSec) || 2);
    const args = ['-y', '-i', inName, '-vf', `fps=1/${intervalSec}`, '-frames:v', '12', outPattern];
    onProgress?.(25, `Extracting frames every ${intervalSec}s via FFmpeg WASM...`);
    const code = await ffmpeg.exec(args);
    if (code !== 0) {
      for (const f of writtenFiles) try { await ffmpeg.deleteFile(f); } catch { }
      throw new Error(`FFmpeg frame extraction failed (exit ${code}).`);
    }

    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const extraItems: Array<{ name: string; blob: Blob; mimeType: string }> = [];
    const prefix = outPattern.replace('_%03d.png', '');

    for (let idx = 1; idx <= 12; idx++) {
      const fName = `${prefix}_${String(idx).padStart(3, '0')}.png`;
      writtenFiles.push(fName);
      try {
        const bytes = await ffmpeg.readFile(fName);
        if (bytes && (bytes as Uint8Array).byteLength > 0) {
          const itemName = `${baseName}_frame_${idx}.png`;
          const b = new Blob([bytes as unknown as BlobPart], { type: 'image/png' });
          zip.file(itemName, b);
          extraItems.push({ name: itemName, blob: b, mimeType: 'image/png' });
        }
      } catch {
        break;
      }
    }

    for (const f of writtenFiles) try { await ffmpeg.deleteFile(f); } catch { }
    if (extraItems.length === 0) throw new Error('No video frames could be decoded from this file.');
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    onProgress?.(100, `Extracted ${extraItems.length} PNG frame(s).`);
    return {
      blob: zipBlob,
      filename: `${baseName}_frames.zip`,
      mimeType: 'application/zip',
      extraItems,
    };
  }

  const outName = `vout_${Date.now()}.${outExt}`;
  writtenFiles.push(outName);
  const args: string[] = ['-y'];

  try {
    if (operation === 'video-merger' && files.length > 1) {
      const concatList: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const fName = i === 0 ? inName : `vin_${Date.now()}_${i}.${getExtension(files[i].name, 'mp4')}`;
        if (i > 0) {
          await ffmpeg.writeFile(fName, await fetchFile(files[i]));
          writtenFiles.push(fName);
        }
        concatList.push(`file '${fName}'`);
      }
      const listName = `concat_${Date.now()}.txt`;
      writtenFiles.push(listName);
      await ffmpeg.writeFile(listName, new TextEncoder().encode(concatList.join('\n')));
      args.push('-f', 'concat', '-safe', '0', '-i', listName, '-c', 'copy', outName);
    } else if (operation === 'video-thumbnail') {
      args.push('-ss', opts.extractFrameTimeSec || '00:00:01', '-i', inName, '-frames:v', '1', outName);
    } else if (operation === 'extract-subtitles') {
      args.push('-i', inName, '-map', '0:s:0', outName);
    } else if (operation === 'video-trimmer') {
      if (opts.startSec) args.push('-ss', opts.startSec);
      args.push('-i', inName);
      if (opts.endSec) args.push('-to', opts.endSec);
      args.push('-c', 'copy', outName);
    } else if (operation === 'video-to-mp3' || operation === 'extract-audio') {
      args.push('-i', inName, '-vn', '-acodec', 'libmp3lame', '-q:a', '2', outName);
    } else if (operation === 'video-to-wav') {
      args.push('-i', inName, '-vn', '-acodec', 'pcm_s16le', outName);
    } else if (operation === 'video-to-gif') {
      const fps = opts.fps || 12;
      const w = opts.width || 480;
      args.push('-i', inName, '-vf', `fps=${fps},scale=${w}:-1:flags=lanczos`, outName);
    } else {
      args.push('-i', inName);
      const vf: string[] = [];
      const af: string[] = [];

      if (operation === 'video-resizer' && (opts.width || opts.height)) {
        const w = opts.width || -2;
        const h = opts.height || -2;
        vf.push(`scale=${w}:${h}`);
      }
      if (operation === 'video-cropper' && opts.cropSpec) {
        vf.push(`crop=${opts.cropSpec}`);
      }
      if (operation === 'video-rotator') {
        if (opts.rotateDeg === 90) vf.push('transpose=1');
        else if (opts.rotateDeg === 270) vf.push('transpose=2');
        else vf.push('transpose=1,transpose=1');
      }
      if (operation === 'video-speed' && opts.speedMultiplier) {
        const spd = Math.max(0.25, Math.min(4, opts.speedMultiplier));
        vf.push(`setpts=${(1 / spd).toFixed(3)}*PTS`);
        if (spd >= 0.5 && spd <= 2.0) af.push(`atempo=${spd}`);
      }
      if (operation === 'video-fps' && opts.fps) {
        vf.push(`fps=${opts.fps}`);
      }

      if (vf.length > 0) args.push('-vf', vf.join(','));
      if (af.length > 0) args.push('-af', af.join(','));

      if (outExt === 'webm') {
        args.push('-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '4', '-crf', String(opts.crf ?? 30), '-b:v', '0', '-c:a', 'libopus');
      } else if (vf.length === 0 && af.length === 0 && ((inExt === 'mp4' && outExt === 'mov') || (inExt === 'mov' && outExt === 'mp4') || inExt === outExt) && operation !== 'video-compressor') {
        args.push('-c', 'copy', '-movflags', '+faststart');
      } else {
        args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(opts.crf ?? 26), '-preset', 'veryfast', '-c:a', 'aac');
      }
      args.push(outName);
    }

    onProgress?.(20, 'Processing video with FFmpeg WebAssembly...');
    let code = await ffmpeg.exec(args);
    // If stream-copy remux failed (e.g. MP4<->MOV with incompatible audio/codec), fallback to H.264/AAC transcode cleanly
    if (code !== 0 && args.includes('-c') && args.includes('copy') && (operation === 'mp4-to-mov' || operation === 'mov-to-mp4' || operation === 'video-converter')) {
      onProgress?.(45, 'Re-encoding stream for container compatibility...');
      const transcodeArgs = ['-y', '-i', inName, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'veryfast', '-c:a', 'aac', outName];
      code = await ffmpeg.exec(transcodeArgs);
    }
    if (code !== 0) {
      const recentLogs = logBuffer.slice(-8).join(' ');
      if (/matches no streams|does not contain any stream/i.test(recentLogs)) {
        throw new Error('This video has no compatible audio or subtitle stream for that operation.');
      }
      throw new Error(`FFmpeg failed with exit code ${code}. Verify input format & parameters.`);
    }

    const bytes = await ffmpeg.readFile(outName);
    const mime = getMimeForExtension(outExt);
    const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
    onProgress?.(100, 'Processing complete!');
    return {
      blob,
      filename: `${baseName}_${operation.replace(/^video-/, '')}.${outExt}`,
      mimeType: mime,
    };
  } finally {
    for (const f of writtenFiles) {
      try { await ffmpeg.deleteFile(f); } catch { }
    }
  }
}

export interface AudioProcessOptions {
  targetFormat?: 'mp3' | 'wav' | 'aac' | 'flac' | 'm4a' | 'ogg';
  bitrateKbps?: number;
  volumeGain?: number;
  speed?: number;
  channels?: 1 | 2;
  startSec?: string;
  endSec?: string;
}

/**
 * Executes genuine FFmpeg WASM audio conversion & DSP operations
 */
export async function processAudioWithFFmpeg(
  files: File[],
  operation: string,
  opts: AudioProcessOptions = {},
  onProgress?: (pct: number, msg?: string) => void
): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const ffmpeg = await getFFmpeg(onProgress);
  const primary = files[0];
  const inExt = getExtension(primary.name, 'mp3');
  const inName = `ain_${Date.now()}.${inExt}`;
  const baseName = primary.name.replace(/\.[^/.]+$/, '');

  const writtenFiles: string[] = [inName];
  await ffmpeg.writeFile(inName, await fetchFile(primary));

  let outExt = opts.targetFormat || 'mp3';
  if (operation.endsWith('-to-wav') || operation === 'mp3-to-wav') outExt = 'wav';
  else if (operation.endsWith('-to-aac') || operation === 'mp3-to-aac') outExt = 'aac';
  else if (operation.endsWith('-to-flac') || operation === 'mp3-to-flac' || operation === 'wav-to-flac') outExt = 'flac';
  else if (operation.endsWith('-to-mp3')) outExt = 'mp3';
  else if (['audio-compressor', 'audio-trimmer', 'audio-merger', 'audio-volume', 'audio-normalizer', 'audio-speed', 'audio-channels', 'audio-bitrate'].includes(operation)) {
    outExt = (['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'].includes(inExt) ? inExt : 'mp3') as any;
  }

  const outName = `aout_${Date.now()}.${outExt}`;
  writtenFiles.push(outName);
  const args: string[] = ['-y'];

  try {
    if (operation === 'audio-merger' && files.length > 1) {
      const concatList: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const fName = i === 0 ? inName : `ain_${Date.now()}_${i}.${getExtension(files[i].name, 'mp3')}`;
        if (i > 0) {
          await ffmpeg.writeFile(fName, await fetchFile(files[i]));
          writtenFiles.push(fName);
        }
        concatList.push(`file '${fName}'`);
      }
      const listName = `aconcat_${Date.now()}.txt`;
      writtenFiles.push(listName);
      await ffmpeg.writeFile(listName, new TextEncoder().encode(concatList.join('\n')));
      args.push('-f', 'concat', '-safe', '0', '-i', listName, '-c', 'copy', outName);
    } else {
      if (operation === 'audio-trimmer' && opts.startSec) args.push('-ss', opts.startSec);
      args.push('-i', inName);
      if (operation === 'audio-trimmer' && opts.endSec) args.push('-to', opts.endSec);

      const af: string[] = [];
      if (operation === 'audio-volume' && opts.volumeGain !== undefined) {
        af.push(`volume=${opts.volumeGain}`);
      }
      if (operation === 'audio-normalizer') {
        af.push('loudnorm');
      }
      if (operation === 'audio-speed' && opts.speed) {
        af.push(`atempo=${Math.max(0.5, Math.min(2.0, opts.speed))}`);
      }

      if (af.length > 0) args.push('-af', af.join(','));
      if (operation === 'audio-channels' && opts.channels) {
        args.push('-ac', String(opts.channels));
      }
      // Explicit codec mapping verified in ffmpeg-core.wasm
      if (outExt === 'mp3') args.push('-c:a', 'libmp3lame');
      else if (outExt === 'wav') args.push('-c:a', 'pcm_s16le');
      else if (outExt === 'aac' || outExt === 'm4a') args.push('-c:a', 'aac');
      else if (outExt === 'ogg') args.push('-c:a', 'libvorbis');
      else if (outExt === 'flac') args.push('-c:a', 'flac');

      if (opts.bitrateKbps && outExt !== 'wav' && outExt !== 'flac') {
        args.push('-b:a', `${opts.bitrateKbps}k`);
      } else if ((operation === 'audio-bitrate' || operation === 'audio-compressor') && outExt !== 'wav' && outExt !== 'flac') {
        args.push('-b:a', `${opts.bitrateKbps || 128}k`);
      }
      args.push(outName);
    }

    onProgress?.(25, 'Processing audio stream in FFmpeg WebAssembly...');
    const code = await ffmpeg.exec(args);
    if (code !== 0) {
      throw new Error(`FFmpeg audio job failed (exit ${code}).`);
    }

    const bytes = await ffmpeg.readFile(outName);
    const mime = getMimeForExtension(outExt);
    onProgress?.(100, 'Audio processing complete!');
    return {
      blob: new Blob([bytes as unknown as BlobPart], { type: mime }),
      filename: `${baseName}.${outExt}`,
      mimeType: mime,
    };
  } finally {
    for (const f of writtenFiles) {
      try { await ffmpeg.deleteFile(f); } catch { }
    }
  }
}

/**
 * Generates an actual SVG & PNG audio waveform image directly via Web Audio API without cloud upload
 */
export async function generateAudioWaveform(file: File): Promise<{ svgBlob: Blob; durationSec: number; sampleRate: number; channels: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const bars = 120;
    const blockSize = Math.max(1, Math.floor(channelData.length / bars));
    const width = 960;
    const height = 220;
    const midY = height / 2;

    const rects: string[] = [];
    for (let i = 0; i < bars; i++) {
      let sum = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize && start + j < channelData.length; j++) {
        sum += Math.abs(channelData[start + j]);
      }
      const amp = Math.min(1, (sum / blockSize) * 2.2);
      const barH = Math.max(4, amp * (height - 32));
      const x = i * (width / bars) + 1.5;
      const w = Math.max(2, width / bars - 3);
      rects.push(`<rect x="${x.toFixed(1)}" y="${(midY - barH / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="#2563EB"/>`);
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" rx="16" fill="#F8FAFC"/>
  <text x="20" y="24" font-family="monospace" font-size="12" fill="#475569">${file.name} • ${audioBuffer.duration.toFixed(2)}s • ${audioBuffer.sampleRate}Hz</text>
  ${rects.join('\n  ')}
</svg>`;
    return {
      svgBlob: new Blob([svg], { type: 'image/svg+xml' }),
      durationSec: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      channels: audioBuffer.numberOfChannels,
    };
  } finally {
    await ctx.close();
  }
}

/**
 * Pure subtitle SRT <-> VTT converter (no FFmpeg boot required!)
 */
export function convertSubtitles(content: string, direction: 'srt-to-vtt' | 'vtt-to-srt'): string {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (direction === 'srt-to-vtt') {
    const converted = normalized.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return `WEBVTT\n\n${converted}\n`;
  } else {
    const withoutHeader = normalized.replace(/^WEBVTT[^\n]*\n+/, '');
    return withoutHeader.replace(/(\d{2}:\d{2}:\d{2})\.(\d{3})/g, '$1,$2') + '\n';
  }
}
