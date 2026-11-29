import React, { useEffect, useState, useMemo } from 'react';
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
  Sparkles,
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
    const locStr = t.location || t['com.apple.quicktime.location.iso6709'] || '';
    setLocationName(locStr);
    if (locStr) {
      const match = locStr.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)(?:([+-]\d+(?:\.\d+)?))?/);
      if (match) {
        setLat(match[1]);
        setLon(match[2]);
        if (match[3]) setAlt(match[3]);
      }
    } else {
      setLat('');
      setLon('');
      setAlt('');
    }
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

          // Smart auto-tab switch: if ownership is empty but camera or GPS was detected, jump there!
          if (!parsed.title && !parsed.author && !parsed.copyright && initialTab === 'ownership') {
            if (parsed.camera?.make || parsed.camera?.model) {
              setActiveTab('camera');
            } else if (parsed.gps?.latitude !== undefined) {
              setActiveTab('location');
            }
          }
        })
        .catch((err) => {
          console.warn('Photo metadata parse warning:', err);
        })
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

          // Smart auto-tab switch: if ownership is empty but camera/encoder is detected
          const t = probed.tags || {};
          if (!t.title && !t.artist && (t.make || t.model || t.encoder) && initialTab === 'ownership') {
            setActiveTab('camera');
          }
        })
        .catch((err) => {
          console.warn('Video metadata probe warning:', err);
        })
        .finally(() => {
          if (!cancelled) setIsLoadingMeta(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [file, mode]);

  // Detected metadata chips summary for the header showcase
  const detectedChips = useMemo(() => {
    const chips: Array<{ label: string; value: string; tab: MetadataCategoryTab }> = [];
    if (mode === 'photo' && photoMeta) {
      if (photoMeta.camera?.make || photoMeta.camera?.model) {
        chips.push({
          label: 'Camera',
          value: [photoMeta.camera?.make, photoMeta.camera?.model].filter(Boolean).join(' '),
          tab: 'camera',
        });
      }
      if (photoMeta.camera?.lens || photoMeta.camera?.lensMake) {
        chips.push({
          label: 'Lens',
          value: (photoMeta.camera?.lens || photoMeta.camera?.lensMake)!,
          tab: 'camera',
        });
      }
      if (photoMeta.gps?.latitude !== undefined && photoMeta.gps?.longitude !== undefined) {
        chips.push({
          label: 'GPS Location',
          value: `${photoMeta.gps.latitude.toFixed(4)}°, ${photoMeta.gps.longitude.toFixed(4)}°`,
          tab: 'location',
        });
      }
      if (photoMeta.dateCreated) {
        chips.push({
          label: 'Date Taken',
          value: photoMeta.dateCreated,
          tab: 'dates',
        });
      }
      if (photoMeta.camera?.iso) {
        chips.push({
          label: 'ISO',
          value: `ISO ${photoMeta.camera.iso}`,
          tab: 'exposure',
        });
      }
      if (photoMeta.camera?.aperture) {
        chips.push({
          label: 'Aperture',
          value: photoMeta.camera.aperture,
          tab: 'exposure',
        });
      }
      if (photoMeta.camera?.shutterSpeed) {
        chips.push({
          label: 'Shutter',
          value: photoMeta.camera.shutterSpeed,
          tab: 'exposure',
        });
      }
      if (photoMeta.title) {
        chips.push({ label: 'Title', value: photoMeta.title, tab: 'ownership' });
      }
      if (photoMeta.author || photoMeta.creator) {
        chips.push({ label: 'Author', value: (photoMeta.author || photoMeta.creator)!, tab: 'ownership' });
      }
      if (photoMeta.copyright) {
        chips.push({ label: 'Copyright', value: photoMeta.copyright, tab: 'ownership' });
      }
      if (photoMeta.software) {
        chips.push({ label: 'Software', value: photoMeta.software, tab: 'camera' });
      }
    } else if (mode === 'video' && videoMeta) {
      const t = videoMeta.tags || {};
      if (t.title) chips.push({ label: 'Title', value: t.title, tab: 'ownership' });
      if (t.artist || t.author || t.album_artist) {
        chips.push({ label: 'Artist', value: (t.artist || t.author || t.album_artist)!, tab: 'ownership' });
      }
      if (t.copyright) chips.push({ label: 'Copyright', value: t.copyright, tab: 'ownership' });
      if (t.make || t.model) {
        chips.push({ label: 'Camera / Device', value: [t.make, t.model].filter(Boolean).join(' '), tab: 'camera' });
      }
      if (t.encoder || t.software) {
        chips.push({ label: 'Encoder', value: (t.encoder || t.software)!, tab: 'camera' });
      }
      if (t.creation_time || t.date) {
        chips.push({ label: 'Date', value: (t.creation_time || t.date)!, tab: 'dates' });
      }
      if (t.location) {
        chips.push({ label: 'Location', value: t.location, tab: 'location' });
      }
      if (videoMeta.resolution) {
        chips.push({ label: 'Resolution', value: videoMeta.resolution, tab: 'technical' });
      }
      if (videoMeta.durationFormatted) {
        chips.push({ label: 'Duration', value: videoMeta.durationFormatted, tab: 'technical' });
      }
    }
    return chips;
  }, [mode, photoMeta, videoMeta]);

  // Tab detection flags
  const tabHasData = useMemo(() => {
    return {
      ownership: Boolean(title || author || copyright || description || comment || keywords),
      camera: Boolean(cameraMake || cameraModel || lensMake || lensModel || software),
      exposure: Boolean(iso || shutterSpeed || aperture || focalLength || whiteBalance || flash),
      dates: Boolean(dateCreated || dateDigitized),
      location: Boolean(lat || lon || locationName),
      technical: Boolean(natDims || videoMeta?.resolution || videoMeta?.durationFormatted),
      all: true,
    };
  }, [title, author, copyright, description, comment, keywords, cameraMake, cameraModel, lensMake, lensModel, software, iso, shutterSpeed, aperture, focalLength, whiteBalance, flash, dateCreated, dateDigitized, lat, lon, locationName, natDims, videoMeta]);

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
      let finalLocation = locationName.trim();
      if (lat.trim() && lon.trim() && (!finalLocation || finalLocation.includes('/'))) {
        const fLat = parseFloat(lat);
        const fLon = parseFloat(lon);
        if (!isNaN(fLat) && !isNaN(fLon)) {
          const sLat = (fLat >= 0 ? '+' : '') + fLat.toFixed(4);
          const sLon = (fLon >= 0 ? '+' : '') + fLon.toFixed(4);
          const sAlt = alt.trim() && !isNaN(parseFloat(alt)) ? (parseFloat(alt) >= 0 ? '+' : '') + parseFloat(alt).toFixed(1) : '';
          finalLocation = `${sLat}${sLon}${sAlt}/`;
        }
      }

      onSaveVideo({
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        comment: comment.trim() || undefined,
        artist: author.trim() || undefined,
        author: author.trim() || undefined,
        copyright: copyright.trim() || undefined,
        genre: keywords.trim() || undefined,
        software: software.trim() || undefined,
        make: cameraMake.trim() || undefined,
        model: cameraModel.trim() || undefined,
        creationTime: dateCreated.trim() || undefined,
        location: finalLocation || undefined,
        language: language.trim() || undefined,
      });
    }
  };

  const detectedBadge = (hasVal: boolean, editable: boolean) => {
    if (!editable) {
      return (
        <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-600">
          Format Locked
        </span>
      );
    }
    if (hasVal) {
      return (
        <span className="ml-2 text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
          ✓ Detected in File
        </span>
      );
    }
    return (
      <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500">
        Empty
      </span>
    );
  };

  const fieldHelper = (currentVal: string, origVal: string | undefined, onResetToOrig: () => void) => {
    if (origVal && origVal.trim()) {
      const isModified = currentVal !== origVal;
      return (
        <div className="flex items-center justify-between text-[11px] mt-1 text-emerald-700">
          <span className="truncate">✓ Original in file: &ldquo;{origVal}&rdquo;</span>
          {isModified && (
            <button
              type="button"
              onClick={onResetToOrig}
              className="text-blue-600 font-semibold hover:underline ml-2 shrink-0 cursor-pointer"
            >
              Reset to original
            </button>
          )}
        </div>
      );
    }
    return (
      <div className="text-[11px] mt-1 text-neutral-400">
        Not set in file &mdash; type to add new tag
      </div>
    );
  };

  const inputCls =
    'w-full px-3 py-2 rounded-xl border border-neutral-300 text-sm bg-white text-neutral-900 focus:border-blue-500 focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-400 disabled:cursor-not-allowed min-h-[40px]';

  const tabs: Array<{ id: MetadataCategoryTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'ownership', label: 'Ownership & Title', icon: ShieldCheck },
    { id: 'camera', label: 'Camera & Device', icon: Camera },
    { id: 'exposure', label: 'Exposure', icon: SlidersHorizontal },
    { id: 'dates', label: 'Date & Time', icon: Calendar },
    { id: 'location', label: 'GPS & Location', icon: MapPin },
    { id: 'technical', label: 'Technical Details', icon: Cpu },
    { id: 'all', label: 'Raw Tags', icon: ListTree },
  ];

  const isPhotoWritable = mode === 'photo' ? Boolean(photoCap?.canLosslessWrite) : true;
  const canEditExifCamera = mode === 'photo' ? Boolean(photoCap?.supportsExifCamera) : Boolean(videoCap?.writableCameraTags?.length);
  const canEditExposure = mode === 'photo' ? Boolean(photoCap?.supportsExifCamera) : false;
  const canEditGps = mode === 'photo' ? Boolean(photoCap?.supportsGps) : Boolean(videoCap?.container === 'MP4' || videoCap?.container === 'MOV');

  // Original detected baseline values for resetting individual fields
  const origPhoto = photoMeta || {};
  const origVideo = videoMeta?.tags || {};

  return (
    <div className="space-y-4">
      {/* Top Preview & Capability Card */}
      <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-4 p-4 rounded-2xl bg-neutral-50 border border-neutral-200 items-start">
        <div className="rounded-xl bg-black/5 border border-neutral-200 overflow-hidden flex items-center justify-center min-h-[150px] max-h-[200px]">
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
            <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold">
              {mode === 'photo' ? (photoCap?.formatLabel || 'Inspecting...') : (videoCap?.container || 'Inspecting Container...')}
            </span>
            {natDims && (
              <span className="text-xs font-mono text-neutral-600 bg-white px-2 py-0.5 rounded-md border border-neutral-200">
                {natDims.w} &times; {natDims.h} px
              </span>
            )}
            {videoMeta?.resolution && (
              <span className="text-xs font-mono text-neutral-600 bg-white px-2 py-0.5 rounded-md border border-neutral-200">
                {videoMeta.resolution} &middot; {videoMeta.durationFormatted || ''}
              </span>
            )}
          </div>

          {isLoadingMeta ? (
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-ping" />
              <span>Scanning embedded metadata tags inside your file...</span>
            </div>
          ) : (
            <p className="text-xs text-neutral-600 leading-relaxed flex items-start gap-2">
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

      {/* Prominent Detected Metadata Showcase Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/90 via-sky-50/60 to-indigo-50/50 border border-blue-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs sm:text-sm font-bold text-neutral-900">
              {isLoadingMeta
                ? 'Inspecting Embedded Metadata...'
                : detectedChips.length > 0
                ? `Original File Metadata (${detectedChips.length} Tags Detected)`
                : 'No Embedded Tags Detected in Original File'}
            </h3>
          </div>
          {detectedChips.length > 0 && (
            <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300/80 px-2.5 py-0.5 rounded-full">
              ✓ Pre-filled for Editing
            </span>
          )}
        </div>

        {detectedChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {detectedChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveTab(chip.tab)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-neutral-200/90 text-xs text-neutral-800 shadow-2xs hover:border-blue-500 hover:text-blue-700 transition cursor-pointer"
                title={`Click to view/edit ${chip.label} under ${chip.tab}`}
              >
                <span className="font-bold text-neutral-400 text-[10px] uppercase tracking-wider">{chip.label}:</span>
                <span className="font-semibold text-neutral-900 max-w-[220px] truncate">{chip.value}</span>
              </button>
            ))}
          </div>
        ) : !isLoadingMeta && (
          <p className="text-xs text-neutral-500">
            This file does not contain any pre-existing tags. Type your metadata below to write new title, artist, copyright, or location details.
          </p>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-neutral-100 border border-neutral-200">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          const hasDetected = tabHasData[t.id];

          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[36px] transition ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:bg-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
              {hasDetected && t.id !== 'all' && (
                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : 'bg-emerald-500'}`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Category Form Content */}
      <div className="p-4 rounded-2xl bg-white border border-neutral-200">
        {activeTab === 'ownership' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold block mb-1">
                Title {detectedBadge(Boolean(title), isPhotoWritable)}
              </label>
              <input value={title} disabled={!isPhotoWritable} onChange={e => setTitle(e.target.value)} placeholder="Add a title..." className={inputCls} />
              {fieldHelper(title, mode === 'photo' ? origPhoto.title : origVideo.title, () => setTitle(mode === 'photo' ? origPhoto.title || '' : origVideo.title || ''))}
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Author / Artist {detectedBadge(Boolean(author), isPhotoWritable)}
              </label>
              <input value={author} disabled={!isPhotoWritable} onChange={e => setAuthor(e.target.value)} placeholder="Creator name..." className={inputCls} />
              {fieldHelper(author, mode === 'photo' ? (origPhoto.author || origPhoto.creator) : (origVideo.artist || origVideo.author), () => setAuthor(mode === 'photo' ? (origPhoto.author || origPhoto.creator || '') : (origVideo.artist || origVideo.author || '')))}
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Copyright Notice {detectedBadge(Boolean(copyright), isPhotoWritable)}
              </label>
              <input value={copyright} disabled={!isPhotoWritable} onChange={e => setCopyright(e.target.value)} placeholder="© 2026 Your Name" className={inputCls} />
              {fieldHelper(copyright, mode === 'photo' ? origPhoto.copyright : origVideo.copyright, () => setCopyright(mode === 'photo' ? origPhoto.copyright || '' : origVideo.copyright || ''))}
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                {mode === 'photo' ? 'Keywords / Tags' : 'Genre / Category'} {detectedBadge(Boolean(keywords), isPhotoWritable)}
              </label>
              <input value={keywords} disabled={!isPhotoWritable} onChange={e => setKeywords(e.target.value)} placeholder="travel, sunset, 2026" className={inputCls} />
              {fieldHelper(keywords, mode === 'photo' ? origPhoto.keywords?.join(', ') : origVideo.genre, () => setKeywords(mode === 'photo' ? origPhoto.keywords?.join(', ') || '' : origVideo.genre || ''))}
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">
                Description / Caption {detectedBadge(Boolean(description), isPhotoWritable)}
              </label>
              <input value={description} disabled={!isPhotoWritable} onChange={e => setDescription(e.target.value)} placeholder="Describe this file..." className={inputCls} />
              {fieldHelper(description, mode === 'photo' ? origPhoto.description : origVideo.description, () => setDescription(mode === 'photo' ? origPhoto.description || '' : origVideo.description || ''))}
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Comment {detectedBadge(Boolean(comment), isPhotoWritable)}
              </label>
              <input value={comment} disabled={!isPhotoWritable} onChange={e => setComment(e.target.value)} placeholder="Optional notes..." className={inputCls} />
              {fieldHelper(comment, mode === 'photo' ? origPhoto.comment : origVideo.comment, () => setComment(mode === 'photo' ? origPhoto.comment || '' : origVideo.comment || ''))}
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
              {fieldHelper(cameraMake, mode === 'photo' ? origPhoto.camera?.make : origVideo.make, () => setCameraMake(mode === 'photo' ? origPhoto.camera?.make || '' : origVideo.make || ''))}
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Camera Model {detectedBadge(Boolean(cameraModel), canEditExifCamera)}
              </label>
              <input value={cameraModel} disabled={!canEditExifCamera} onChange={e => setCameraModel(e.target.value)} placeholder="e.g. iPhone 16 Pro, EOS R5" className={inputCls} />
              {fieldHelper(cameraModel, mode === 'photo' ? origPhoto.camera?.model : origVideo.model, () => setCameraModel(mode === 'photo' ? origPhoto.camera?.model || '' : origVideo.model || ''))}
            </div>
            {mode === 'photo' && (
              <>
                <div>
                  <label className="text-xs font-semibold block mb-1">
                    Lens Make {detectedBadge(Boolean(lensMake), Boolean(photoCap?.supportsExifCamera))}
                  </label>
                  <input value={lensMake} disabled={!photoCap?.supportsExifCamera} onChange={e => setLensMake(e.target.value)} placeholder="e.g. Canon, Sigma" className={inputCls} />
                  {fieldHelper(lensMake, origPhoto.camera?.lensMake, () => setLensMake(origPhoto.camera?.lensMake || ''))}
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">
                    Lens Model {detectedBadge(Boolean(lensModel), Boolean(photoCap?.supportsExifCamera))}
                  </label>
                  <input value={lensModel} disabled={!photoCap?.supportsExifCamera} onChange={e => setLensModel(e.target.value)} placeholder="e.g. RF 24-70mm f/2.8" className={inputCls} />
                  {fieldHelper(lensModel, origPhoto.camera?.lens, () => setLensModel(origPhoto.camera?.lens || ''))}
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold block mb-1">
                Recording Software / App {detectedBadge(Boolean(software), isPhotoWritable)}
              </label>
              <input value={software} disabled={!isPhotoWritable} onChange={e => setSoftware(e.target.value)} placeholder="Software name" className={inputCls} />
              {fieldHelper(software, mode === 'photo' ? origPhoto.software : origVideo.encoder, () => setSoftware(mode === 'photo' ? origPhoto.software || '' : origVideo.encoder || ''))}
            </div>
          </div>
        )}

        {activeTab === 'exposure' && (
          <div className="space-y-4">
            {mode === 'video' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Standard video containers (MP4, MOV, MKV, AVI, WebM) do not store per-shot still-camera EXIF exposure atoms (ISO, shutter speed, f-stop, focal length). Zailo Graph never fakes these fields inside comment tags.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1">
                  ISO Speed {detectedBadge(Boolean(iso), canEditExposure)}
                </label>
                <input type="number" value={iso} disabled={!canEditExposure} onChange={e => setIso(e.target.value)} placeholder="e.g. 100" className={inputCls} />
                {fieldHelper(iso, origPhoto.camera?.iso ? String(origPhoto.camera.iso) : '', () => setIso(origPhoto.camera?.iso ? String(origPhoto.camera.iso) : ''))}
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Shutter Speed {detectedBadge(Boolean(shutterSpeed), canEditExposure)}
                </label>
                <input value={shutterSpeed} disabled={!canEditExposure} onChange={e => setShutterSpeed(e.target.value)} placeholder="e.g. 1/125" className={inputCls + ' font-mono'} />
                {fieldHelper(shutterSpeed, origPhoto.camera?.shutterSpeed, () => setShutterSpeed(origPhoto.camera?.shutterSpeed || ''))}
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Aperture (f-stop) {detectedBadge(Boolean(aperture), canEditExposure)}
                </label>
                <input type="number" step="0.1" value={aperture} disabled={!canEditExposure} onChange={e => setAperture(e.target.value)} placeholder="e.g. 2.8" className={inputCls} />
                {fieldHelper(aperture, origPhoto.camera?.aperture, () => setAperture(origPhoto.camera?.aperture?.replace(/[^\d.]/g, '') || ''))}
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Focal Length (mm) {detectedBadge(Boolean(focalLength), canEditExposure)}
                </label>
                <input type="number" step="1" value={focalLength} disabled={!canEditExposure} onChange={e => setFocalLength(e.target.value)} placeholder="e.g. 35" className={inputCls} />
                {fieldHelper(focalLength, origPhoto.camera?.focalLength, () => setFocalLength(origPhoto.camera?.focalLength?.replace(/[^\d.]/g, '') || ''))}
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
              {fieldHelper(dateCreated, mode === 'photo' ? origPhoto.dateCreated : (origVideo.creation_time || origVideo.date), () => setDateCreated(mode === 'photo' ? origPhoto.dateCreated || '' : (origVideo.creation_time || origVideo.date || '')))}
            </div>
            {mode === 'photo' && (
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Date Digitized {detectedBadge(Boolean(dateDigitized), Boolean(photoCap?.supportsExifCamera))}
                </label>
                <input value={dateDigitized} disabled={!photoCap?.supportsExifCamera} onChange={e => setDateDigitized(e.target.value)} placeholder="2026-11-28T10:30:00" className={inputCls + ' font-mono'} />
                {fieldHelper(dateDigitized, origPhoto.dateDigitized, () => setDateDigitized(origPhoto.dateDigitized || ''))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'location' && (
          <div className="space-y-4">
            {mode === 'video' && !origVideo.location && !lat && !lon && (
              <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200/90 text-xs text-blue-900 leading-relaxed">
                💡 <strong>Original File Note:</strong> Screen recordings and PC game captures (e.g. BlueStacks, OBS) do not contain physical GPS hardware and have no embedded coordinates in the original file. You can enter Latitude and Longitude below to geotag this video.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Latitude {detectedBadge(Boolean(lat), canEditGps)}
                </label>
                <input type="number" step="any" value={lat} disabled={!canEditGps} onChange={e => setLat(e.target.value)} placeholder="37.7749" className={inputCls + ' font-mono'} />
                {fieldHelper(lat, mode === 'photo' ? (origPhoto.gps?.latitude !== undefined ? String(origPhoto.gps.latitude.toFixed(6)) : '') : '', () => setLat(mode === 'photo' && origPhoto.gps?.latitude !== undefined ? String(origPhoto.gps.latitude.toFixed(6)) : ''))}
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Longitude {detectedBadge(Boolean(lon), canEditGps)}
                </label>
                <input type="number" step="any" value={lon} disabled={!canEditGps} onChange={e => setLon(e.target.value)} placeholder="-122.4194" className={inputCls + ' font-mono'} />
                {fieldHelper(lon, mode === 'photo' ? (origPhoto.gps?.longitude !== undefined ? String(origPhoto.gps.longitude.toFixed(6)) : '') : '', () => setLon(mode === 'photo' && origPhoto.gps?.longitude !== undefined ? String(origPhoto.gps.longitude.toFixed(6)) : ''))}
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Altitude (meters) {detectedBadge(Boolean(alt), canEditGps)}
                </label>
                <input type="number" step="1" value={alt} disabled={!canEditGps} onChange={e => setAlt(e.target.value)} placeholder="15" className={inputCls + ' font-mono'} />
              </div>
              <div className="sm:col-span-3">
                <label className="text-xs font-semibold block mb-1">
                  {mode === 'photo' ? 'City / Location Name (XMP)' : 'Location / GPS (ISO 6709 string or Name)'} {detectedBadge(Boolean(locationName), isPhotoWritable)}
                </label>
                <input
                  value={locationName}
                  disabled={!isPhotoWritable || (mode === 'video' && !canEditGps)}
                  onChange={e => setLocationName(e.target.value)}
                  placeholder={mode === 'video' ? '+37.7749-122.4194/ or City Name' : 'San Francisco, CA'}
                  className={inputCls}
                />
                {fieldHelper(locationName, mode === 'photo' ? origPhoto.location : origVideo.location, () => setLocationName(mode === 'photo' ? origPhoto.location || '' : origVideo.location || ''))}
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
                className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold cursor-pointer"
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
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Dimensions:</strong> {photoMeta?.width || natDims?.w || '—'} &times; {photoMeta?.height || natDims?.h || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Format:</strong> {photoMeta?.format || file.type || 'Image'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Color Space:</strong> {photoMeta?.colorSpace || 'Standard'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>ICC Profile:</strong> {photoMeta?.iccProfile || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Orientation:</strong> {photoMeta?.orientation || 'Normal'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>File Size:</strong> {(file.size / 1024).toFixed(1)} KB</div>
              </>
            ) : (
              <>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Container:</strong> {videoMeta?.containerFormat || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Resolution:</strong> {videoMeta?.resolution || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Aspect Ratio:</strong> {videoMeta?.aspectRatio || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Frame Rate:</strong> {videoMeta?.fps ? `${videoMeta.fps} fps` : '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Video Codec:</strong> {videoMeta?.videoCodec || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Audio Codec:</strong> {videoMeta?.audioCodec || '—'} {videoMeta?.audioChannels ? `(${videoMeta.audioChannels})` : ''}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Bitrate:</strong> {videoMeta?.bitrateKbps ? `${videoMeta.bitrateKbps} kbps` : '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Duration:</strong> {videoMeta?.durationFormatted || '—'}</div>
                <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200"><strong>Rotation:</strong> {videoMeta?.rotationDeg !== undefined ? `${videoMeta.rotationDeg}°` : '0°'}</div>
              </>
            )}
          </div>
        )}

        {activeTab === 'all' && (
          <div className="max-h-72 overflow-y-auto text-xs font-mono bg-neutral-900 text-emerald-300 p-3 rounded-xl border border-neutral-800">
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
            className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[40px] hover:bg-neutral-50 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Changes</span>
          </button>

          {mode === 'photo' && photoCap?.supportsGps && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onSavePhoto({}, 'remove-image-gps')}
              className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold cursor-pointer min-h-[40px] hover:bg-amber-100 transition"
            >
              Remove GPS Only
            </button>
          )}

          <button
            type="button"
            disabled={isRunning}
            onClick={() => (mode === 'photo' ? onSavePhoto({}, 'remove-image-metadata') : onSaveVideo({}, true))}
            className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[40px] hover:bg-red-100 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove All Metadata</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isRunning || !isPhotoWritable}
          onClick={handleSave}
          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer min-h-[44px] shadow-sm transition"
        >
          <Download className="w-4 h-4" />
          <span>{isRunning ? 'Saving...' : 'Save & Verify Metadata'}</span>
        </button>
      </div>

      {/* Verified Before & After Comparison Table */}
      {result?.reportData?.diff && Array.isArray(result.reportData.diff) && (
        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-emerald-900">
              Verified Metadata Changes in Output File
            </h4>
            <button
              type="button"
              onClick={() => onDownload(result.blob, result.filename)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {result.filename}</span>
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-emerald-200/80 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-600">
                <tr>
                  <th className="p-2.5 font-semibold">Field</th>
                  <th className="p-2.5 font-semibold">Original in File</th>
                  <th className="p-2.5 font-semibold">Verified Saved Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(() => {
                  const rows = (result.reportData.diff as Array<{ field: string; before: string; after: string; changed: boolean }>);
                  const visible = rows.filter(r => r.changed || r.after !== '—' || r.before !== '—');
                  if (visible.length === 0) {
                    return (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-neutral-500 italic">
                          File container stripped cleanly of all metadata tags (-map_metadata -1).
                        </td>
                      </tr>
                    );
                  }
                  return visible.map((row, i) => (
                    <tr key={i} className={row.changed ? 'bg-emerald-50/60 font-medium' : ''}>
                      <td className="p-2.5 text-neutral-800 font-semibold flex items-center gap-1.5">
                        {row.field}
                        {row.changed && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">
                            ✓ Saved
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-neutral-500 font-mono">{row.before}</td>
                      <td className="p-2.5 text-emerald-950 font-mono font-semibold">{row.after}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
