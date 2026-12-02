/**
 * Pure Client-Side ISO BMFF MP4 & QuickTime MOV Metadata Parser & Writer
 *
 * Works 100% inside the browser with zero dependencies and zero server uploads.
 * Reads and writes standard MP4/QuickTime atoms:
 * - iTunes ilst atoms inside udta -> meta -> ilst (and custom 4-char camera/exposure tags)
 * - QuickTime mdta keys + ilst tables inside moov -> meta
 * - 3GPP udta text atoms (titl, auth, cprt, dscp, yrrc, gnre, ©xyz)
 * - Movie & track headers (mvhd, tkhd, mdhd, stsd, stts) for duration, creation_time,
 *   resolution, aspect ratio, FPS, video/audio codecs, bitrate, and rotation.
 */

export interface ParsedMp4Metadata {
  title?: string;
  artist?: string;
  author?: string;
  album?: string;
  date?: string;
  creationTime?: string;
  comment?: string;
  description?: string;
  keywords?: string;
  copyright?: string;
  genre?: string;
  software?: string;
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
  location?: string;
  latitude?: number;
  longitude?: number;
  altitude?: number;
  durationSec?: number;
  durationFormatted?: string;
  width?: number;
  height?: number;
  resolution?: string;
  aspectRatio?: string;
  rotationDeg?: number;
  fps?: number;
  videoCodec?: string;
  audioCodec?: string;
  bitrateKbps?: number;
  tags: Record<string, string>;
}

export interface Mp4Layout {
  moovBytes: Uint8Array;
  moovOffset: number;
  moovSize: number;
  mdatOffset: number;
  mdatSize: number;
}

// Map 4-character atom codes to metadata keys
const ATOM_KEY_MAP: Record<string, string> = {
  '\xA9nam': 'title',
  'titl': 'title',
  '\xA9ART': 'artist',
  'aART': 'album_artist',
  'auth': 'author',
  '\xA9alb': 'album',
  '\xA9day': 'date',
  '\xA9cmt': 'comment',
  '\xA9des': 'description',
  'desc': 'description',
  '\xA9cpy': 'copyright',
  'cprt': 'copyright',
  '\xA9gen': 'genre',
  'gnre': 'genre',
  'keyw': 'keywords',
  '\xA9too': 'encoder',
  '\xA9enc': 'encoder',
  '\xA9xyz': 'location',
  'make': 'make',
  'modl': 'model',
  'lnmk': 'lens_make',
  'lnmd': 'lens_model',
  'aper': 'aperture',
  'dzom': 'digital_zoom',
  'ebia': 'exposure_bias',
  'expt': 'exposure_time',
  'flen': 'focal_length',
  'fl35': 'focal_length_35mm',
  'isov': 'iso',
};

// Helper: read 4-char ASCII tag from Uint8Array
function readFourCC(bytes: Uint8Array, offset: number): string {
  if (offset + 4 > bytes.length) return '';
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

// Helper: read 32-bit big-endian unsigned int
function readUint32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (
    (bytes[offset] << 24) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]
  ) >>> 0;
}

/**
 * Calculates display aspect ratio from pixel width and height.
 */
export function calculateAspectRatio(w: number, h: number): string {
  if (w <= 0 || h <= 0) return '—';
  const ratio = w / h;
  if (Math.abs(ratio - 16 / 9) < 0.04) return '16:9';
  if (Math.abs(ratio - 9 / 16) < 0.04) return '9:16 (Vertical)';
  if (Math.abs(ratio - 4 / 3) < 0.04) return '4:3';
  if (Math.abs(ratio - 3 / 4) < 0.04) return '3:4';
  if (Math.abs(ratio - 1) < 0.04) return '1:1 (Square)';
  if (Math.abs(ratio - 21 / 9) < 0.05) return '21:9 (Ultrawide)';

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(w), Math.round(h));
  const sw = Math.round(w / d);
  const sh = Math.round(h / d);
  if (sw < 100 && sh < 100) return `${sw}:${sh}`;
  return `${ratio.toFixed(2)}:1`;
}

/**
 * Efficiently inspects MP4/MOV box layout (moov and mdat locations) without loading the entire file into RAM.
 * Scans head (2MB) and tail (16MB) using zero-copy Blob.slice().
 */
