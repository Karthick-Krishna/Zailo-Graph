import type { PlatformTool } from '../data/platformTools';
import type { PdfJobOptions } from './pdf/pdfEngine';
import type { EditableMediaMetadata, AudioProcessOptions, VideoProcessOptions } from './media/ffmpegEngine';
import type { EditablePhotoMetadata } from '../types/image';

export interface UnifiedJobOutput {
  blob: Blob;
  filename: string;
  mimeType: string;
  summary: string;
  reportData?: Record<string, any>;
  extraItems?: Array<{ name: string; blob: Blob; mimeType: string }>;
}

export interface UnifiedJobOptions {
  pdf?: PdfJobOptions;
  photoMeta?: EditablePhotoMetadata;
  mediaMeta?: EditableMediaMetadata;
  video?: VideoProcessOptions;
  audio?: AudioProcessOptions;
  textInput?: string;
  expectedHash?: string;
  targetFormat?: 'jpg' | 'png' | 'webp';
  aspectRatio?: string;
  aspectMode?: 'crop' | 'pad';
  dpi?: number;
  quality?: number;
  width?: number;
  height?: number;
  borderPx?: number;
  borderColor?: string;
  renamePattern?: { prefix?: string; suffix?: string; replaceFrom?: string; replaceTo?: string };
}

/**
 * Code-split unified dispatcher: dynamically imports heavy WASM/document modules
 * ONLY when a tool in that engine family is invoked (keeps homepage bundle ultra-light).
 */
