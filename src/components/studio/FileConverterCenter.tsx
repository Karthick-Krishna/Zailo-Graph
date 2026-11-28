import React, { useMemo, useState } from 'react';
import { getPlatformToolById, PlatformTool } from '../../data/platformTools';
import { Download, ArrowRight, FileCheck2 } from 'lucide-react';

interface ConversionOption {
  label: string;
  targetExt: string;
  toolId: string;
  preset?: string;
}

function getValidTargetsForFile(file: File): ConversionOption[] {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'pdf') {
    return [
      { label: 'Word Document (.docx)', targetExt: 'DOCX', toolId: 'pdf-to-word' },
      { label: 'JPG Images (.jpg / .zip)', targetExt: 'JPG', toolId: 'pdf-to-jpg' },
      { label: 'PNG Images (.png / .zip)', targetExt: 'PNG', toolId: 'pdf-to-png' },
      { label: 'Excel Tables (.xlsx)', targetExt: 'XLSX', toolId: 'pdf-to-excel' },
      { label: 'PowerPoint Slides (.pptx)', targetExt: 'PPTX', toolId: 'pdf-to-powerpoint' },
      { label: 'Plain Text (.txt)', targetExt: 'TXT', toolId: 'pdf-to-txt' },
      { label: 'Markdown (.md)', targetExt: 'MD', toolId: 'pdf-to-markdown' },
      { label: 'Web HTML (.html)', targetExt: 'HTML', toolId: 'pdf-to-html' },
    ];
  }
  if (ext === 'docx') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'word-to-pdf' },
      { label: 'Rich Text (.rtf)', targetExt: 'RTF', toolId: 'docx-to-rtf' },
      { label: 'Plain Text (.txt)', targetExt: 'TXT', toolId: 'word-to-txt' },
    ];
  }
  if (ext === 'rtf') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'rtf-to-pdf' },
      { label: 'Word Document (.docx)', targetExt: 'DOCX', toolId: 'rtf-to-docx' },
    ];
  }
  if (ext === 'odt') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'odt-to-pdf' },
      { label: 'Word Document (.docx)', targetExt: 'DOCX', toolId: 'odt-to-docx' },
    ];
  }
  if (ext === 'html' || ext === 'htm') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'html-to-pdf' },
      { label: 'Word Document (.docx)', targetExt: 'DOCX', toolId: 'html-to-docx' },
    ];
  }
  if (ext === 'md' || ext === 'markdown') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'markdown-to-pdf' },
      { label: 'Word Document (.docx)', targetExt: 'DOCX', toolId: 'markdown-to-docx' },
    ];
  }
  if (ext === 'epub') {
    return [{ label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'epub-to-pdf' }];
  }
  if (ext === 'txt' || ext === 'log') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'txt-to-pdf' },
      { label: 'Word Document (.docx)', targetExt: 'DOCX', toolId: 'txt-to-word' },
    ];
  }
  if (ext === 'xlsx' || ext === 'xls') {
    return [
      { label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'excel-to-pdf' },
      ext === 'xls'
        ? { label: 'Modern Excel (.xlsx)', targetExt: 'XLSX', toolId: 'xls-to-xlsx' }
        : { label: 'Classic Excel (.xls)', targetExt: 'XLS', toolId: 'xlsx-to-xls' },
      { label: 'LibreOffice Calc (.ods)', targetExt: 'ODS', toolId: 'excel-to-ods' },
      { label: 'CSV Spreadsheet (.csv)', targetExt: 'CSV', toolId: 'excel-to-csv' },
    ];
  }
  if (ext === 'csv') {
    return [
      { label: 'PDF Table (.pdf)', targetExt: 'PDF', toolId: 'csv-to-pdf' },
      { label: 'Modern Excel (.xlsx)', targetExt: 'XLSX', toolId: 'csv-to-excel' },
      { label: 'Classic Excel (.xls)', targetExt: 'XLS', toolId: 'csv-to-xls' },
    ];
  }
  if (ext === 'ods') {
    return [{ label: 'Excel Workbook (.xlsx)', targetExt: 'XLSX', toolId: 'ods-to-excel' }];
  }
  if (ext === 'pptx') {
    return [
      { label: 'PDF Slides (.pdf)', targetExt: 'PDF', toolId: 'pptx-to-pdf' },
      { label: 'Slide Images (.png / .zip)', targetExt: 'PNG', toolId: 'pptx-to-images' },
      { label: 'Plain Text (.txt)', targetExt: 'TXT', toolId: 'extract-pptx-text' },
    ];
  }
  if (['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'svg', 'heic', 'heif'].includes(ext)) {
    const out: ConversionOption[] = [
      { label: 'JPG Photo (.jpg)', targetExt: 'JPG', toolId: 'image-converter', preset: 'jpg' },
      { label: 'PNG Picture (.png)', targetExt: 'PNG', toolId: 'image-converter', preset: 'png' },
      { label: 'WebP Image (.webp)', targetExt: 'WebP', toolId: 'image-converter', preset: 'webp' },
    ];
    if (['jpg', 'jpeg', 'png', 'webp', 'bmp'].includes(ext)) {
      out.push({ label: 'PDF Document (.pdf)', targetExt: 'PDF', toolId: 'jpg-to-pdf' });
    }
    return out.filter(o => o.targetExt.toLowerCase() !== (ext === 'jpeg' ? 'jpg' : ext));
  }
  if (['mp4', 'mov', 'mkv', 'avi', 'webm'].includes(ext)) {
    return [
      { label: 'MP4 Video (.mp4)', targetExt: 'MP4', toolId: 'video-converter', preset: 'mp4' },
      { label: 'QuickTime MOV (.mov)', targetExt: 'MOV', toolId: 'video-converter', preset: 'mov' },
      { label: 'WebM Video (.webm)', targetExt: 'WebM', toolId: 'video-converter', preset: 'webm' },
      { label: 'MKV Video (.mkv)', targetExt: 'MKV', toolId: 'video-converter', preset: 'mkv' },
      { label: 'Animated GIF (.gif)', targetExt: 'GIF', toolId: 'video-converter', preset: 'gif' },
      { label: 'MP3 Audio Track (.mp3)', targetExt: 'MP3', toolId: 'video-to-mp3', preset: 'mp3' },
      { label: 'WAV Audio Track (.wav)', targetExt: 'WAV', toolId: 'video-to-wav', preset: 'wav' },
    ].filter(o => o.targetExt.toLowerCase() !== ext);
  }
  if (['mp3', 'wav', 'aac', 'flac', 'm4a', 'ogg'].includes(ext)) {
    return [
      { label: 'MP3 Audio (.mp3)', targetExt: 'MP3', toolId: 'audio-converter', preset: 'mp3' },
      { label: 'WAV Uncompressed (.wav)', targetExt: 'WAV', toolId: 'audio-converter', preset: 'wav' },
      { label: 'FLAC Lossless (.flac)', targetExt: 'FLAC', toolId: 'audio-converter', preset: 'flac' },
      { label: 'AAC Audio (.aac)', targetExt: 'AAC', toolId: 'audio-converter', preset: 'aac' },
      { label: 'M4A Audio (.m4a)', targetExt: 'M4A', toolId: 'audio-converter', preset: 'm4a' },
      { label: 'OGG Audio (.ogg)', targetExt: 'OGG', toolId: 'audio-converter', preset: 'ogg' },
    ].filter(o => o.targetExt.toLowerCase() !== ext);
  }
  return [];
}

