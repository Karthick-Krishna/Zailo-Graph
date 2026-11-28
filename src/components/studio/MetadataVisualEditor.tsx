import React, { useEffect, useState } from 'react';
import type { EditablePhotoMetadata, ImageMetadata } from '../../types/image';
import type { EditableMediaMetadata, MediaStreamInfo } from '../../services/media/ffmpegEngine';
import type { UnifiedJobOutput } from '../../services/platformDispatcher';
import {
  Camera,
  SlidersHorizontal,
  Calendar,
  MapPin,
  ShieldCheck,
  Cpu,
  ListTree,
  RotateCcw,
  Trash2,
  Download,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

export type MetadataCategoryTab =
  | 'camera'
  | 'exposure'
  | 'dates'
  | 'location'
  | 'ownership'
  | 'technical'
  | 'all';

interface MetadataVisualEditorProps {
  mode: 'photo' | 'video';
  file: File;
  initialTab?: MetadataCategoryTab;
  isRunning: boolean;
  result: UnifiedJobOutput | null;
  onSavePhoto: (fields: EditablePhotoMetadata, overrideToolId?: string) => void;
  onSaveVideo: (fields: EditableMediaMetadata, stripAll?: boolean) => void;
  onDownload: (blob: Blob, filename: string) => void;
}

export const MetadataVisualEditor: React.FC<MetadataVisualEditorProps> = ({
  mode,
  file,
  initialTab = 'ownership',
  isRunning,
  result,
  onSavePhoto,
  onSaveVideo,
  onDownload,
}) => {
  const [activeTab, setActiveTab] = useState<MetadataCategoryTab>(initialTab);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [natDims, setNatDims] = useState<{ w: number; h: number } | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(true);

  const [photoMeta, setPhotoMeta] = useState<ImageMetadata | null>(null);
  const [videoMeta, setVideoMeta] = useState<MediaStreamInfo | null>(null);
  const [capNote, setCapNote] = useState<string>('');
  const [photoCap, setPhotoCap] = useState<{
    formatLabel: string;
    canLosslessWrite: boolean;
    supportsExifCamera: boolean;
    supportsGps: boolean;
    supportsOwnershipAndXmp: boolean;
  } | null>(null);
  const [videoCap, setVideoCap] = useState<{
    container: string;
    writableCameraTags: string[];
    unsupportedFields: string[];
  } | null>(null);

  // Form state populated from real detected metadata
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [comment, setComment] = useState('');
  const [author, setAuthor] = useState('');
  const [copyright, setCopyright] = useState('');
  const [keywords, setKeywords] = useState('');
  const [rating, setRating] = useState('');
  const [software, setSoftware] = useState('');
  const [cameraMake, setCameraMake] = useState('');
  const [cameraModel, setCameraModel] = useState('');
  const [lensMake, setLensMake] = useState('');
  const [lensModel, setLensModel] = useState('');
  const [iso, setIso] = useState('');
  const [shutterSpeed, setShutterSpeed] = useState('');
  const [aperture, setAperture] = useState('');
  const [focalLength, setFocalLength] = useState('');
  const [whiteBalance, setWhiteBalance] = useState<'auto' | 'manual' | ''>('');
  const [flash, setFlash] = useState<'fired' | 'off' | ''>('');
  const [dateCreated, setDateCreated] = useState('');
  const [dateDigitized, setDateDigitized] = useState('');
  const [locationName, setLocationName] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [alt, setAlt] = useState('');
  const [language, setLanguage] = useState('');
  const [clearCats, setClearCats] = useState<Array<'gps' | 'camera' | 'ownership' | 'dates'>>([]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setNatDims(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const populateFromPhoto = (m: ImageMetadata) => {
    setTitle(m.title || '');
    setDescription(m.description || '');
    setComment(m.comment || '');
    setAuthor(m.author || m.creator || '');
    setCopyright(m.copyright || '');
    setKeywords(m.keywords?.join(', ') || '');
    setRating(m.rating !== undefined ? String(m.rating) : '');
    setSoftware(m.software || '');
    setCameraMake(m.camera?.make || '');
    setCameraModel(m.camera?.model || '');
    setLensMake(m.camera?.lensMake || '');
    setLensModel(m.camera?.lens || '');
    setIso(m.camera?.iso ? String(m.camera.iso) : '');
    setShutterSpeed(m.camera?.shutterSpeed?.replace(/s$/i, '') || '');
    setAperture(m.camera?.aperture ? m.camera.aperture.replace(/[^\d.]/g, '') : '');
    setFocalLength(m.camera?.focalLength ? m.camera.focalLength.replace(/[^\d.]/g, '') : '');
    setWhiteBalance(
      m.camera?.whiteBalance?.toLowerCase() === 'auto'
        ? 'auto'
        : m.camera?.whiteBalance?.toLowerCase() === 'manual'
        ? 'manual'
        : ''
    );
    setFlash(
      m.camera?.flash?.toLowerCase().includes('fired') && !m.camera.flash.toLowerCase().includes('not')
        ? 'fired'
        : m.camera?.flash
        ? 'off'
        : ''
    );
    setDateCreated(m.dateCreated || '');
    setDateDigitized(m.dateDigitized || '');
    setLocationName(m.location || '');
    setLat(m.gps?.latitude !== undefined ? String(Number(m.gps.latitude.toFixed(6))) : '');
    setLon(m.gps?.longitude !== undefined ? String(Number(m.gps.longitude.toFixed(6))) : '');
    setAlt(m.gps?.altitude !== undefined ? String(Math.round(m.gps.altitude)) : '');
    setClearCats([]);
  };

  const populateFromVideo = (info: MediaStreamInfo) => {
    const t = info.tags || {};
    setTitle(t.title || '');
    setDescription(t.description || t.synopsis || '');
    setComment(t.comment || '');
    setAuthor(t.artist || t.author || t.album_artist || '');
    setCopyright(t.copyright || '');
    setKeywords(t.genre || '');
    setSoftware(t.encoder || t['com.apple.quicktime.software'] || '');
    setCameraMake(t.make || t['com.apple.quicktime.make'] || '');
    setCameraModel(t.model || t['com.apple.quicktime.model'] || '');
    setDateCreated(t.creation_time || t.date || '');
    setLocationName(t.location || t['com.apple.quicktime.location.iso6709'] || '');
    setLanguage(info.language || t.language || '');
    setClearCats([]);
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoadingMeta(true);
    setPhotoMeta(null);
    setVideoMeta(null);

    if (mode === 'photo') {
      import('../../services/metadata/photoMetadataDispatcherHelper')
        .then(async m => {
          const cap = m.getPhotoMetadataCapabilities(file.name || file.type);
          const parsed = await m.parsePhotoMetadataFullOrFallback(file);
          if (cancelled) return;
          setPhotoCap(cap);
          setCapNote(cap.note);
          setPhotoMeta(parsed);
          populateFromPhoto(parsed);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setIsLoadingMeta(false);
        });
    } else {
      import('../../services/media/ffmpegEngine')
        .then(async m => {
          const cap = m.getVideoContainerCapabilities(file.name);
          const probed = await m.probeMediaFile(file);
          if (cancelled) return;
          setVideoCap(cap);
          setCapNote(cap.summaryNote);
          setVideoMeta(probed);
          populateFromVideo(probed);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setIsLoadingMeta(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [file, mode]);

  const handleReset = () => {
    if (mode === 'photo' && photoMeta) populateFromPhoto(photoMeta);
    if (mode === 'video' && videoMeta) populateFromVideo(videoMeta);
  };

  const handleSave = () => {
    if (mode === 'photo') {
      onSavePhoto({
        title,
        description,
        comment,
        author,
        copyright,
        keywords,
        rating: rating !== '' ? Number(rating) : '',
        software,
        cameraMake,
        cameraModel,
        lensMake,
        lensModel,
        iso: iso !== '' ? Number(iso) : '',
        shutterSpeed,
        aperture: aperture !== '' ? Number(aperture) : '',
        focalLength: focalLength !== '' ? Number(focalLength) : '',
        whiteBalance,
        flash,
        dateCreated,
        dateDigitized,
        location: locationName,
        latitude: lat !== '' ? Number(lat) : '',
        longitude: lon !== '' ? Number(lon) : '',
        altitude: alt !== '' ? Number(alt) : '',
        clearCategories: clearCats.length > 0 ? clearCats : undefined,
      });
    } else {
      onSaveVideo({
        title,
        description,
        comment,
        artist: author,
        author,
        copyright,
        genre: keywords,
        software,
        make: cameraMake,
        model: cameraModel,
        creationTime: dateCreated,
        location: locationName,
        language,
      });
    }
  };

  const detectedBadge = (hasVal: boolean, editable: boolean) => {
    if (!editable) {
      return (
        <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
          Unsupported in format
        </span>
      );
    }
    if (hasVal) {
      return (
        <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
          Detected
        </span>
      );
    }
    return (
      <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
        Empty
      </span>
    );
  };

  const inputCls =
    'w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 disabled:bg-neutral-100 dark:disabled:bg-neutral-950 disabled:text-neutral-400 disabled:cursor-not-allowed min-h-[40px]';

  const tabs: Array<{ id: MetadataCategoryTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'ownership', label: 'Ownership & Title', icon: ShieldCheck },
    { id: 'camera', label: 'Camera', icon: Camera },
    { id: 'exposure', label: 'Exposure', icon: SlidersHorizontal },
    { id: 'dates', label: 'Date & Time', icon: Calendar },
    { id: 'location', label: 'GPS & Location', icon: MapPin },
    { id: 'technical', label: 'Technical', icon: Cpu },
    { id: 'all', label: 'All Tags', icon: ListTree },
  ];

  const isPhotoWritable = mode === 'photo' ? Boolean(photoCap?.canLosslessWrite) : true;
  const canEditExifCamera = mode === 'photo' ? Boolean(photoCap?.supportsExifCamera) : Boolean(videoCap?.writableCameraTags?.length);
  const canEditExposure = mode === 'photo' ? Boolean(photoCap?.supportsExifCamera) : false;
  const canEditGps = mode === 'photo' ? Boolean(photoCap?.supportsGps) : Boolean(videoCap?.container === 'MP4' || videoCap?.container === 'MOV');

  return (
    <div className="space-y-4">
      {/* Top Preview & Capability Card */}
      <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-4 p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950/70 border border-neutral-200 dark:border-neutral-800 items-start">
        <div className="rounded-xl bg-black/5 dark:bg-black/40 border border-neutral-200 dark:border-neutral-800 overflow-hidden flex items-center justify-center min-h-[150px] max-h-[200px]">
          {previewUrl && mode === 'photo' && (
            <img
              src={previewUrl}
              alt={file.name}
              onLoad={e => setNatDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="max-h-[190px] w-auto object-contain"
            />
          )}
          {previewUrl && mode === 'video' && (
            <video src={previewUrl} controls className="max-h-[190px] w-full object-contain bg-black" />
          )}
        </div>

        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 text-xs font-semibold">
              {mode === 'photo' ? (photoCap?.formatLabel || 'Inspecting...') : (videoCap?.container || 'Probing...')}
            </span>
            {natDims && (
              <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                {natDims.w} &times; {natDims.h} px
              </span>
            )}
            {videoMeta?.resolution && (
              <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                {videoMeta.resolution} &middot; {videoMeta.durationFormatted || ''} &middot; {videoMeta.videoCodec || ''}
              </span>
            )}
          </div>

          {isLoadingMeta ? (
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Reading embedded EXIF, IPTC, XMP, and stream metadata from your file...
            </p>
          ) : (
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed flex items-start gap-2">
              {isPhotoWritable ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{capNote}</span>
            </p>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[36px] transition ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Category Content */}
      <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
        {activeTab === 'ownership' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">
                Title {detectedBadge(Boolean(title), isPhotoWritable)}
              </label>
              <input value={title} disabled={!isPhotoWritable} onChange={e => setTitle(e.target.value)} placeholder="Add a title..." className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Author / Artist {detectedBadge(Boolean(author), isPhotoWritable)}
              </label>
              <input value={author} disabled={!isPhotoWritable} onChange={e => setAuthor(e.target.value)} placeholder="Creator name..." className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Copyright Notice {detectedBadge(Boolean(copyright), isPhotoWritable)}
              </label>
              <input value={copyright} disabled={!isPhotoWritable} onChange={e => setCopyright(e.target.value)} placeholder="© 2026 Your Name" className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                {mode === 'photo' ? 'Keywords / Tags' : 'Genre / Category'} {detectedBadge(Boolean(keywords), isPhotoWritable)}
              </label>
              <input value={keywords} disabled={!isPhotoWritable} onChange={e => setKeywords(e.target.value)} placeholder="travel, sunset, 2026" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">
                Description / Caption {detectedBadge(Boolean(description), isPhotoWritable)}
              </label>
              <input value={description} disabled={!isPhotoWritable} onChange={e => setDescription(e.target.value)} placeholder="Describe this file..." className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Comment {detectedBadge(Boolean(comment), isPhotoWritable)}
              </label>
              <input value={comment} disabled={!isPhotoWritable} onChange={e => setComment(e.target.value)} placeholder="Optional notes..." className={inputCls} />
            </div>
            {mode === 'photo' ? (
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Rating (1–5) {detectedBadge(Boolean(rating), isPhotoWritable)}
                </label>
                <select value={rating} disabled={!isPhotoWritable} onChange={e => setRating(e.target.value)} className={inputCls}>
                  <option value="">None</option>
                  <option value="1">1 Star</option>
                  <option value="2">2 Stars</option>
                  <option value="3">3 Stars</option>
                  <option value="4">4 Stars</option>
                  <option value="5">5 Stars</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Audio Track Language (3-letter ISO) {detectedBadge(Boolean(language), true)}
                </label>
                <input value={language} onChange={e => setLanguage(e.target.value)} placeholder="eng, spa, fra" className={inputCls + ' font-mono'} />
              </div>
            )}
          </div>
        )}

        {activeTab === 'camera' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">
                Camera Make {detectedBadge(Boolean(cameraMake), canEditExifCamera)}
              </label>
              <input value={cameraMake} disabled={!canEditExifCamera} onChange={e => setCameraMake(e.target.value)} placeholder="e.g. Apple, Canon, Sony" className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Camera Model {detectedBadge(Boolean(cameraModel), canEditExifCamera)}
              </label>
              <input value={cameraModel} disabled={!canEditExifCamera} onChange={e => setCameraModel(e.target.value)} placeholder="e.g. iPhone 16 Pro, EOS R5" className={inputCls} />
            </div>
            {mode === 'photo' && (
              <>
                <div>
                  <label className="text-xs font-semibold block mb-1">
                    Lens Make {detectedBadge(Boolean(lensMake), Boolean(photoCap?.supportsExifCamera))}
                  </label>
                  <input value={lensMake} disabled={!photoCap?.supportsExifCamera} onChange={e => setLensMake(e.target.value)} placeholder="e.g. Canon, Sigma" className={inputCls} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">
                    Lens Model {detectedBadge(Boolean(lensModel), Boolean(photoCap?.supportsExifCamera))}
                  </label>
                  <input value={lensModel} disabled={!photoCap?.supportsExifCamera} onChange={e => setLensModel(e.target.value)} placeholder="e.g. RF 24-70mm f/2.8" className={inputCls} />
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">
                Recording Software / App {detectedBadge(Boolean(software), isPhotoWritable)}
              </label>
              <input value={software} disabled={!isPhotoWritable} onChange={e => setSoftware(e.target.value)} placeholder="Software name" className={inputCls} />
            </div>
          </div>
        )}

        {activeTab === 'exposure' && (
          <div className="space-y-4">
            {mode === 'video' && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                Standard video containers (MP4, MOV, MKV, AVI, WebM) do not store per-shot still-camera EXIF exposure atoms (ISO, shutter speed, f-stop, focal length). Zailo Graph never fakes these fields inside comment tags.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1">
                  ISO Speed {detectedBadge(Boolean(iso), canEditExposure)}
                </label>
                <input type="number" value={iso} disabled={!canEditExposure} onChange={e => setIso(e.target.value)} placeholder="e.g. 100" className={inputCls} />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Shutter Speed {detectedBadge(Boolean(shutterSpeed), canEditExposure)}
                </label>
                <input value={shutterSpeed} disabled={!canEditExposure} onChange={e => setShutterSpeed(e.target.value)} placeholder="e.g. 1/125" className={inputCls + ' font-mono'} />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Aperture (f-stop) {detectedBadge(Boolean(aperture), canEditExposure)}
                </label>
                <input type="number" step="0.1" value={aperture} disabled={!canEditExposure} onChange={e => setAperture(e.target.value)} placeholder="e.g. 2.8" className={inputCls} />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Focal Length (mm) {detectedBadge(Boolean(focalLength), canEditExposure)}
                </label>
                <input type="number" step="1" value={focalLength} disabled={!canEditExposure} onChange={e => setFocalLength(e.target.value)} placeholder="e.g. 35" className={inputCls} />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  White Balance {detectedBadge(Boolean(whiteBalance), canEditExposure)}
                </label>
                <select value={whiteBalance} disabled={!canEditExposure} onChange={e => setWhiteBalance(e.target.value as any)} className={inputCls}>
                  <option value="">Unset / Original</option>
                  <option value="auto">Auto</option>
                  <option value="manual">Manual</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Flash {detectedBadge(Boolean(flash), canEditExposure)}
                </label>
                <select value={flash} disabled={!canEditExposure} onChange={e => setFlash(e.target.value as any)} className={inputCls}>
                  <option value="">Unset / Original</option>
                  <option value="fired">Fired</option>
                  <option value="off">Did Not Fire</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'dates' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">
                {mode === 'photo' ? 'Date Taken (Original)' : 'Creation Date / Time'} {detectedBadge(Boolean(dateCreated), isPhotoWritable)}
              </label>
              <input value={dateCreated} disabled={!isPhotoWritable} onChange={e => setDateCreated(e.target.value)} placeholder="2026-11-28T10:30:00" className={inputCls + ' font-mono'} />
            </div>
            {mode === 'photo' && (
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Date Digitized {detectedBadge(Boolean(dateDigitized), Boolean(photoCap?.supportsExifCamera))}
                </label>
                <input value={dateDigitized} disabled={!photoCap?.supportsExifCamera} onChange={e => setDateDigitized(e.target.value)} placeholder="2026-11-28T10:30:00" className={inputCls + ' font-mono'} />
              </div>
            )}
          </div>
        )}

        {activeTab === 'location' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {mode === 'photo' ? (
                <>
                  <div>
                    <label className="text-xs font-semibold block mb-1">
                      Latitude {detectedBadge(Boolean(lat), canEditGps)}
                    </label>
                    <input type="number" step="any" value={lat} disabled={!canEditGps} onChange={e => setLat(e.target.value)} placeholder="37.7749" className={inputCls + ' font-mono'} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold block mb-1">
                      Longitude {detectedBadge(Boolean(lon), canEditGps)}
                    </label>
                    <input type="number" step="any" value={lon} disabled={!canEditGps} onChange={e => setLon(e.target.value)} placeholder="-122.4194" className={inputCls + ' font-mono'} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold block mb-1">
                      Altitude (meters) {detectedBadge(Boolean(alt), canEditGps)}
                    </label>
                    <input type="number" step="1" value={alt} disabled={!canEditGps} onChange={e => setAlt(e.target.value)} placeholder="15" className={inputCls + ' font-mono'} />
                  </div>
                </>
              ) : null}
              <div className="sm:col-span-3">
                <label className="text-xs font-semibold block mb-1">
                  {mode === 'photo' ? 'City / Location Name (XMP)' : 'Location / GPS (ISO 6709)'} {detectedBadge(Boolean(locationName), isPhotoWritable)}
                </label>
                <input
                  value={locationName}
                  disabled={!isPhotoWritable || (mode === 'video' && !canEditGps)}
                  onChange={e => setLocationName(e.target.value)}
                  placeholder={mode === 'video' ? '+37.7749-122.4194/' : 'San Francisco, CA'}
                  className={inputCls}
                />
              </div>
            </div>
            {(lat || lon || locationName) && (
              <button
                type="button"
                onClick={() => {
                  setLat('');
                  setLon('');
                  setAlt('');
                  setLocationName('');
                }}
                className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 text-xs font-semibold cursor-pointer"
              >
                Clear Location Fields Before Saving
              </button>
            )}
          </div>
        )}

        {activeTab === 'technical' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {mode === 'photo' ? (
              <>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Dimensions:</strong> {photoMeta?.width || natDims?.w || '—'} &times; {photoMeta?.height || natDims?.h || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Format:</strong> {photoMeta?.format || file.type || 'Image'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Color Space:</strong> {photoMeta?.colorSpace || 'Standard'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>ICC Profile:</strong> {photoMeta?.iccProfile || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Orientation:</strong> {photoMeta?.orientation || 'Normal'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>File Size:</strong> {(file.size / 1024).toFixed(1)} KB</div>
              </>
            ) : (
              <>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Container:</strong> {videoMeta?.containerFormat || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Resolution:</strong> {videoMeta?.resolution || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Aspect Ratio:</strong> {videoMeta?.aspectRatio || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Frame Rate:</strong> {videoMeta?.fps ? `${videoMeta.fps} fps` : '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Video Codec:</strong> {videoMeta?.videoCodec || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Audio Codec:</strong> {videoMeta?.audioCodec || '—'} {videoMeta?.audioChannels ? `(${videoMeta.audioChannels})` : ''}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Bitrate:</strong> {videoMeta?.bitrateKbps ? `${videoMeta.bitrateKbps} kbps` : '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Duration:</strong> {videoMeta?.durationFormatted || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950"><strong>Rotation:</strong> {videoMeta?.rotationDeg !== undefined ? `${videoMeta.rotationDeg}°` : '0°'}</div>
              </>
            )}
          </div>
        )}

        {activeTab === 'all' && (
          <div className="max-h-72 overflow-y-auto text-xs font-mono bg-neutral-950 text-emerald-300 p-3 rounded-xl">
            <pre className="whitespace-pre-wrap break-all">
              {JSON.stringify(
                mode === 'photo'
                  ? photoMeta || { message: 'No embedded metadata tags detected in this file.' }
                  : videoMeta || { message: 'No container tags detected.' },
                null,
                2
              )}
            </pre>
          </div>
        )}
      </div>

      {/* Selective Removal & Save Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Changes</span>
          </button>

          {mode === 'photo' && photoCap?.supportsGps && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onSavePhoto({}, 'remove-image-gps')}
              className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold cursor-pointer min-h-[40px]"
            >
              Remove GPS Only
            </button>
          )}

          <button
            type="button"
            disabled={isRunning}
            onClick={() => (mode === 'photo' ? onSavePhoto({}, 'remove-image-metadata') : onSaveVideo({}, true))}
            className="px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[40px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove All Metadata</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isRunning || !isPhotoWritable}
          onClick={handleSave}
          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 dark:disabled:bg-neutral-800 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer min-h-[44px] shadow-sm"
        >
          <Download className="w-4 h-4" />
          <span>{isRunning ? 'Saving...' : 'Save & Verify Metadata'}</span>
        </button>
      </div>

      {/* Verified Before & After Comparison Table */}
      {result?.reportData?.diff && Array.isArray(result.reportData.diff) && (
        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
              Verified Metadata Changes in Output File
            </h4>
            <button
              type="button"
              onClick={() => onDownload(result.blob, result.filename)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {result.filename}</span>
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-emerald-200/80 dark:border-emerald-800 bg-white dark:bg-neutral-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-400">
                <tr>
                  <th className="p-2.5 font-semibold">Field</th>
                  <th className="p-2.5 font-semibold">Original</th>
                  <th className="p-2.5 font-semibold">Saved Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {(result.reportData.diff as Array<{ field: string; before: string; after: string; changed: boolean }>).map((row, i) => (
                  <tr key={i} className={row.changed ? 'bg-blue-50/50 dark:bg-blue-950/30 font-medium' : ''}>
                    <td className="p-2.5 text-neutral-700 dark:text-neutral-300">{row.field}</td>
                    <td className="p-2.5 text-neutral-500 font-mono">{row.before}</td>
                    <td className="p-2.5 text-neutral-900 dark:text-neutral-100 font-mono">{row.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
