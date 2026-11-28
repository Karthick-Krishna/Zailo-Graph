import React, { useState, useEffect, useMemo } from 'react';
import { useSession } from '../../context/SessionContext';
import { EditablePhotoMetadata, ImageMetadata } from '../../types/image';
import { diffPhotoMetadata } from '../../services/metadata/photoMetadataEngine';
import {
  ShieldCheck,
  MapPin,
  Camera,
  FileText,
  Check,
  Copy,
  Edit3,
  Download,
  GitCompare,
  Trash2,
} from 'lucide-react';

export const ExifControls: React.FC = () => {
  const { activeImage, executeActiveUtility, downloadImage } = useSession();
  const [activeTab, setActiveTab] = useState<'view' | 'edit' | 'compare'>('view');
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [form, setForm] = useState<EditablePhotoMetadata>({});

  useEffect(() => {
    if (!activeImage) return;
    const m = activeImage.metadata || {};
    setForm({
      title: m.title || '',
      description: m.description || '',
      author: m.author || '',
      copyright: m.copyright || '',
      keywords: m.keywords?.join(', ') || '',
      software: m.software || '',
      cameraMake: m.camera?.make || '',
      cameraModel: m.camera?.model || '',
      lensModel: m.camera?.lens || '',
      dateCreated: m.dateCreated || '',
      location: m.location || '',
      latitude: m.gps?.latitude ?? '',
      longitude: m.gps?.longitude ?? '',
      altitude: m.gps?.altitude ?? '',
    });
    setStatusMessage(null);
  }, [activeImage?.id]);

  if (!activeImage) return null;

  const { metadata } = activeImage;
  const afterMetadata: ImageMetadata | undefined = activeImage.extraData?.afterMetadata;
  const camera = metadata?.camera;
  const gps = metadata?.gps;

  const diffRows = useMemo(() => {
    if (!afterMetadata) return [];
    return diffPhotoMetadata(metadata || {}, afterMetadata);
  }, [metadata, afterMetadata]);

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(afterMetadata || metadata, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadJson = () => {
    const payload = JSON.stringify(afterMetadata || metadata, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeImage.name.replace(/\.[^/.]+$/, '')}_metadata.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveEdits = async () => {
    setIsBusy(true);
    setStatusMessage(null);
    await executeActiveUtility({ editMetadataFields: form });
    setIsBusy(false);
    setStatusMessage('Modified EXIF/XMP metadata embedded without recompressing pixels.');
    setActiveTab('compare');
  };

  const handleRemoveGpsOnly = async () => {
    setIsBusy(true);
    setStatusMessage(null);
    await executeActiveUtility({ removeGpsOnly: true });
    setIsBusy(false);
    setForm(prev => ({ ...prev, latitude: '', longitude: '', altitude: '' }));
    setStatusMessage('GPS coordinates scrubbed while preserving camera & copyright tags.');
  };

  const handleStripMetadata = async () => {
    setIsBusy(true);
    setStatusMessage(null);
    await executeActiveUtility({ stripMetadata: true });
    setIsBusy(false);
    setStatusMessage('All EXIF, IPTC, XMP, and GPS markers removed losslessly.');
  };

  const hasExif = Boolean(
    camera?.make ||
      camera?.model ||
      gps?.latitude ||
      metadata?.title ||
      metadata?.author ||
      metadata?.copyright ||
      (metadata?.rawExifTags && Object.keys(metadata.rawExifTags).length > 0)
  );

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-100 border border-neutral-200/80 text-[11px] font-bold">
        <button
          onClick={() => setActiveTab('view')}
          className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'view' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <FileText className="w-3 h-3" />
          <span>Inspect</span>
        </button>
        <button
          onClick={() => setActiveTab('edit')}
          className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'edit' ? 'bg-white text-blue-700 shadow-xs' : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <Edit3 className="w-3 h-3" />
          <span>Edit</span>
        </button>
        <button
          onClick={() => setActiveTab('compare')}
          className={`py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'compare' ? 'bg-white text-emerald-700 shadow-xs' : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <GitCompare className="w-3 h-3" />
          <span>Compare</span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium flex items-center gap-2">
          <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Privacy Scrubbers */}
      <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2.5">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
          <ShieldCheck className="w-4 h-4 text-amber-600" />
          <span>Lossless Metadata Scrubbers</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleRemoveGpsOnly}
            disabled={isBusy}
            className="py-2 px-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-semibold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <MapPin className="w-3 h-3 text-amber-600" />
            <span>Remove GPS Only</span>
          </button>
          <button
            onClick={handleStripMetadata}
            disabled={isBusy}
            className="py-2 px-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] transition shadow-xs flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3 h-3" />
            <span>Strip All</span>
          </button>
        </div>
      </div>

      {activeTab === 'view' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-700">EXIF / IPTC / XMP Readout</span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyJson}
                className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'JSON'}</span>
              </button>
              <button
                onClick={handleDownloadJson}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {hasExif ? (
            <div className="space-y-2.5 text-xs">
              {(metadata?.title || metadata?.description || metadata?.author || metadata?.copyright) && (
                <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-200/70 space-y-1">
                  {metadata.title && <div><span className="text-neutral-400">Title:</span> <span className="font-semibold text-neutral-800">{metadata.title}</span></div>}
                  {metadata.author && <div><span className="text-neutral-400">Author:</span> <span className="font-semibold text-neutral-800">{metadata.author}</span></div>}
                  {metadata.copyright && <div><span className="text-neutral-400">Copyright:</span> <span className="font-medium text-neutral-700">{metadata.copyright}</span></div>}
                  {metadata.description && <div><span className="text-neutral-400">Description:</span> <span className="text-neutral-700">{metadata.description}</span></div>}
                </div>
              )}

              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-neutral-800 pb-1 border-b border-neutral-200/60">
                  <Camera className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Camera &amp; Lens</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Device:</span>
                  <span className="font-semibold text-neutral-700">{camera?.make || '—'} {camera?.model || ''}</span>
                </div>
                {camera?.lens && (
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Lens:</span>
                    <span className="font-medium text-neutral-700 truncate max-w-[160px]">{camera.lens}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1.5 pt-1 font-mono text-[10px]">
                  <div className="bg-white p-1.5 rounded border border-neutral-200 text-center">
                    <span className="text-neutral-400 block font-sans">Aperture</span>
                    <span className="font-bold text-neutral-800">{camera?.aperture || '—'}</span>
                  </div>
                  <div className="bg-white p-1.5 rounded border border-neutral-200 text-center">
                    <span className="text-neutral-400 block font-sans">Shutter</span>
                    <span className="font-bold text-neutral-800">{camera?.shutterSpeed || '—'}</span>
                  </div>
                  <div className="bg-white p-1.5 rounded border border-neutral-200 text-center">
                    <span className="text-neutral-400 block font-sans">ISO</span>
                    <span className="font-bold text-neutral-800">{camera?.iso || '—'}</span>
                  </div>
                  <div className="bg-white p-1.5 rounded border border-neutral-200 text-center">
                    <span className="text-neutral-400 block font-sans">Focal</span>
                    <span className="font-bold text-neutral-800">{camera?.focalLength || '—'}</span>
                  </div>
                </div>
              </div>

              {gps?.latitude !== undefined && gps?.longitude !== undefined && (
                <div className="p-3 rounded-xl bg-red-50/60 border border-red-200/60 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-red-900">
                    <MapPin className="w-3.5 h-3.5 text-red-600" />
                    <span>GPS Coordinates Embedded</span>
                  </div>
                  <p className="text-[11px] font-mono text-red-800">
                    {gps.latitude.toFixed(6)}°, {gps.longitude.toFixed(6)}°
                    {gps.altitude !== undefined ? ` (${gps.altitude}m alt)` : ''}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200/80 text-center">
              <p className="text-xs text-neutral-500">No EXIF, IPTC, or XMP metadata found. Switch to Edit to add tags.</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'edit' && (
        <div className="space-y-2.5 text-xs">
          {[
            ['Title', 'title', 'Image title / headline'],
            ['Description', 'description', 'Caption or alt description'],
            ['Author / Creator', 'author', 'Photographer or creator name'],
            ['Copyright', 'copyright', 'e.g. © 2026 Coralgenz Global'],
            ['Keywords', 'keywords', 'comma, separated, keywords'],
            ['Camera Make', 'cameraMake', 'e.g. Sony, Canon, Apple'],
            ['Camera Model', 'cameraModel', 'e.g. ILCE-7M4'],
            ['Software', 'software', 'e.g. Zailo Graph Studio'],
            ['Date Created', 'dateCreated', 'YYYY-MM-DD HH:MM:SS'],
            ['Location', 'location', 'City, Country'],
          ].map(([label, key, ph]) => (
            <div key={key}>
              <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-0.5">{label}</label>
              <input
                type="text"
                value={String((form as any)[key] ?? '')}
                onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                placeholder={ph}
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          ))}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-0.5">GPS Lat</label>
              <input
                type="number"
                step="any"
                value={form.latitude === '' ? '' : form.latitude ?? ''}
                onChange={e => setForm(prev => ({ ...prev, latitude: e.target.value === '' ? '' : Number(e.target.value) }))}
                placeholder="e.g. 37.7749"
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-neutral-500 block mb-0.5">GPS Lon</label>
              <input
                type="number"
                step="any"
                value={form.longitude === '' ? '' : form.longitude ?? ''}
                onChange={e => setForm(prev => ({ ...prev, longitude: e.target.value === '' ? '' : Number(e.target.value) }))}
                placeholder="e.g. -122.4194"
                className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-mono"
              />
            </div>
          </div>

          <button
            onClick={handleSaveEdits}
            disabled={isBusy}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            {isBusy ? 'Writing EXIF/XMP Bytes...' : 'Save Metadata & Update Image'}
          </button>

          {activeImage.processedBlob && (
            <button
              onClick={() => downloadImage(activeImage.id)}
              className="w-full py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Modified Image</span>
            </button>
          )}
        </div>
      )}

      {activeTab === 'compare' && (
        <div className="space-y-2.5">
          {diffRows.length > 0 ? (
            <div className="rounded-xl border border-neutral-200 overflow-hidden text-[11px]">
              <div className="grid grid-cols-3 bg-neutral-100 font-bold text-neutral-700 p-2 border-b border-neutral-200">
                <span>Field</span>
                <span>Before</span>
                <span>After</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100">
                {diffRows.map(row => (
                  <div
                    key={row.field}
                    className={`grid grid-cols-3 p-2 gap-1 ${row.changed ? 'bg-blue-50/60 font-medium' : 'bg-white text-neutral-500'}`}
                  >
                    <span className="font-semibold text-neutral-800 truncate">{row.field}</span>
                    <span className="truncate">{row.before}</span>
                    <span className={`truncate ${row.changed ? 'text-blue-700 font-bold' : ''}`}>{row.after}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-center text-xs text-neutral-500">
              Edit or strip metadata first to see Before vs After comparison.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