interface FileConverterCenterProps {
  files: File[];
  isRunning: boolean;
  onConvert: (targetTool: PlatformTool, overrideToolId: string, targetFmt?: string) => void;
}

export const FileConverterCenter: React.FC<FileConverterCenterProps> = ({
  files,
  isRunning,
  onConvert,
}) => {
  const primary = files[0];
  const options = useMemo(() => getValidTargetsForFile(primary), [primary]);
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (options.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
        No supported conversion targets are available for "{primary.name}". Try a PDF, Office document (DOCX/XLS/XLSX/PPTX/RTF/ODT/EPUB/CSV/HTML/MD/TXT), Image, Video, or Audio file.
      </div>
    );
  }

  const chosen = options[Math.min(selectedIdx, options.length - 1)];
  const extUpper = (primary.name.split('.').pop() || 'FILE').toUpperCase();

  return (
    <div className="space-y-4 p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200">
          <FileCheck2 className="w-4 h-4 text-emerald-600" />
          <span>Detected {extUpper} &mdash; Compatible Output Formats:</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-mono text-neutral-500">
          <span>{extUpper}</span>
          <ArrowRight className="w-3.5 h-3.5" />
          <span className="font-bold text-blue-600 dark:text-blue-400">{chosen.targetExt}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {options.map((opt, idx) => {
          const active = idx === Math.min(selectedIdx, options.length - 1);
          return (
            <button
              key={opt.toolId + (opt.preset || '')}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer min-h-[40px] transition border ${
                active
                  ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-blue-400'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="button"
          disabled={isRunning}
          onClick={() => {
            const resolved = getPlatformToolById(chosen.toolId);
            if (resolved) onConvert(resolved, chosen.toolId, chosen.preset);
          }}
          className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          <span>{isRunning ? 'Converting...' : `Convert to ${chosen.targetExt}`}</span>
        </button>
      </div>
    </div>
  );
};