export async function executePlatformTool(
  tool: PlatformTool,
  files: File[],
  opts: UnifiedJobOptions = {},
  onProgress?: (pct: number, phase: string) => void
): Promise<UnifiedJobOutput> {
  // 1. PDF Suite (pdf-lib + RC4 encrypt + pdfjs-dist + tesseract.js)
  if (tool.engine === 'pdf') {
    const { executePdfTool } = await import('./pdf/pdfEngine');
    return executePdfTool(tool.id, files, opts.pdf || {}, (pct, msg) => onProgress?.(pct, msg));
  }

  // 2. Document / Presentation / Spreadsheet Converters
  if (tool.engine === 'doc-convert') {
    if (tool.id === 'spreadsheet-inspector') {
      if (files.length === 0) throw new Error('Upload a spreadsheet file (.xlsx, .xls, .csv, .ods).');
      const { inspectSpreadsheetFile } = await import('./conversion/extendedConverters');
      const report = await inspectSpreadsheetFile(files[0]);
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${files[0].name.replace(/\.[^/.]+$/, '')}_sheets.json`,
        mimeType: 'application/json',
        summary: `Inspected ${report.sheetCount} worksheet(s) inside "${report.filename}".`,
        reportData: report,
      };
    }

    const { executeDocumentConversion } = await import('./conversion');
    const convId = tool.conversionId || tool.id;
    const res = await executeDocumentConversion(convId, files, p => onProgress?.(p.percent, p.phase));
    return {
      blob: res.zipBlob || res.primaryBlob,
      filename: res.zipFilename || res.primaryFilename,
      mimeType: res.zipBlob ? 'application/zip' : res.primaryMimeType,
      summary: res.summary || `Completed ${tool.name}.`,
      extraItems: res.items?.map(it => ({ name: it.name, blob: it.blob, mimeType: it.mimeType })),
    };
  }

  // 3. Photo Metadata Studio
  if (tool.engine === 'photo-meta') {
    if (files.length === 0) throw new Error('Upload at least one image file.');
    const {
      editPhotoMetadata,
      parsePhotoMetadataFullOrFallback,
      removeGpsMetadataOnly,
      stripAllImageMetadata,
      diffPhotoMetadata,
    } = await import('./metadata/photoMetadataDispatcherHelper');

    const primary = files[0];
    const base = primary.name.replace(/\.[^/.]+$/, '');
    const ext = primary.name.split('.').pop()?.toLowerCase() || 'jpg';

    if (tool.id === 'image-exif-viewer' || tool.id === 'export-metadata-json') {
      onProgress?.(40, 'Parsing EXIF, IPTC, XMP & GPS tags...');
      const meta = await parsePhotoMetadataFullOrFallback(primary);
      const blob = new Blob([JSON.stringify(meta, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${base}_metadata.json`,
        mimeType: 'application/json',
        summary: `Extracted photo metadata JSON (${Object.keys(meta).length} groups).`,
        reportData: meta,
      };
    }

    if (tool.id === 'remove-image-metadata') {
      onProgress?.(45, 'Splicing EXIF/XMP/IPTC chunks losslessly...');
      const clean = await stripAllImageMetadata(primary);
      return {
        blob: clean,
        filename: `${base}_clean.${ext}`,
        mimeType: clean.type || primary.type || 'image/jpeg',
        summary: `Removed all EXIF, IPTC, XMP, and GPS markers (${(primary.size / 1024).toFixed(1)} KB → ${(clean.size / 1024).toFixed(1)} KB).`,
      };
    }

    if (tool.id === 'remove-image-gps') {
      const clean = await removeGpsMetadataOnly(primary);
      return {
        blob: clean,
        filename: `${base}_nogps.${ext}`,
        mimeType: clean.type || primary.type || 'image/jpeg',
        summary: 'Removed GPS coordinates while preserving camera, author & copyright tags.',
      };
    }

    if (tool.id === 'batch-photo-metadata-editor' && files.length > 1) {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      const extraItems: Array<{ name: string; blob: Blob; mimeType: string }> = [];
      for (let i = 0; i < files.length; i++) {
        onProgress?.(Math.round(((i + 1) / files.length) * 90), `Updating metadata on ${files[i].name}...`);
        const updated = await editPhotoMetadata(files[i], opts.photoMeta || {});
        const fName = `${files[i].name.replace(/\.[^/.]+$/, '')}_meta.${files[i].name.split('.').pop() || 'jpg'}`;
        zip.file(fName, await updated.arrayBuffer());
        extraItems.push({ name: fName, blob: updated, mimeType: updated.type });
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      return {
        blob: zipBlob,
        filename: 'batch_metadata_updated.zip',
        mimeType: 'application/zip',
        summary: `Updated metadata on ${files.length} image(s) cleanly.`,
        extraItems,
      };
    }

    if (tool.id === 'compare-photo-metadata' && files.length >= 2) {
      const [metaA, metaB] = await Promise.all([
        parsePhotoMetadataFullOrFallback(files[0]),
        parsePhotoMetadataFullOrFallback(files[1]),
      ]);
      const diff = diffPhotoMetadata(metaA, metaB);
      const changedCount = diff.filter(d => d.changed).length;
      const report = { fileA: files[0].name, fileB: files[1].name, differences: changedCount, diff };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${base}_vs_photo_diff.json`,
        mimeType: 'application/json',
        summary: `Compared "${files[0].name}" vs "${files[1].name}": found ${changedCount} differing metadata field(s).`,
        reportData: report,
      };
    }

    const before = await parsePhotoMetadataFullOrFallback(primary);
    let fieldsToApply: EditablePhotoMetadata = opts.photoMeta || {};
    if (tool.id === 'restore-photo-metadata' && opts.textInput?.trim()) {
      const parsed = JSON.parse(opts.textInput);
      fieldsToApply = {
        title: parsed.title,
        description: parsed.description,
        author: parsed.author,
        copyright: parsed.copyright,
        software: parsed.software,
        cameraMake: parsed.camera?.make,
        cameraModel: parsed.camera?.model,
        latitude: parsed.gps?.latitude ?? '',
        longitude: parsed.gps?.longitude ?? '',
      };
    }
    const edited = await editPhotoMetadata(primary, fieldsToApply);
    const after = await parsePhotoMetadataFullOrFallback(edited);
    const diff = diffPhotoMetadata(before, after);
    return {
      blob: edited,
      filename: `${base}_edited.${ext}`,
      mimeType: edited.type || primary.type || 'image/jpeg',
      summary: `Saved modified EXIF/XMP metadata cleanly (${diff.filter(d => d.changed).length} field(s) updated).`,
      reportData: { diff, before, after },
    };
  }

  // 4. Image Extras
  if (tool.engine === 'image-extra') {
    if (files.length === 0) throw new Error('Upload at least one image file.');
    const {
      changeImageDpi,
      convertImageRasterFormat,
      findDuplicateImagesPerceptual,
      inspectImageFullProfile,
    } = await import('./metadata/imageExtrasEngine');
    const primary = files[0];

    if (tool.id === 'duplicate-image-finder') {
      const res = await findDuplicateImagesPerceptual(files);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: 'duplicate_images_report.json',
        mimeType: 'application/json',
        summary: `Scanned ${res.totalImages} image(s); found ${res.matches.length} perceptually similar pair(s).`,
        reportData: res,
      };
    }
    if (tool.id === 'image-format-inspector' || tool.id === 'image-color-profile-inspector') {
      const report = await inspectImageFullProfile(primary);
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${primary.name.replace(/\.[^/.]+$/, '')}_profile.json`,
        mimeType: 'application/json',
        summary: `Inspected ${report.filename}: ${report.metadata.format || report.mimeType}, ColorSpace=${report.metadata.colorSpace || 'Standard'}.`,
        reportData: report,
      };
    }
    if (tool.id === 'image-dpi-changer') {
      const res = await changeImageDpi(primary, opts.dpi || 300);
      return {
        blob: res.blob,
        filename: res.filename,
        mimeType: res.mimeType,
        summary: `Updated image DPI header to ${opts.dpi || 300} DPI.`,
      };
    }

    let target: 'jpg' | 'png' | 'webp' = 'png';
    if (tool.id === 'image-converter') target = opts.targetFormat || 'jpg';
    else if (tool.id.endsWith('-to-jpg') || tool.id === 'image-resolution-changer' || tool.id === 'image-aspect-ratio' || tool.id === 'image-border-generator') {
      target = opts.targetFormat || (primary.type.includes('png') ? 'png' : 'jpg');
    } else if (tool.id.endsWith('-to-webp')) {
      target = 'webp';
    }
    const res = await convertImageRasterFormat(primary, target, {
      quality: opts.quality,
      width: opts.width,
      height: opts.height,
      borderPx: tool.id === 'image-border-generator' ? (opts.borderPx || 24) : 0,
      borderColor: opts.borderColor,
      aspectRatio: tool.id === 'image-aspect-ratio' ? (opts.aspectRatio || '16:9') : undefined,
      aspectMode: tool.id === 'image-aspect-ratio' ? (opts.aspectMode || 'crop') : undefined,
    });
    return {
      blob: res.blob,
      filename: res.filename,
      mimeType: res.mimeType,
      summary: `Converted "${primary.name}" cleanly to ${target.toUpperCase()} (${res.width}×${res.height}px).`,
    };
  }

  // 5. Video Tools & Subtitles
  if (tool.engine === 'video') {
    const {
      convertSubtitles,
      probeMediaFile,
      processVideoWithFFmpeg,
    } = await import('./media/ffmpegEngine');

    if (tool.id === 'srt-to-vtt' || tool.id === 'vtt-to-srt') {
      const content = files[0] ? await files[0].text() : opts.textInput || '';
      if (!content.trim()) throw new Error('Upload a subtitle file or paste subtitle text.');
      const dir = tool.id as 'srt-to-vtt' | 'vtt-to-srt';
      const out = convertSubtitles(content, dir);
      const ext = dir === 'srt-to-vtt' ? 'vtt' : 'srt';
      const blob = new Blob([out], { type: dir === 'srt-to-vtt' ? 'text/vtt' : 'application/x-subrip' });
      return {
        blob,
        filename: `${files[0]?.name.replace(/\.[^/.]+$/, '') || 'subtitles'}.${ext}`,
        mimeType: blob.type,
        summary: `Converted subtitle timestamps cleanly to ${ext.toUpperCase()}.`,
        reportData: { preview: out.slice(0, 1500) },
      };
    }

    if (files.length === 0) throw new Error('Upload at least one video file.');
    if (tool.id === 'video-info-inspector') {
      onProgress?.(40, 'Probing video/audio streams in FFmpeg...');
      const info = await probeMediaFile(files[0]);
      const blob = new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${files[0].name.replace(/\.[^/.]+$/, '')}_ffprobe.json`,
        mimeType: 'application/json',
        summary: `Video: ${info.videoCodec || 'N/A'} ${info.resolution || ''} ${info.fps ? `${info.fps}fps` : ''} | Duration: ${info.durationFormatted || 'N/A'}.`,
        reportData: info,
      };
    }

    const res = await processVideoWithFFmpeg(files, tool.id, opts.video || {}, (pct, msg) => onProgress?.(pct, msg || 'Processing video...'));
    return {
      blob: res.blob,
      filename: res.filename,
      mimeType: res.mimeType,
      summary: `Completed ${tool.name} via FFmpeg WebAssembly (${(res.blob.size / 1024).toFixed(1)} KB).`,
      extraItems: res.extraItems,
    };
  }

  // 6. Video Metadata Studio
  if (tool.engine === 'video-meta') {
    if (files.length === 0) throw new Error('Upload a video file (MP4, MOV, MKV, AVI, WebM).');
    const { editMediaMetadataStreamCopy, probeMediaFile } = await import('./media/ffmpegEngine');
    const primary = files[0];

    if (tool.id.endsWith('-metadata-viewer')) {
      onProgress?.(40, 'Inspecting video container atoms & streams...');
      const info = await probeMediaFile(primary);
      const blob = new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${primary.name.replace(/\.[^/.]+$/, '')}_video_meta.json`,
        mimeType: 'application/json',
        summary: `Container: ${info.containerFormat || 'video'} | Duration: ${info.durationFormatted || 'N/A'} | Tags: ${Object.keys(info.tags).length}.`,
        reportData: info,
      };
    }

    if (tool.id === 'batch-video-metadata' && files.length > 1) {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (let i = 0; i < files.length; i++) {
        const res = await editMediaMetadataStreamCopy(files[i], opts.mediaMeta || {}, false, pct => onProgress?.(pct, `Updating ${files[i].name}...`));
        zip.file(res.filename, await res.blob.arrayBuffer());
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      return {
        blob: zipBlob,
        filename: 'videos_metadata_updated.zip',
        mimeType: 'application/zip',
        summary: `Updated metadata on ${files.length} video(s) with zero video re-encoding.`,
      };
    }

    if (tool.id === 'compare-video-metadata' && files.length >= 2) {
      onProgress?.(45, 'Probing both video containers cleanly...');
      const [infoA, infoB] = await Promise.all([probeMediaFile(files[0]), probeMediaFile(files[1])]);
      const allKeys = Array.from(new Set([...Object.keys(infoA.tags), ...Object.keys(infoB.tags)]));
      const tagDiff = allKeys.map(k => ({
        tag: k,
        first: infoA.tags[k] || '—',
        second: infoB.tags[k] || '—',
        changed: (infoA.tags[k] || '') !== (infoB.tags[k] || ''),
      }));
      const report = { fileA: files[0].name, fileB: files[1].name, streamsA: infoA, streamsB: infoB, tagDiff };
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: 'video_metadata_diff.json',
        mimeType: 'application/json',
        summary: `Compared ${files[0].name} vs ${files[1].name}: ${tagDiff.filter(d => d.changed).length} differing container tag(s).`,
        reportData: report,
      };
    }

    const beforeInfo = await probeMediaFile(primary);
    const stripAll = tool.id === 'video-metadata-remover';
    const res = await editMediaMetadataStreamCopy(primary, opts.mediaMeta || {}, stripAll, (pct, msg) => onProgress?.(pct, msg || 'Updating video container...'));

    const beforeTags: Record<string, string> = { ...beforeInfo.tags };
    if (!beforeTags.creation_time && beforeTags.date) beforeTags.creation_time = beforeTags.date;
    if (!beforeTags.encoder && beforeTags.software) beforeTags.encoder = beforeTags.software;
    if (!beforeTags.artist && beforeTags.author) beforeTags.artist = beforeTags.author;

    const afterTags: Record<string, string> = { ...res.info.tags };
    if (!afterTags.creation_time && afterTags.date) afterTags.creation_time = afterTags.date;
    if (!afterTags.encoder && afterTags.software) afterTags.encoder = afterTags.software;
    if (!afterTags.artist && afterTags.author) afterTags.artist = afterTags.author;
    if (!afterTags.author && afterTags.artist) afterTags.author = afterTags.artist;

    const checkFields: Array<{ key: string; label: string }> = [
      { key: 'title', label: 'Title' },
      { key: 'artist', label: 'Artist / Author' },
      { key: 'copyright', label: 'Copyright' },
      { key: 'genre', label: 'Genre / Category' },
      { key: 'description', label: 'Description' },
      { key: 'comment', label: 'Comment' },
      { key: 'creation_time', label: 'Creation Date' },
      { key: 'encoder', label: 'Recording Software / Encoder' },
      { key: 'make', label: 'Device Make' },
      { key: 'model', label: 'Device Model' },
      { key: 'location', label: 'GPS Location' },
    ];

    const diff = checkFields.map(({ key, label }) => {
      const b = beforeTags[key] || '—';
      const a = afterTags[key] || '—';
      return {
        field: label,
        before: b,
        after: a,
        changed: b !== a,
      };
    });

    return {
      blob: res.blob,
      filename: res.filename,
      mimeType: res.blob.type,
      summary: stripAll
        ? 'Stripped all video container metadata without re-encoding (-map_metadata -1 -c copy).'
        : 'Updated video metadata cleanly via lossless stream copy without re-encoding.',
      reportData: { diff, before: beforeInfo, after: res.info },
    };
  }

  // 7. Audio Tools
  if (tool.engine === 'audio') {
    if (files.length === 0) throw new Error('Upload an audio file (MP3, WAV, FLAC, AAC, M4A, OGG).');
    const {
      editMediaMetadataStreamCopy,
      generateAudioWaveform,
      probeMediaFile,
      processAudioWithFFmpeg,
    } = await import('./media/ffmpegEngine');
    const primary = files[0];

    if (tool.id === 'audio-waveform') {
      onProgress?.(40, 'Decoding PCM audio samples...');
      const wf = await generateAudioWaveform(primary);
      return {
        blob: wf.svgBlob,
        filename: `${primary.name.replace(/\.[^/.]+$/, '')}_waveform.svg`,
        mimeType: 'image/svg+xml',
        summary: `Rendered audio waveform SVG (${wf.durationSec.toFixed(2)}s, ${wf.sampleRate} Hz, ${wf.channels}ch).`,
        reportData: { durationSec: wf.durationSec, sampleRate: wf.sampleRate, channels: wf.channels },
      };
    }
    if (tool.id === 'audio-metadata-viewer' || tool.id === 'audio-info-inspector') {
      const info = await probeMediaFile(primary);
      const blob = new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${primary.name.replace(/\.[^/.]+$/, '')}_audio_info.json`,
        mimeType: 'application/json',
        summary: `Audio: ${info.audioCodec || 'N/A'} | ${info.durationFormatted || 'N/A'} | ${info.audioSampleRate || ''} | ${info.bitrateKbps || 0} kbps.`,
        reportData: info,
      };
    }
    if (tool.id === 'audio-metadata-editor' || tool.id === 'audio-metadata-remover') {
      const stripAll = tool.id === 'audio-metadata-remover';
      const res = await editMediaMetadataStreamCopy(primary, opts.mediaMeta || {}, stripAll, (pct, msg) => onProgress?.(pct, msg || 'Updating audio tags...'));
      return {
        blob: res.blob,
        filename: res.filename,
        mimeType: res.blob.type,
        summary: stripAll ? 'Removed audio ID3/metadata tags losslessly.' : 'Updated audio ID3 metadata tags cleanly.',
        reportData: res.info,
      };
    }

    const res = await processAudioWithFFmpeg(files, tool.id, opts.audio || {}, (pct, msg) => onProgress?.(pct, msg || 'Processing audio...'));
    return {
      blob: res.blob,
      filename: res.filename,
      mimeType: res.mimeType,
      summary: `Completed ${tool.name} cleanly (${(res.blob.size / 1024).toFixed(1)} KB).`,
    };
  }

  // 8. File Utilities
  if (tool.engine === 'file-util') {
    const {
      batchRenameFiles,
      createZipArchive,
      detectFileSignature,
      extractTarArchiveSafe,
      extractZipArchiveSafe,
      findDuplicateFiles,
      formatAndValidateCsv,
      formatAndValidateJson,
      formatAndValidateXml,
      inspectFileBinary,
      scanFilePrivacyRisks,
    } = await import('./files/fileUtilityEngine');

    if (['json-formatter', 'xml-formatter', 'csv-formatter', 'base64-decoder'].includes(tool.id)) {
      const raw = opts.textInput ?? (files[0] ? await files[0].text() : '');
      if (!raw.trim()) throw new Error('Enter text or upload a file to process.');

      if (tool.id === 'json-formatter') {
        const res = formatAndValidateJson(raw);
        if (!res.valid) throw new Error(`Invalid JSON: ${res.error}`);
        const blob = new Blob([res.formatted], { type: 'application/json' });
        return { blob, filename: 'formatted.json', mimeType: 'application/json', summary: 'Valid RFC 8259 JSON formatted cleanly.', reportData: { preview: res.formatted.slice(0, 3000) } };
      }
      if (tool.id === 'xml-formatter') {
        const res = formatAndValidateXml(raw);
        if (!res.valid) throw new Error(`Invalid XML: ${res.error}`);
        const blob = new Blob([res.formatted], { type: 'application/xml' });
        return { blob, filename: 'formatted.xml', mimeType: 'application/xml', summary: 'Valid XML formatted cleanly.', reportData: { preview: res.formatted.slice(0, 3000) } };
      }
      if (tool.id === 'csv-formatter') {
        const res = formatAndValidateCsv(raw);
        if (!res.valid) throw new Error(res.error);
        const blob = new Blob([res.formatted], { type: 'text/csv' });
        return { blob, filename: 'normalized.csv', mimeType: 'text/csv', summary: `Normalized CSV (${res.rows} rows × ${res.cols} columns).`, reportData: { preview: res.formatted.slice(0, 3000) } };
      }
      if (tool.id === 'base64-decoder') {
        const dataUrlMatch = raw.trim().match(/^data:([^;]+);base64,([\s\S]+)$/i);
        const declaredMime = dataUrlMatch ? dataUrlMatch[1] : '';
        const cleanB64 = (dataUrlMatch ? dataUrlMatch[2] : raw.trim()).replace(/\s+/g, '');
        const binStr = atob(cleanB64);
        const bytes = Uint8Array.from(binStr, c => c.charCodeAt(0));
        const sig = detectFileSignature(bytes);
        const mime = declaredMime || sig.mime || 'application/octet-stream';
        const ext = sig.ext !== 'bin' ? sig.ext : (mime.split('/')[1]?.split('+')[0] || 'bin');
        const blob = new Blob([bytes], { type: mime });
        return {
          blob,
          filename: `decoded_file.${ext}`,
          mimeType: mime,
          summary: `Decoded ${bytes.byteLength.toLocaleString()} bytes as ${mime} (.${ext}).`,
        };
      }
    }

    if (files.length === 0) throw new Error('Upload at least one file.');
    const primary = files[0];

    if (tool.id === 'zip-creator') {
      const res = await createZipArchive(files, `${primary.name.replace(/\.[^/.]+$/, '')}_bundle.zip`);
      return { blob: res.blob, filename: res.filename, mimeType: 'application/zip', summary: `Created ZIP archive containing ${files.length} file(s).` };
    }
    if (tool.id === 'zip-extractor' || tool.id === 'tar-extractor' || tool.id === 'targz-extractor') {
      const entries =
        tool.id === 'zip-extractor'
          ? await extractZipArchiveSafe(primary)
          : await extractTarArchiveSafe(primary, tool.id === 'targz-extractor');
      if (entries.length === 0) throw new Error('Archive appears empty or contains no extractable files.');
      const extraItems = entries.map(e => ({
        name: e.name,
        blob: new Blob([e.data as unknown as BlobPart], { type: 'application/octet-stream' }),
        mimeType: 'application/octet-stream',
      }));
      return {
        blob: extraItems[0].blob,
        filename: extraItems[0].name.split('/').pop() || 'extracted_file',
        mimeType: 'application/octet-stream',
        summary: `Safely extracted ${entries.length} file(s) with path-traversal guards.`,
        extraItems,
      };
    }
    if (tool.id === 'duplicate-file-finder') {
      const res = await findDuplicateFiles(files);
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      return { blob, filename: 'duplicate_files_report.json', mimeType: 'application/json', summary: `Scanned ${res.totalFiles} files; found ${res.duplicateGroups.length} identical SHA-256 group(s).`, reportData: res };
    }
    if (tool.id === 'batch-file-renamer') {
      const renamed = batchRenameFiles(files, opts.renamePattern || {});
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const item of renamed) zip.file(item.newName, await item.file.arrayBuffer());
      const blob = await zip.generateAsync({ type: 'blob' });
      return {
        blob,
        filename: 'renamed_files.zip',
        mimeType: 'application/zip',
        summary: `Renamed ${renamed.length} file(s) and packed into ZIP.`,
        reportData: { mapping: renamed.map(r => ({ from: r.originalName, to: r.newName })) },
      };
    }
    if (tool.id === 'base64-encoder') {
      const b64 = await new Promise<string>(res => {
        const reader = new FileReader();
        reader.onload = () => res(String(reader.result));
        reader.readAsDataURL(primary);
      });
      const blob = new Blob([b64], { type: 'text/plain' });
      return { blob, filename: `${primary.name}.base64.txt`, mimeType: 'text/plain', summary: `Encoded ${primary.name} (${b64.length.toLocaleString()} Base64 chars).`, reportData: { preview: b64.slice(0, 2000) } };
    }

    if (tool.id === 'file-privacy-scanner') {
      onProgress?.(45, 'Scanning EXIF/GPS, PDF author dictionaries & metadata...');
      const privacyReport = await scanFilePrivacyRisks(primary);
      const blob = new Blob([JSON.stringify(privacyReport, null, 2)], { type: 'application/json' });
      return {
        blob,
        filename: `${primary.name}_privacy_audit.json`,
        mimeType: 'application/json',
        summary: `Privacy Risk: ${privacyReport.riskLevel} (${privacyReport.findings.length} finding(s) for ${privacyReport.detectedType}).`,
        reportData: privacyReport,
      };
    }

    const report = await inspectFileBinary(primary);
    let summary = `SHA-256: ${report.sha256.slice(0, 16)}... | Detected: .${report.detectedExtension} (${report.detectedMime}) | Entropy: ${report.entropy}`;
    let matched: boolean | undefined;
    if (tool.id === 'checksum-verifier' && opts.expectedHash) {
      const target = opts.expectedHash.trim().toLowerCase();
      matched = [report.sha256, report.sha512, report.md5].includes(target);
      summary = matched ? `VERIFIED MATCH (${target.length * 4}-bit digest matched cleanly).` : 'CHECKSUM MISMATCH: File digest does not match supplied checksum.';
    }
    const blob = new Blob([JSON.stringify({ ...report, checksumMatch: matched }, null, 2)], { type: 'application/json' });
    return {
      blob,
      filename: `${primary.name}_inspection.json`,
      mimeType: 'application/json',
      summary,
      reportData: { ...report, checksumMatch: matched },
    };
  }

  throw new Error(`Unsupported tool engine "${tool.engine}" for ${tool.id}.`);
}