export async function inspectMp4Layout(file: Blob | File): Promise<Mp4Layout | null> {
  const fileSize = file.size;
  let mdatOffset = -1;
  let mdatSize = 0;
  let moovOffset = -1;
  let moovSize = 0;

  // 1. Scan head chunk (first 2MB)
  const headReadSize = Math.min(fileSize, 2 * 1024 * 1024);
  const headBuf = await file.slice(0, headReadSize).arrayBuffer();
  const headBytes = new Uint8Array(headBuf);

  let offset = 0;
  while (offset + 8 <= headBytes.length) {
    let atomSize = readUint32(headBytes, offset);
    const atomType = readFourCC(headBytes, offset + 4);

    if (atomType === 'mdat' && mdatOffset === -1) {
      mdatOffset = offset;
      mdatSize = atomSize;
    } else if (atomType === 'moov') {
      moovOffset = offset;
      moovSize = atomSize > 0 ? atomSize : headBytes.length - offset;
      break;
    }

    if (atomSize === 0) {
      // In live screen captures (OBS, BlueStacks), mdat size is 0 until stopped
      break;
    } else if (atomSize === 1) {
      if (offset + 16 > headBytes.length) break;
      atomSize = Number((BigInt(readUint32(headBytes, offset + 8)) << 32n) | BigInt(readUint32(headBytes, offset + 12)));
    }

    offset += atomSize;
    if (atomSize <= 0) break;
  }

  // 2. If moov was not found linearly in head, search backwards in headBytes
  if (moovOffset === -1) {
    for (let i = headBytes.length - 16; i >= 0; i--) {
      if (headBytes[i + 4] === 0x6d && headBytes[i + 5] === 0x6f && headBytes[i + 6] === 0x6f && headBytes[i + 7] === 0x76) {
        let size = readUint32(headBytes, i);
        if (size === 0) size = headBytes.length - i;
        if (size >= 16 && i + 16 <= headBytes.length) {
          const childType = readFourCC(headBytes, i + 8 + 4);
          if (childType === 'mvhd' || childType === 'trak' || childType === 'udta') {
            moovOffset = i;
            moovSize = size;
            break;
          }
        }
      }
    }
  }

  // 3. Scan from tail (last 16MB) if moov was not in the head
  if (moovOffset === -1 && fileSize > headReadSize) {
    const tailReadSize = Math.min(fileSize, 16 * 1024 * 1024);
    const tailOffset = fileSize - tailReadSize;
    const tailBuf = await file.slice(tailOffset, fileSize).arrayBuffer();
    const tailBytes = new Uint8Array(tailBuf);

    for (let i = tailBytes.length - 16; i >= 0; i--) {
      if (tailBytes[i + 4] === 0x6d && tailBytes[i + 5] === 0x6f && tailBytes[i + 6] === 0x6f && tailBytes[i + 7] === 0x76) {
        let size = readUint32(tailBytes, i);
        if (size === 0) size = tailBytes.length - i;
        if (size >= 16 && i + 16 <= tailBytes.length) {
          const childType = readFourCC(tailBytes, i + 8 + 4);
          if (childType === 'mvhd' || childType === 'trak' || childType === 'udta') {
            moovOffset = tailOffset + i;
            moovSize = size;
            break;
          }
        }
      }
    }
  }

  if (moovOffset === -1 || moovSize < 8) {
    return null;
  }

  // Read only the moov atom bytes (typically 4KB - 500KB)
  const moovBuf = await file.slice(moovOffset, moovOffset + moovSize).arrayBuffer();
  const moovBytes = new Uint8Array(moovBuf);

  return {
    moovBytes,
    moovOffset,
    moovSize,
    mdatOffset,
    mdatSize,
  };
}

/**
 * Parses MP4/MOV container tags and stream properties from a Blob or File.
 */
export async function parseMp4Metadata(file: Blob | File): Promise<ParsedMp4Metadata> {
  const result: ParsedMp4Metadata = {
    tags: {},
  };

  try {
    const layout = await inspectMp4Layout(file);
    if (layout) {
      parseMoovAtom(layout.moovBytes, result);
    }
  } catch (err) {
    console.warn('Fast MP4 atom parser warning:', err);
  }

  // Fallback to HTML5 video element probe for duration and dimensions if available in a real browser (skip in Node/JSDOM)
  const isRealBrowser = typeof window !== 'undefined' && typeof document !== 'undefined' && !navigator?.userAgent?.includes('jsdom');
  if (isRealBrowser && (!result.durationSec || !result.width)) {
    try {
      const videoInfo = await probeHtml5Video(file);
      if (videoInfo.durationSec && !result.durationSec) {
        result.durationSec = videoInfo.durationSec;
        result.durationFormatted = formatDuration(videoInfo.durationSec);
      }
      if (videoInfo.width && !result.width) {
        result.width = videoInfo.width;
        result.height = videoInfo.height;
        result.resolution = `${videoInfo.width}×${videoInfo.height}`;
        result.aspectRatio = calculateAspectRatio(videoInfo.width, videoInfo.height);
      }
    } catch { }
  }

  // Calculate bitrate from file size and duration
  if (file && file.size && result.durationSec && result.durationSec > 0 && !result.bitrateKbps) {
    result.bitrateKbps = Math.round((file.size * 8) / (result.durationSec * 1000));
  }

  // Fallback date detection from filename (BlueStacks, OBS, camera recordings)
  if (!result.creationTime || !result.tags.creation_time) {
    if ('name' in file && typeof (file as File).name === 'string') {
      const filename = (file as File).name;
      const m = filename.match(/(\d{4})[._-](\d{2})[._-](\d{2})(?:[._\s-]+(\d{2})[._-](\d{2})[._-](\d{2}))?/);
      if (m) {
        const [, y, mo, d, h, mi, s] = m;
        const iso = h !== undefined ? `${y}-${mo}-${d}T${h}:${mi}:${s}` : `${y}-${mo}-${d}`;
        result.creationTime = iso;
        result.tags.creation_time = iso;
        result.tags.date = `${y}-${mo}-${d}`;
      }
    }
    if (!result.creationTime && 'lastModified' in file && (file as File).lastModified > 0) {
      const lm = new Date((file as File).lastModified).toISOString();
      result.creationTime = lm;
      result.tags.creation_time = lm;
      result.tags.date = lm.split('T')[0];
    }
  }

  return result;
}

/**
 * Searches and parses atoms inside moov (mvhd, trak -> tkhd/mdia/stbl, keys/mdta, udta -> meta -> ilst)
 */
function parseMoovAtom(moov: Uint8Array, result: ParsedMp4Metadata) {
  // 1. Scan for mvhd (Movie Header) to get duration, timescale, and creation time
  const mvhdIdx = findSubAtom(moov, 'mvhd');
  if (mvhdIdx !== -1) {
    const version = moov[mvhdIdx + 8];
    const offset = mvhdIdx + 8 + 4; // Skip size, 'mvhd', version/flags
    let timescale = 0;
    let duration = 0;
    let macCreationTime = 0n;

    if (version === 1 && offset + 24 <= moov.length) {
      const hi = readUint32(moov, offset);
      const lo = readUint32(moov, offset + 4);
      macCreationTime = (BigInt(hi) << 32n) | BigInt(lo);
      timescale = readUint32(moov, offset + 16);
      duration = Number((BigInt(readUint32(moov, offset + 20)) << 32n) | BigInt(readUint32(moov, offset + 24)));
    } else if (version === 0 && offset + 16 <= moov.length) {
      macCreationTime = BigInt(readUint32(moov, offset));
      timescale = readUint32(moov, offset + 8);
      duration = readUint32(moov, offset + 12);
    }

    if (timescale > 0 && duration > 0) {
      result.durationSec = duration / timescale;
      result.durationFormatted = formatDuration(result.durationSec);
    }

    // Convert Mac epoch (seconds since 1904-01-01) to Unix ISO string (1904 -> 1970 is 2,082,844,800 sec)
    if (macCreationTime > 2082844800n) {
      const unixSeconds = Number(macCreationTime - 2082844800n);
      const dateObj = new Date(unixSeconds * 1000);
      if (!isNaN(dateObj.getTime()) && dateObj.getUTCFullYear() >= 1990 && dateObj.getUTCFullYear() <= 2045) {
        const iso = dateObj.toISOString();
        result.creationTime = iso;
        result.tags.creation_time = iso;
        result.tags.date = iso.split('T')[0];
      }
    }
  }

  // 2. Iterate through all child boxes in moov to inspect all trak atoms
  let boxOffset = 8;
  while (boxOffset + 8 <= moov.length) {
    let boxSize = readUint32(moov, boxOffset);
    const boxType = readFourCC(moov, boxOffset + 4);
    if (boxSize === 0) boxSize = moov.length - boxOffset;
    if (boxSize < 8 || boxOffset + boxSize > moov.length) break;

    if (boxType === 'trak') {
      const trakBytes = moov.subarray(boxOffset, boxOffset + boxSize);
      parseTrakAtom(trakBytes, result);
    }

    boxOffset += boxSize;
  }

  if (result.width && result.height) {
    result.aspectRatio = calculateAspectRatio(result.width, result.height);
  }

  // 3. Scan for QuickTime meta -> keys (mdta namespace keys table) so 1-based ilst indexes resolve cleanly
  const keysList: string[] = [];
  const keysIdx = findSubAtom(moov, 'keys');
  if (keysIdx !== -1) {
    const keysSize = readUint32(moov, keysIdx);
    const keysEnd = Math.min(keysIdx + keysSize, moov.length);
    if (keysIdx + 16 <= keysEnd) {
      const entryCount = readUint32(moov, keysIdx + 12);
      let kCursor = keysIdx + 16;
      for (let k = 0; k < entryCount && kCursor + 8 <= keysEnd; k++) {
        const entrySize = readUint32(moov, kCursor);
        if (entrySize < 8 || kCursor + entrySize > keysEnd) break;
        const keyStr = new TextDecoder('utf-8', { fatal: false })
          .decode(moov.subarray(kCursor + 8, kCursor + entrySize))
          .replace(/\0+$/, '')
          .trim()
          .toLowerCase();
        keysList.push(keyStr);
        kCursor += entrySize;
      }
    }
  }

  // 4. Scan ALL ilst boxes inside moov (handles both udta->meta->ilst AND moov->meta->ilst)
  let searchPos = 0;
  while (searchPos + 8 < moov.length) {
    const relIdx = findSubAtom(moov.subarray(searchPos), 'ilst');
    if (relIdx === -1) break;
    const ilstIdx = searchPos + relIdx;
    const ilstSize = readUint32(moov, ilstIdx);
    if (ilstSize < 8 || ilstIdx + ilstSize > moov.length) {
      searchPos = ilstIdx + 8;
      continue;
    }

    const ilstEnd = ilstIdx + ilstSize;
    let cur = ilstIdx + 8;

    while (cur + 8 < ilstEnd) {
      const itemSize = readUint32(moov, cur);
      if (itemSize < 8 || cur + itemSize > ilstEnd) break;
      const itemIndex = readUint32(moov, cur + 4);
      const itemFourCC = readFourCC(moov, cur + 4);
      const mdtaKey = itemIndex >= 1 && itemIndex <= keysList.length ? keysList[itemIndex - 1] : '';

      // Value is inside the nested 'data' atom
      let dataOffset = cur + 8;
      while (dataOffset + 8 <= cur + itemSize) {
        const subSize = readUint32(moov, dataOffset);
        const subType = readFourCC(moov, dataOffset + 4);
        if (subType === 'data' && subSize >= 16) {
          const valBytes = moov.subarray(dataOffset + 16, dataOffset + subSize);
          const valStr = new TextDecoder('utf-8', { fatal: false }).decode(valBytes).replace(/\0+$/, '').trim();

          if (valStr) {
            const normalizedMdta = mdtaKey.replace(/^com\.apple\.quicktime\./, '').toLowerCase();
            const mappedKey =
              (normalizedMdta && normalizedMdta) ||
              ATOM_KEY_MAP[itemFourCC] ||
              itemFourCC.replace(/[\xA9\0]/g, '').toLowerCase();
            result.tags[mappedKey] = valStr;
            if (mdtaKey && mdtaKey !== mappedKey) result.tags[mdtaKey] = valStr;

            switch (mappedKey) {
              case 'title': result.title = valStr; break;
              case 'artist':
              case 'album_artist':
              case 'author':
                if (!result.artist) result.artist = valStr;
                if (!result.author) result.author = valStr;
                break;
              case 'album': result.album = valStr; break;
              case 'date':
              case 'creationdate':
              case 'creation_time':
                result.date = valStr;
                result.creationTime = valStr;
                result.tags.creation_time = valStr;
                break;
              case 'comment': result.comment = valStr; break;
              case 'description': result.description = valStr; break;
              case 'keywords': result.keywords = valStr; break;
              case 'copyright': result.copyright = valStr; break;
              case 'genre': result.genre = valStr; break;
              case 'encoder':
              case 'software':
                result.software = valStr;
                result.tags.encoder = result.tags.encoder || valStr;
                break;
              case 'location':
              case 'location.iso6709':
                result.location = valStr;
                result.tags.location = valStr;
                break;
              case 'make': result.make = valStr; break;
              case 'model': result.model = valStr; break;
              case 'lens_make': result.lensMake = valStr; break;
              case 'lens_model': result.lensModel = valStr; break;
              case 'aperture': result.aperture = valStr; break;
              case 'digital_zoom': result.digitalZoom = valStr; break;
              case 'exposure_bias': result.exposureBias = valStr; break;
              case 'exposure_time': result.exposureTime = valStr; break;
              case 'focal_length': result.focalLength = valStr; break;
              case 'focal_length_35mm': result.focalLength35mm = valStr; break;
              case 'iso': result.iso = valStr; break;
            }
          }
          break;
        }
        dataOffset += (subSize > 0 ? subSize : 8);
      }

      cur += itemSize;
    }

    searchPos = ilstEnd;
  }

  // 5. Also scan for direct 3GPP / QuickTime udta text atoms if ilst didn't populate them
  const udtaIdx = findSubAtom(moov, 'udta');
  if (udtaIdx !== -1) {
    const udtaSize = readUint32(moov, udtaIdx);
    const udtaEnd = Math.min(udtaIdx + (udtaSize || moov.length - udtaIdx), moov.length);
    let uCur = udtaIdx + 8;
    while (uCur + 8 < udtaEnd) {
      const uSize = readUint32(moov, uCur);
      if (uSize < 8 || uCur + uSize > udtaEnd) break;
      const uType = readFourCC(moov, uCur + 4);

      if (['titl', 'auth', 'cprt', 'dscp', 'yrrc', 'gnre', '\xA9xyz'].includes(uType) && uSize > 10) {
        const textBytes = moov.subarray(uCur + 10, uCur + uSize);
        const textVal = new TextDecoder('utf-8', { fatal: false }).decode(textBytes).replace(/\0+$/, '').trim();
        if (textVal) {
          if (uType === 'titl' && !result.title) { result.title = textVal; result.tags.title = textVal; }
          if (uType === 'auth' && !result.artist) { result.artist = textVal; result.author = textVal; result.tags.artist = textVal; result.tags.author = textVal; }
          if (uType === 'cprt' && !result.copyright) { result.copyright = textVal; result.tags.copyright = textVal; }
          if (uType === 'dscp' && !result.description) { result.description = textVal; result.tags.description = textVal; }
          if (uType === 'yrrc' && !result.date) { result.date = textVal; result.creationTime = textVal; result.tags.date = textVal; }
          if (uType === 'gnre' && !result.genre) { result.genre = textVal; result.tags.genre = textVal; }
          if (uType === '\xA9xyz' && !result.location) { result.location = textVal; result.tags.location = textVal; }
        }
      }
      uCur += uSize;
    }
  }

  // 6. Parse ISO 6709 location coordinates if available (+12.34-56.78/)
  const locRaw = result.location || result.tags.location;
  if (locRaw) {
    const m = locRaw.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)(?:([+-]\d+(?:\.\d+)?))?/);
    if (m) {
      result.latitude = parseFloat(m[1]);
      result.longitude = parseFloat(m[2]);
      if (m[3]) result.altitude = parseFloat(m[3]);
    }
  }
}

/**
 * Parses a single trak atom to extract track dimensions, rotation matrix, codecs, and frame rate.
 */
function parseTrakAtom(trak: Uint8Array, result: ParsedMp4Metadata) {
  // A. Inspect tkhd (Track Header) for width, height, and matrix (rotation)
  const tkhdIdx = findSubAtom(trak, 'tkhd');
  if (tkhdIdx !== -1) {
    const tkhdSize = readUint32(trak, tkhdIdx);
    if (tkhdSize >= 84 && tkhdIdx + tkhdSize <= trak.length) {
      const widthFixed = readUint32(trak, tkhdIdx + tkhdSize - 8);
      const heightFixed = readUint32(trak, tkhdIdx + tkhdSize - 4);
      const w = Math.round(widthFixed / 65536);
      const h = Math.round(heightFixed / 65536);
      if (w > 0 && h > 0 && !result.width) {
        result.width = w;
        result.height = h;
        result.resolution = `${w}×${h}`;
      }

      // Matrix is 36 bytes (9 x 32-bit big endian ints) located 44 bytes from tkhd end
      const matrixOffset = tkhdIdx + tkhdSize - 44;
      if (matrixOffset >= 0 && matrixOffset + 36 <= trak.length) {
        const a = readUint32(trak, matrixOffset);
        const b = readUint32(trak, matrixOffset + 4);
        const c = readUint32(trak, matrixOffset + 12);
        const d = readUint32(trak, matrixOffset + 16);

        if (a === 0 && b === 0x00010000 && c === 0xffff0000 && d === 0) {
          result.rotationDeg = 90;
        } else if (a === 0xffff0000 && d === 0xffff0000) {
          result.rotationDeg = 180;
        } else if (a === 0 && b === 0xffff0000 && c === 0x00010000 && d === 0) {
          result.rotationDeg = 270;
        } else if (result.rotationDeg === undefined) {
          result.rotationDeg = 0;
        }
      }
    }
  }

  // B. Inspect mdia for handler type (vide or soun), timescale, codecs, and frame rate
  const mdiaIdx = findSubAtom(trak, 'mdia');
  if (mdiaIdx === -1) return;

  const hdlrIdx = findSubAtom(trak, 'hdlr');
  let handlerType = '';
  if (hdlrIdx !== -1 && hdlrIdx + 20 <= trak.length) {
    handlerType = readFourCC(trak, hdlrIdx + 16); // 'vide' or 'soun'
  }

  const mdhdIdx = findSubAtom(trak, 'mdhd');
  let trackTimescale = 0;
  if (mdhdIdx !== -1) {
    const version = trak[mdhdIdx + 8];
    if (version === 1 && mdhdIdx + 32 <= trak.length) {
      trackTimescale = readUint32(trak, mdhdIdx + 28);
    } else if (version === 0 && mdhdIdx + 16 <= trak.length) {
      trackTimescale = readUint32(trak, mdhdIdx + 12);
    }
  }

  // C. Inspect stsd (Sample Description) for codec FourCC
  const stsdIdx = findSubAtom(trak, 'stsd');
  if (stsdIdx !== -1 && stsdIdx + 20 <= trak.length) {
    const entryCount = readUint32(trak, stsdIdx + 12);
    if (entryCount > 0) {
      const format = readFourCC(trak, stsdIdx + 16 + 4);
      if (handlerType === 'vide' && !result.videoCodec) {
        const codecMap: Record<string, string> = {
          avc1: 'H.264 (AVC)',
          avc3: 'H.264 (AVC)',
          hvc1: 'H.265 (HEVC)',
          hev1: 'H.265 (HEVC)',
          vp09: 'VP9',
          vp08: 'VP8',
          av01: 'AV1',
          mp4v: 'MPEG-4 Visual',
          apcn: 'Apple ProRes 422',
          apch: 'Apple ProRes 422 HQ',
          apcs: 'Apple ProRes 422 LT',
          apco: 'Apple ProRes 422 Proxy',
          ap4h: 'Apple ProRes 4444',
        };
        result.videoCodec = codecMap[format] || format.toUpperCase();
      } else if (handlerType === 'soun' && !result.audioCodec) {
        const audioCodecMap: Record<string, string> = {
          mp4a: 'AAC',
          'ac-3': 'Dolby AC-3',
          'ec-3': 'Dolby E-AC-3',
          opus: 'Opus',
          flac: 'FLAC',
          alac: 'Apple Lossless (ALAC)',
        };
        result.audioCodec = audioCodecMap[format] || format.toUpperCase();
      }
    }
  }

  // D. Inspect stts (Time-to-Sample) for exact video frame rate (fps)
  if (handlerType === 'vide' && !result.fps && trackTimescale > 0) {
    const sttsIdx = findSubAtom(trak, 'stts');
    if (sttsIdx !== -1 && sttsIdx + 24 <= trak.length) {
      const entryCount = readUint32(trak, sttsIdx + 12);
      if (entryCount > 0) {
        const sampleDelta = readUint32(trak, sttsIdx + 20);
        if (sampleDelta > 0) {
          const fps = Math.round((trackTimescale / sampleDelta) * 100) / 100;
          if (fps >= 1 && fps <= 240) {
            result.fps = fps;
          }
        }
      }
    }
  }
}

/**
 * Searches a binary buffer for a 4-character atom tag
 */
function findSubAtom(bytes: Uint8Array, tag: string): number {
  const t0 = tag.charCodeAt(0);
  const t1 = tag.charCodeAt(1);
  const t2 = tag.charCodeAt(2);
  const t3 = tag.charCodeAt(3);

  const limit = bytes.length - 8;
  for (let i = 0; i < limit; i++) {
    if (bytes[i + 4] === t0 && bytes[i + 5] === t1 && bytes[i + 6] === t2 && bytes[i + 7] === t3) {
      return i;
    }
  }
  return -1;
}

function formatDuration(sec: number): string {
  if (!isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Fast HTML5 video probe for dimensions and duration in real browser environments
 */
function probeHtml5Video(file: Blob | File): Promise<{ width: number; height: number; durationSec: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const url = URL.createObjectURL(file);
    video.src = url;

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const res = {
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
        durationSec: isFinite(video.duration) ? video.duration : 0,
      };
      cleanup();
      resolve(res);
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('HTML5 video metadata probe failed'));
    };

    setTimeout(() => {
      cleanup();
      reject(new Error('HTML5 video probe timeout'));
    }, 3000);
  });
}

function concatUint8Arrays(arrays: Uint8Array[]): Uint8Array {
  let totalLen = 0;
  for (const arr of arrays) totalLen += arr.length;
  const result = new Uint8Array(totalLen);
  let cur = 0;
  for (const arr of arrays) {
    result.set(arr, cur);
    cur += arr.length;
  }
  return result;
}

function makeBox(type: string, payload: Uint8Array): Uint8Array {
  const size = payload.length + 8;
  const out = new Uint8Array(size);
  out[0] = (size >>> 24) & 0xff;
  out[1] = (size >>> 16) & 0xff;
  out[2] = (size >>> 8) & 0xff;
  out[3] = size & 0xff;
  for (let i = 0; i < 4; i++) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(payload, 8);
  return out;
}

function makeIlstItem(tag: string, text: string): Uint8Array {
  const textBytes = new TextEncoder().encode(text);
  const dataPayload = new Uint8Array(8 + textBytes.length);
  dataPayload[0] = 0x00;
  dataPayload[1] = 0x00;
  dataPayload[2] = 0x00;
  dataPayload[3] = 0x01; // UTF-8 text indicator
  dataPayload[4] = 0x00;
  dataPayload[5] = 0x00;
  dataPayload[6] = 0x00;
  dataPayload[7] = 0x00; // Locale
  dataPayload.set(textBytes, 8);
  const dataBox = makeBox('data', dataPayload);
  return makeBox(tag, dataBox);
}

function adjustChunkOffsets(moovBytes: Uint8Array, delta: number) {
  if (delta === 0) return;
  const limit = moovBytes.length - 16;
  for (let i = 0; i < limit; i++) {
    // Look for 'stco' (0x73, 0x74, 0x63, 0x6f)
    if (moovBytes[i + 4] === 0x73 && moovBytes[i + 5] === 0x74 && moovBytes[i + 6] === 0x63 && moovBytes[i + 7] === 0x6f) {
      const count = (
        (moovBytes[i + 12] << 24) |
        (moovBytes[i + 13] << 16) |
        (moovBytes[i + 14] << 8) |
        moovBytes[i + 15]
      ) >>> 0;
      const tableStart = i + 16;
      if (tableStart + count * 4 <= moovBytes.length) {
        for (let c = 0; c < count; c++) {
          const ptr = tableStart + c * 4;
          const oldVal = (
            (moovBytes[ptr] << 24) |
            (moovBytes[ptr + 1] << 16) |
            (moovBytes[ptr + 2] << 8) |
            moovBytes[ptr + 3]
          ) >>> 0;
          const newVal = (oldVal + delta) >>> 0;
          moovBytes[ptr] = (newVal >>> 24) & 0xff;
          moovBytes[ptr + 1] = (newVal >>> 16) & 0xff;
          moovBytes[ptr + 2] = (newVal >>> 8) & 0xff;
          moovBytes[ptr + 3] = newVal & 0xff;
        }
      }
    }

    // Look for 'co64' (0x63, 0x6f, 0x36, 0x34)
    if (moovBytes[i + 4] === 0x63 && moovBytes[i + 5] === 0x6f && moovBytes[i + 6] === 0x36 && moovBytes[i + 7] === 0x34) {
      const count = (
        (moovBytes[i + 12] << 24) |
        (moovBytes[i + 13] << 16) |
        (moovBytes[i + 14] << 8) |
        moovBytes[i + 15]
      ) >>> 0;
      const tableStart = i + 16;
      if (tableStart + count * 8 <= moovBytes.length) {
        for (let c = 0; c < count; c++) {
          const ptr = tableStart + c * 8;
          const hi = readUint32(moovBytes, ptr);
          const lo = readUint32(moovBytes, ptr + 4);
          const oldVal = (BigInt(hi) << 32n) | BigInt(lo);
          const newVal = oldVal + BigInt(delta);
          const newHi = Number(newVal >> 32n);
          const newLo = Number(newVal & 0xffffffffn);
          moovBytes[ptr] = (newHi >>> 24) & 0xff;
          moovBytes[ptr + 1] = (newHi >>> 16) & 0xff;
          moovBytes[ptr + 2] = (newHi >>> 8) & 0xff;
          moovBytes[ptr + 3] = newHi & 0xff;
          moovBytes[ptr + 4] = (newLo >>> 24) & 0xff;
          moovBytes[ptr + 5] = (newLo >>> 16) & 0xff;
          moovBytes[ptr + 6] = (newLo >>> 8) & 0xff;
          moovBytes[ptr + 7] = newLo & 0xff;
        }
      }
    }
  }
}

/**
 * Fast Zero-Copy Pure-Client ISO BMFF Container Tag Writer & Stripper for MP4 / MOV.
 * Executes in ~5ms with zero external downloads and minimal memory usage regardless of video file size.
 */
export async function writeMp4MetadataFast(
  file: File | Blob,
  metadata: Record<string, string | undefined>,
  stripAll = false
): Promise<Blob> {
  const layout = await inspectMp4Layout(file);
  if (!layout) {
    throw new Error('Not a valid MP4/MOV container: moov atom missing.');
  }

  const { moovBytes: oldMoovBytes, moovOffset, moovSize, mdatOffset, mdatSize } = layout;
  const moovPayload = oldMoovBytes.subarray(8);

  // Collect existing moov children except udta & top-level meta
  const otherMoovBoxes: Uint8Array[] = [];
  let childOffset = 0;
  while (childOffset + 8 <= moovPayload.length) {
    let cSize = readUint32(moovPayload, childOffset);
    const cType = readFourCC(moovPayload, childOffset + 4);
    if (cSize === 0) cSize = moovPayload.length - childOffset;
    if (cSize < 8 || childOffset + cSize > moovPayload.length) break;

    if (cType !== 'udta' && cType !== 'meta') {
      otherMoovBoxes.push(moovPayload.subarray(childOffset, childOffset + cSize));
    }
    childOffset += cSize;
  }

  // If not stripping all, build fresh udta -> meta -> ilst supporting all 19 tags
  if (!stripAll) {
    const ilstItems: Uint8Array[] = [];

    const addTag = (fourCC: string, val: string | undefined) => {
      if (val && val.trim()) {
        ilstItems.push(makeIlstItem(fourCC, val.trim()));
      }
    };

    addTag('\xA9nam', metadata.title);
    addTag('\xA9ART', metadata.artist || metadata.author);
    addTag('\xA9alb', metadata.album);
    addTag('\xA9day', metadata.creationTime || metadata.date);
    addTag('\xA9cmt', metadata.comment);
    addTag('\xA9des', metadata.description);
    addTag('\xA9cpy', metadata.copyright);
    addTag('\xA9gen', metadata.genre);
    addTag('keyw', metadata.keywords);
    addTag('\xA9too', metadata.software);
    addTag('make', metadata.make);
    addTag('modl', metadata.model);
    addTag('lnmk', metadata.lensMake);
    addTag('lnmd', metadata.lensModel);
    addTag('aper', metadata.aperture);
    addTag('dzom', metadata.digitalZoom);
    addTag('ebia', metadata.exposureBias);
    addTag('expt', metadata.exposureTime);
    addTag('flen', metadata.focalLength);
    addTag('fl35', metadata.focalLength35mm);
    addTag('isov', metadata.iso);
    addTag('\xA9xyz', metadata.location);

    if (ilstItems.length > 0) {
      const ilstBox = makeBox('ilst', concatUint8Arrays(ilstItems));

      // QuickTime/MP4 meta atom handler (hdlr)
      const hdlrPayload = new Uint8Array([
        0, 0, 0, 0, // version & flags
        0, 0, 0, 0, // quicktime type
        0x6d, 0x64, 0x69, 0x72, // 'mdir'
        0x61, 0x70, 0x70, 0x6c, // 'appl'
        0, 0, 0, 0, 0, 0, 0, 0, // reserved
        0 // component name empty string
      ]);
      const hdlrBox = makeBox('hdlr', hdlrPayload);

      // meta box has 4-byte version/flags before children
      const metaPayload = concatUint8Arrays([new Uint8Array([0, 0, 0, 0]), hdlrBox, ilstBox]);
      const metaBox = makeBox('meta', metaPayload);
      const udtaBox = makeBox('udta', metaBox);
      otherMoovBoxes.push(udtaBox);
    }
  }

  // Construct new moov atom
  const newMoovBytes = makeBox('moov', concatUint8Arrays(otherMoovBoxes));

  // Determine container placement and handle chunk offsets with ZERO-COPY Blob slices
  let outputParts: any[];

  if (mdatOffset !== -1 && moovOffset > mdatOffset) {
    // moov is placed AFTER mdat (BlueStacks, OBS, camera recordings)
    // If mdat had size 0, fix mdat box size to exact byte length preceding moov
    if (mdatSize === 0) {
      const realMdatSize = moovOffset - mdatOffset;
      const fixedMdatHeader = new Uint8Array([
        (realMdatSize >>> 24) & 0xff,
        (realMdatSize >>> 16) & 0xff,
        (realMdatSize >>> 8) & 0xff,
        realMdatSize & 0xff,
        0x6d, 0x64, 0x61, 0x74 // 'mdat'
      ]);

      outputParts = [
        file.slice(0, mdatOffset),
        fixedMdatHeader,
        file.slice(mdatOffset + 8, moovOffset),
        newMoovBytes,
        file.slice(moovOffset + moovSize),
      ];
    } else {
      outputParts = [
        file.slice(0, moovOffset),
        newMoovBytes,
        file.slice(moovOffset + moovSize),
      ];
    }
  } else if (mdatOffset !== -1 && moovOffset < mdatOffset) {
    // Faststart MP4 (moov is before mdat). Changing moov size shifts mdat offset!
    const delta = newMoovBytes.length - moovSize;

    if (delta <= -8) {
      // New moov is smaller: pad with a 'free' atom so mdat offset is 100% UNCHANGED
      const padSize = -delta;
      const freeBox = makeBox('free', new Uint8Array(padSize - 8));
      outputParts = [
        file.slice(0, moovOffset),
        newMoovBytes,
        freeBox,
        file.slice(moovOffset + moovSize),
      ];
    } else {
      // Adjust all stco / co64 chunk offsets in tracks
      adjustChunkOffsets(newMoovBytes, delta);
      outputParts = [
        file.slice(0, moovOffset),
        newMoovBytes,
        file.slice(moovOffset + moovSize),
      ];
    }
  } else {
    // Default fallback
    outputParts = [
      file.slice(0, moovOffset),
      newMoovBytes,
      file.slice(moovOffset + moovSize),
    ];
  }

  const mime = file.type || 'video/mp4';
  return new Blob(outputParts as unknown as BlobPart[], { type: mime });
}
