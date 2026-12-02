import React, { useEffect, useState, useMemo, useRef } from 'react';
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
  ClipboardCopy,
  ClipboardPaste,
  LayoutList,
} from 'lucide-react';

export type MetadataCategoryTab =
  | 'all-fields'
  | 'ownership'
  | 'camera'
  | 'exposure'
  | 'dates'
  | 'location'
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

function splitIsoDateAndTime(raw?: string): { datePart: string; timePart: string } {
  if (!raw || !raw.trim()) return { datePart: '', timePart: '' };
  const cleaned = raw.trim();
  // Match EXIF "YYYY:MM:DD HH:MM:SS" or ISO "YYYY-MM-DDTHH:MM:SS..."
  const m = cleaned.match(/^(\d{4})[-:](\d{2})[-:](\d{2})(?:[T\s](\d{2}:\d{2}(?::\d{2})?))?/);
  if (m) {
    return {
      datePart: `${m[1]}-${m[2]}-${m[3]}`,
      timePart: m[4] || '',
    };
  }
  const parsed = new Date(cleaned);
  if (!isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      datePart: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
      timePart: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`,
    };
  }
  return { datePart: cleaned, timePart: '' };
}

function combineDateAndTime(datePart: string, timePart: string): string {
  const d = datePart.trim();
  const t = timePart.trim();
  if (!d && !t) return '';
  if (d && t) return `${d}T${t.length === 5 ? `${t}:00` : t}`;
  if (d) return d;
  return t;
}

function parseIso6709Coordinates(loc?: string): { lat: string; lon: string } {
  if (!loc) return { lat: '', lon: '' };
  const m = loc.match(/([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/);
  if (m) {
    return { lat: m[1], lon: m[2] };
  }
  return { lat: '', lon: '' };
}

export const MetadataVisualEditor: React.FC<MetadataVisualEditorProps> = ({
  mode,
  file,
  initialTab = 'all-fields',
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
  const [showLocationPanel, setShowLocationPanel] = useState(initialTab === 'location');
  const [clipboardStatus, setClipboardStatus] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const locationSectionRef = useRef<HTMLDivElement>(null);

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

  // Unified 19 EXIF / Metadata fields matching the mobile Edit Exif layout for both Photo & Video
  const [datePart, setDatePart] = useState('');
  const [timePart, setTimePart] = useState('');
  const [author, setAuthor] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [comment, setComment] = useState('');
  const [keywords, setKeywords] = useState('');
  const [copyright, setCopyright] = useState('');
  const [cameraMake, setCameraMake] = useState('');
  const [cameraModel, setCameraModel] = useState('');
  const [lensMake, setLensMake] = useState('');
  const [lensModel, setLensModel] = useState('');
  const [aperture, setAperture] = useState('');
  const [digitalZoom, setDigitalZoom] = useState('');
  const [exposureBias, setExposureBias] = useState('');
  const [shutterSpeed, setShutterSpeed] = useState('');
  const [focalLength, setFocalLength] = useState('');
  const [focalLength35mm, setFocalLength35mm] = useState('');
  const [iso, setIso] = useState('');
  const [software, setSoftware] = useState('');
  const [rating, setRating] = useState('');
  const [whiteBalance, setWhiteBalance] = useState<'auto' | 'manual' | ''>('');
  const [flash, setFlash] = useState<'fired' | 'off' | ''>('');
  const [dateDigitized, setDateDigitized] = useState('');
  const [locationName, setLocationName] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [alt, setAlt] = useState('');
  const [language, setLanguage] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
    if (initialTab === 'location') setShowLocationPanel(true);
  }, [initialTab]);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setNatDims(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const populateFromPhoto = (m: ImageMetadata) => {
    const dt = splitIsoDateAndTime(m.dateCreated || m.camera?.dateTime);
    setDatePart(dt.datePart);
    setTimePart(dt.timePart);
    setAuthor(m.author || m.creator || '');
    setTitle(m.title || '');
    setDescription(m.description || '');
    setComment(m.comment || '');
    setKeywords(m.keywords?.join(', ') || '');
    setCopyright(m.copyright || '');
    setCameraMake(m.camera?.make || '');
    setCameraModel(m.camera?.model || '');
    setLensMake(m.camera?.lensMake || '');
    setLensModel(m.camera?.lens || '');
    setAperture(m.camera?.aperture ? m.camera.aperture.replace(/[^\d.]/g, '') : '');
    setDigitalZoom(m.camera?.digitalZoom ? m.camera.digitalZoom.replace(/[^\d.]/g, '') : '');
    setExposureBias(m.camera?.exposureCompensation ? m.camera.exposureCompensation.replace(/[^-\d.]/g, '') : '');
    setShutterSpeed(m.camera?.shutterSpeed?.replace(/s$/i, '') || '');
    setFocalLength(m.camera?.focalLength ? m.camera.focalLength.replace(/[^\d.]/g, '') : '');
    setFocalLength35mm(m.camera?.focalLength35mm ? String(m.camera.focalLength35mm) : '');
    setIso(m.camera?.iso ? String(m.camera.iso) : '');
    setSoftware(m.software || '');
    setRating(m.rating !== undefined ? String(m.rating) : '');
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
    setDateDigitized(m.dateDigitized || '');
    setLocationName(m.location || '');
    setLat(m.gps?.latitude !== undefined ? String(Number(m.gps.latitude.toFixed(6))) : '');
    setLon(m.gps?.longitude !== undefined ? String(Number(m.gps.longitude.toFixed(6))) : '');
    setAlt(m.gps?.altitude !== undefined ? String(Math.round(m.gps.altitude)) : '');
  };

  const populateFromVideo = (info: MediaStreamInfo) => {
    const t = info.tags || {};
    const dt = splitIsoDateAndTime(t.creation_time || t.date || t.creationdate);
    setDatePart(dt.datePart);
    setTimePart(dt.timePart);
    setAuthor(t.artist || t.author || t.album_artist || '');
    setTitle(t.title || '');
    setDescription(t.description || t.synopsis || '');
    setComment(t.comment || '');
    setKeywords(t.keywords || t.genre || '');
    setCopyright(t.copyright || '');
    setCameraMake(t.make || t['com.apple.quicktime.make'] || '');
    setCameraModel(t.model || t['com.apple.quicktime.model'] || '');
    setLensMake(t.lens_make || t['com.apple.quicktime.lens_make'] || '');
    setLensModel(t.lens_model || t.lens || t['com.apple.quicktime.lens_model'] || '');
    setAperture(t.aperture ? String(t.aperture).replace(/[^\d.]/g, '') : '');
    setDigitalZoom(t.digital_zoom ? String(t.digital_zoom).replace(/[^\d.]/g, '') : '');
    setExposureBias(t.exposure_bias ? String(t.exposure_bias).replace(/[^-\d.]/g, '') : '');
    setShutterSpeed(t.exposure_time || t.shutter_speed || '');
    setFocalLength(t.focal_length ? String(t.focal_length).replace(/[^\d.]/g, '') : '');
    setFocalLength35mm(t.focal_length_35mm ? String(t.focal_length_35mm).replace(/[^\d]/g, '') : '');
    setIso(t.iso ? String(t.iso).replace(/[^\d]/g, '') : '');
    setSoftware(t.encoder || t.software || t['com.apple.quicktime.software'] || '');
    const rawLoc = t.location || t['com.apple.quicktime.location.iso6709'] || '';
    setLocationName(rawLoc);
    const coords = parseIso6709Coordinates(rawLoc);
    setLat(coords.lat);
    setLon(coords.lon);
    setLanguage(info.language || t.language || '');
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoadingMeta(true);
    setPhotoMeta(null);
    setVideoMeta(null);
    setClipboardStatus(null);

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
        .catch(err => {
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
        })
        .catch(err => {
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

  const combinedDateTime = useMemo(() => combineDateAndTime(datePart, timePart), [datePart, timePart]);

  // Detected metadata chips automatically shown at the top immediately on upload
  const detectedChips = useMemo(() => {
    const chips: Array<{ label: string; value: string; tab: MetadataCategoryTab }> = [];
    if (datePart) chips.push({ label: 'Date', value: datePart, tab: 'all-fields' });
    if (timePart) chips.push({ label: 'Time', value: timePart, tab: 'all-fields' });
    if (author) chips.push({ label: 'Author', value: author, tab: 'all-fields' });
    if (title) chips.push({ label: 'Title', value: title, tab: 'all-fields' });
    if (description) chips.push({ label: 'Description', value: description, tab: 'all-fields' });
    if (comment) chips.push({ label: 'Comment', value: comment, tab: 'all-fields' });
    if (keywords) chips.push({ label: 'Keywords', value: keywords, tab: 'all-fields' });
    if (copyright) chips.push({ label: 'Copyright', value: copyright, tab: 'all-fields' });
    if (cameraMake) chips.push({ label: 'Camera Maker', value: cameraMake, tab: 'all-fields' });
    if (cameraModel) chips.push({ label: 'Camera Model', value: cameraModel, tab: 'all-fields' });
    if (lensModel) chips.push({ label: 'Lens', value: lensModel, tab: 'all-fields' });
    if (aperture) chips.push({ label: 'Aperture', value: `ƒ/${aperture}`, tab: 'all-fields' });
    if (digitalZoom) chips.push({ label: 'Digital Zoom', value: `${digitalZoom}x`, tab: 'all-fields' });
    if (exposureBias) chips.push({ label: 'Exposure Bias', value: `${exposureBias} EV`, tab: 'all-fields' });
    if (shutterSpeed) chips.push({ label: 'Exposure Time', value: shutterSpeed, tab: 'all-fields' });
    if (focalLength) chips.push({ label: 'Focal Length', value: `${focalLength}mm`, tab: 'all-fields' });
    if (focalLength35mm) chips.push({ label: '35mm Equiv.', value: `${focalLength35mm}mm`, tab: 'all-fields' });
    if (iso) chips.push({ label: 'ISO', value: iso, tab: 'all-fields' });
    if (software) chips.push({ label: 'Software', value: software, tab: 'all-fields' });
    if (lat && lon) chips.push({ label: 'GPS', value: `${lat}, ${lon}`, tab: 'location' });
    else if (locationName) chips.push({ label: 'Location', value: locationName, tab: 'location' });
    if (mode === 'video' && videoMeta?.resolution) {
      chips.push({ label: 'Resolution', value: videoMeta.resolution, tab: 'technical' });
    }
    if (mode === 'photo' && natDims) {
      chips.push({ label: 'Size', value: `${natDims.w}×${natDims.h}`, tab: 'technical' });
    }
    return chips;
  }, [
    datePart,
    timePart,
    author,
    title,
    description,
    comment,
    keywords,
    copyright,
    cameraMake,
    cameraModel,
    lensModel,
    aperture,
    digitalZoom,
    exposureBias,
    shutterSpeed,
    focalLength,
    focalLength35mm,
    iso,
    software,
    lat,
    lon,
    locationName,
    mode,
    videoMeta,
    natDims,
  ]);

  const handleReset = () => {
    if (mode === 'photo' && photoMeta) populateFromPhoto(photoMeta);
    if (mode === 'video' && videoMeta) populateFromVideo(videoMeta);
    setClipboardStatus(null);
  };

  const handleCopyClipboard = async () => {
    const payload = {
      datePart,
      timePart,
      author,
      title,
      description,
      comment,
      keywords,
      copyright,
      cameraMake,
      cameraModel,
      lensMake,
      lensModel,
      aperture,
      digitalZoom,
      exposureBias,
      shutterSpeed,
      focalLength,
      focalLength35mm,
      iso,
      software,
      locationName,
      lat,
      lon,
      alt,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setClipboardStatus({ text: 'Copied current metadata to clipboard.', tone: 'ok' });
    } catch {
      try {
        sessionStorage.setItem('zailograph_meta_clipboard', JSON.stringify(payload));
        setClipboardStatus({ text: 'Copied current metadata to app clipboard.', tone: 'ok' });
      } catch {
        setClipboardStatus({ text: 'Unable to access clipboard in this browser.', tone: 'err' });
      }
    }
  };

  const handlePasteClipboard = async () => {
    let rawText = '';
    try {
      rawText = await navigator.clipboard.readText();
    } catch {
      rawText = sessionStorage.getItem('zailograph_meta_clipboard') || '';
    }
    if (!rawText.trim()) {
      setClipboardStatus({ text: 'Clipboard is empty — copy metadata from an image or video first.', tone: 'err' });
      return;
    }
    try {
      const parsed = JSON.parse(rawText);
      if (parsed.datePart !== undefined) setDatePart(String(parsed.datePart || ''));
      if (parsed.timePart !== undefined) setTimePart(String(parsed.timePart || ''));
      if (parsed.author !== undefined) setAuthor(String(parsed.author || ''));
      if (parsed.title !== undefined) setTitle(String(parsed.title || ''));
      if (parsed.description !== undefined) setDescription(String(parsed.description || ''));
      if (parsed.comment !== undefined) setComment(String(parsed.comment || ''));
      if (parsed.keywords !== undefined) setKeywords(String(parsed.keywords || ''));
      if (parsed.copyright !== undefined) setCopyright(String(parsed.copyright || ''));
      if (parsed.cameraMake !== undefined) setCameraMake(String(parsed.cameraMake || ''));
      if (parsed.cameraModel !== undefined) setCameraModel(String(parsed.cameraModel || ''));
      if (parsed.lensMake !== undefined) setLensMake(String(parsed.lensMake || ''));
      if (parsed.lensModel !== undefined) setLensModel(String(parsed.lensModel || ''));
      if (parsed.aperture !== undefined) setAperture(String(parsed.aperture || ''));
      if (parsed.digitalZoom !== undefined) setDigitalZoom(String(parsed.digitalZoom || ''));
      if (parsed.exposureBias !== undefined) setExposureBias(String(parsed.exposureBias || ''));
      if (parsed.shutterSpeed !== undefined) setShutterSpeed(String(parsed.shutterSpeed || ''));
      if (parsed.focalLength !== undefined) setFocalLength(String(parsed.focalLength || ''));
      if (parsed.focalLength35mm !== undefined) setFocalLength35mm(String(parsed.focalLength35mm || ''));
      if (parsed.iso !== undefined) setIso(String(parsed.iso || ''));
      if (parsed.software !== undefined) setSoftware(String(parsed.software || ''));
      if (parsed.locationName !== undefined) setLocationName(String(parsed.locationName || ''));
      if (parsed.lat !== undefined) setLat(String(parsed.lat || ''));
      if (parsed.lon !== undefined) setLon(String(parsed.lon || ''));
      if (parsed.alt !== undefined) setAlt(String(parsed.alt || ''));
      setClipboardStatus({ text: 'Pasted metadata from clipboard cleanly.', tone: 'ok' });
    } catch {
      setClipboardStatus({ text: 'Clipboard text was not valid metadata JSON.', tone: 'err' });
    }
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
        digitalZoom: digitalZoom !== '' ? Number(digitalZoom) : '',
        exposureCompensation: exposureBias !== '' ? Number(exposureBias) : '',
        focalLength: focalLength !== '' ? Number(focalLength) : '',
        focalLength35mm: focalLength35mm !== '' ? Number(focalLength35mm) : '',
        whiteBalance,
        flash,
        dateCreated: combinedDateTime,
        dateDigitized,
        location: locationName,
        latitude: lat !== '' ? Number(lat) : '',
        longitude: lon !== '' ? Number(lon) : '',
        altitude: alt !== '' ? Number(alt) : '',
      });
    } else {
      onSaveVideo({
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        comment: comment.trim() || undefined,
        keywords: keywords.trim() || undefined,
        artist: author.trim() || undefined,
        author: author.trim() || undefined,
        copyright: copyright.trim() || undefined,
        genre: keywords.trim() || undefined,
        software: software.trim() || undefined,
        make: cameraMake.trim() || undefined,
        model: cameraModel.trim() || undefined,
        lensMake: lensMake.trim() || undefined,
        lensModel: lensModel.trim() || undefined,
        aperture: aperture.trim() || undefined,
        digitalZoom: digitalZoom.trim() || undefined,
        exposureBias: exposureBias.trim() || undefined,
        exposureTime: shutterSpeed.trim() || undefined,
        focalLength: focalLength.trim() || undefined,
        focalLength35mm: focalLength35mm.trim() || undefined,
        iso: iso.trim() || undefined,
        date: datePart.trim() || undefined,
        creationTime: combinedDateTime || undefined,
        location: locationName.trim() || undefined,
        latitude: lat !== '' ? Number(lat) : '',
        longitude: lon !== '' ? Number(lon) : '',
        language: language.trim() || undefined,
      });
    }
  };

  const openLocationEditor = () => {
    setShowLocationPanel(true);
    setActiveTab('location');
    setTimeout(() => {
      locationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const isWritable = mode === 'photo' ? Boolean(photoCap?.canLosslessWrite ?? true) : true;

  // All 19 unified fields displayed identically for both Photo & Video, matching uploaded Edit Exif screenshots
  const allRows: Array<{
    id: string;
    label: string;
    value: string;
    onChange: (val: string) => void;
    type?: 'text' | 'date' | 'time' | 'number';
    step?: string;
    placeholder?: string;
    category: 'dates' | 'ownership' | 'camera' | 'exposure';
  }> = [
    { id: 'date', label: 'Date', value: datePart, onChange: setDatePart, type: 'date', placeholder: '< click to edit >', category: 'dates' },
    { id: 'time', label: 'Time', value: timePart, onChange: setTimePart, type: 'time', step: '1', placeholder: '< click to edit >', category: 'dates' },
    { id: 'author', label: 'Author', value: author, onChange: setAuthor, placeholder: '< tap / type to edit >', category: 'ownership' },
    { id: 'title', label: 'Title', value: title, onChange: setTitle, placeholder: '< tap / type to edit >', category: 'ownership' },
    { id: 'description', label: 'Description', value: description, onChange: setDescription, placeholder: '< tap / type to edit >', category: 'ownership' },
    { id: 'comment', label: 'Comment', value: comment, onChange: setComment, placeholder: '< tap / type to edit >', category: 'ownership' },
    { id: 'keywords', label: 'Keywords', value: keywords, onChange: setKeywords, placeholder: '< tap / type to edit >', category: 'ownership' },
    { id: 'copyright', label: 'Copyright', value: copyright, onChange: setCopyright, placeholder: '< tap / type to edit >', category: 'ownership' },
    { id: 'cameraMake', label: 'Camera Maker', value: cameraMake, onChange: setCameraMake, placeholder: '< tap / type to edit >', category: 'camera' },
    { id: 'cameraModel', label: 'Camera Model', value: cameraModel, onChange: setCameraModel, placeholder: '< tap / type to edit >', category: 'camera' },
    { id: 'lensMake', label: 'Camera Lens Maker', value: lensMake, onChange: setLensMake, placeholder: '< tap / type to edit >', category: 'camera' },
    { id: 'lensModel', label: 'Camera Lens model', value: lensModel, onChange: setLensModel, placeholder: '< tap / type to edit >', category: 'camera' },
    { id: 'aperture', label: 'Aperture', value: aperture, onChange: setAperture, type: 'number', step: '0.1', placeholder: '< tap / type to edit >', category: 'exposure' },
    { id: 'digitalZoom', label: 'Digital Zoom', value: digitalZoom, onChange: setDigitalZoom, type: 'number', step: '0.1', placeholder: '< tap / type to edit >', category: 'exposure' },
    { id: 'exposureBias', label: 'Exposure Bias Value', value: exposureBias, onChange: setExposureBias, type: 'number', step: '0.1', placeholder: '< tap / type to edit >', category: 'exposure' },
    { id: 'exposureTime', label: 'Exposure Time', value: shutterSpeed, onChange: setShutterSpeed, placeholder: '< tap / type to edit > (e.g. 1/125)', category: 'exposure' },
    { id: 'focalLength', label: 'Focal Length', value: focalLength, onChange: setFocalLength, type: 'number', step: '0.1', placeholder: '< tap / type to edit >', category: 'exposure' },
    { id: 'focalLength35mm', label: 'Focal Length in 35mm', value: focalLength35mm, onChange: setFocalLength35mm, type: 'number', step: '1', placeholder: '< tap / type to edit >', category: 'exposure' },
    { id: 'iso', label: 'ISO', value: iso, onChange: setIso, type: 'number', step: '1', placeholder: '< tap / type to edit >', category: 'exposure' },
    { id: 'software', label: 'Software', value: software, onChange: setSoftware, placeholder: '< tap / type to edit >', category: 'camera' },
  ];

  const tabs: Array<{ id: MetadataCategoryTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'all-fields', label: 'Edit Exif (All 19 Fields)', icon: LayoutList },
    { id: 'ownership', label: 'Ownership & Title', icon: ShieldCheck },
    { id: 'camera', label: 'Camera & Lens', icon: Camera },
    { id: 'exposure', label: 'Exposure & ISO', icon: SlidersHorizontal },
    { id: 'dates', label: 'Date & Time', icon: Calendar },
    { id: 'location', label: 'Edit Location', icon: MapPin },
    { id: 'technical', label: 'Technical Info', icon: Cpu },
    { id: 'all', label: 'Raw JSON Tags', icon: ListTree },
  ];

  const filteredRows =
    activeTab === 'all-fields'
      ? allRows
      : allRows.filter(r => r.category === activeTab);

  return (
    <div className="space-y-4">
      {/* Top Preview & Current File Summary Card */}
      <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-4 p-4 rounded-2xl bg-neutral-50 border border-neutral-200 items-start">
        <div className="rounded-xl bg-black/5 border border-neutral-200 overflow-hidden flex items-center justify-center min-h-[140px] max-h-[190px]">
          {previewUrl && mode === 'photo' && (
            <img
              src={previewUrl}
              alt={file.name}
              onLoad={e => setNatDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="max-h-[185px] w-auto object-contain"
            />
          )}
          {previewUrl && mode === 'video' && (
            <video src={previewUrl} controls className="max-h-[185px] w-full object-contain bg-black" />
          )}
        </div>

        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold">
              {mode === 'photo'
                ? photoCap?.formatLabel || 'Inspecting Image...'
                : `${videoCap?.container || 'Video'} Metadata Container`}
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
              <span>Automatically reading current metadata from {file.name}...</span>
            </div>
          ) : (
            <p className="text-xs text-neutral-600 leading-relaxed flex items-start gap-2">
              {isWritable ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{capNote}</span>
            </p>
          )}
        </div>
      </div>

      {/* Auto-Displayed Current File Metadata Card */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-sky-50 to-indigo-50 border border-blue-200 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs sm:text-sm font-bold text-blue-950">
              {isLoadingMeta
                ? 'Reading Current File Metadata...'
                : detectedChips.length > 0
                ? `Current Metadata Automatically Loaded (${detectedChips.length} Fields Found)`
                : 'No Embedded Metadata Found Yet — Click Any Row Below to Add'}
            </h3>
          </div>
          {detectedChips.length > 0 && (
            <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              ✓ Auto-Displayed &amp; Editable Below
            </span>
          )}
        </div>

        {detectedChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {detectedChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveTab(chip.tab)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs text-neutral-800 hover:border-blue-500 transition cursor-pointer"
              >
                <span className="font-bold text-blue-700 text-[10px] uppercase tracking-wider">{chip.label}:</span>
                <span className="font-semibold text-neutral-900 max-w-[200px] truncate">{chip.value}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category Filter Tabs (swipeable rail on mobile, wrap on desktop) */}
      <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap mobile-scroll-rail items-center gap-1.5 p-2 rounded-2xl bg-neutral-100 border border-neutral-200">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[38px] shrink-0 whitespace-nowrap transition ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:bg-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Quick Video & Photo Camera Details Presets when Camera tab is focused */}
      {activeTab === 'camera' && (
        <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-950">
            <Camera className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{mode === 'video' ? 'Video Camera & Lens Details (Quick Presets or Custom):' : 'Camera & Lens Details (Quick Presets or Custom):'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: 'iPhone 16 Pro', make: 'Apple', model: 'iPhone 16 Pro', lMake: 'Apple', lModel: 'iPhone 16 Pro back triple camera 6.765mm f/1.78', sw: 'iOS 19' },
              { label: 'Sony Alpha FX3', make: 'Sony', model: 'ILME-FX3', lMake: 'Sony', lModel: 'FE 24-70mm F2.8 GM II', sw: 'Sony Catalyst' },
              { label: 'Canon EOS R5', make: 'Canon', model: 'Canon EOS R5', lMake: 'Canon', lModel: 'RF 24-70mm F2.8 L IS USM', sw: 'Canon Digital Photo' },
              { label: 'DJI Osmo / Drone', make: 'DJI', model: 'Osmo Pocket 3', lMake: 'DJI', lModel: '20mm F2.0', sw: 'DJI Mimo' },
            ].map(p => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setCameraMake(p.make);
                  setCameraModel(p.model);
                  setLensMake(p.lMake);
                  setLensModel(p.lModel);
                  setSoftware(p.sw);
                }}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-100/70 border border-blue-200 text-[11px] font-semibold text-blue-800 cursor-pointer transition"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Unified iOS-Style Key / Editable Value Metadata Sheet (Photo & Video) */}
      {(activeTab === 'all-fields' ||
        activeTab === 'ownership' ||
        activeTab === 'camera' ||
        activeTab === 'exposure' ||
        activeTab === 'dates') && (
        <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden shadow-2xs">
          <div className="px-4 py-2.5 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider">
              {mode === 'photo' ? 'Edit Exif Metadata' : 'Edit Video Metadata'}
            </span>
            <span className="text-[11px] font-medium text-neutral-500">
              {filteredRows.filter(r => Boolean(r.value)).length} of {filteredRows.length} populated
            </span>
          </div>

          <div className="divide-y divide-neutral-100">
            {filteredRows.map(row => {
              const hasValue = Boolean(row.value && row.value.trim());
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-[125px_minmax(0,1fr)] min-[400px]:grid-cols-[155px_minmax(0,1fr)] sm:grid-cols-[210px_minmax(0,1fr)] items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-2.5 hover:bg-blue-50/30 transition"
                >
                  <label
                    htmlFor={`meta-row-${row.id}`}
                    className="text-xs sm:text-sm font-medium text-neutral-600 flex items-center gap-1.5 min-w-0"
                  >
                    <span className="truncate">{row.label}</span>
                    {hasValue && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Detected or entered" />}
                  </label>
                  <input
                    id={`meta-row-${row.id}`}
                    type={row.type || 'text'}
                    step={row.step}
                    disabled={!isWritable}
                    value={row.value}
                    onChange={e => row.onChange(e.target.value)}
                    placeholder={row.placeholder}
                    className={`w-full px-2.5 sm:px-3 py-1.5 rounded-lg text-sm sm:text-sm text-right sm:text-left bg-transparent focus:bg-white border border-transparent focus:border-blue-400 focus:outline-none disabled:opacity-50 ${
                      hasValue ? 'font-semibold text-neutral-900' : 'text-neutral-500 placeholder:text-neutral-400'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Location / GPS Editor (Opened inline by Edit Location button or Location tab) */}
      {(activeTab === 'location' || showLocationPanel) && (
        <div
          ref={locationSectionRef}
          className="p-4 rounded-2xl bg-white border border-blue-200 space-y-3 shadow-2xs"
        >
          {mode === 'video' && !lat && !lon && !locationName && (
            <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200/90 text-xs text-blue-900 leading-relaxed">
              💡 <strong>Note:</strong> Desktop and emulator screen recordings (e.g. BlueStacks, OBS) have no GPS hardware and contain no original coordinates. You can enter Latitude and Longitude below to geotag this video.
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-blue-950 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-blue-600" />
              <span>Edit Location &amp; GPS Coordinates</span>
            </h4>
            {(lat || lon || locationName) && (
              <button
                type="button"
                onClick={() => {
                  setLat('');
                  setLon('');
                  setAlt('');
                  setLocationName('');
                }}
                className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 text-[11px] font-semibold cursor-pointer"
              >
                Clear Location
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                disabled={!isWritable}
                value={lat}
                onChange={e => setLat(e.target.value)}
                placeholder="37.7749"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                disabled={!isWritable}
                value={lon}
                onChange={e => setLon(e.target.value)}
                placeholder="-122.4194"
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1">
                {mode === 'photo' ? 'Altitude (m) / Place Name' : 'Location / ISO 6709'}
              </label>
              <input
                disabled={!isWritable}
                value={locationName}
                onChange={e => setLocationName(e.target.value)}
                placeholder={mode === 'photo' ? 'San Francisco, CA' : '+37.7749-122.4194/'}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Technical Details Tab */}
      {activeTab === 'technical' && (
        <div className="p-4 rounded-2xl bg-white border border-neutral-200 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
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

      {/* Raw Tags Tab */}
      {activeTab === 'all' && (
        <div className="p-4 rounded-2xl bg-neutral-900 text-emerald-300 max-h-80 overflow-y-auto text-xs font-mono border border-neutral-800">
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

      {/* Uploaded-Screenshot Action Bar: Remove Exif | Edit Location | Copy / Paste metadata from clipboard | Save */}
      <div className="space-y-2.5 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => (mode === 'photo' ? onSavePhoto({}, 'remove-image-metadata') : onSaveVideo({}, true))}
            className="w-full px-4 py-2.5 rounded-xl bg-white hover:bg-red-50 border border-amber-400 text-amber-700 hover:text-red-700 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px] transition"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{mode === 'photo' ? 'Remove Exif' : 'Remove Metadata'}</span>
          </button>

          <button
            type="button"
            onClick={openLocationEditor}
            className="w-full px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-amber-400 text-amber-700 hover:text-blue-700 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px] transition"
          >
            <MapPin className="w-4 h-4 shrink-0" />
            <span>Edit Location</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handlePasteClipboard}
            className="w-full px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-amber-400 text-amber-700 hover:text-blue-700 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px] transition"
          >
            <ClipboardPaste className="w-4 h-4 shrink-0" />
            <span>Paste metadata from clipboard</span>
          </button>

          <button
            type="button"
            onClick={handleCopyClipboard}
            className="w-full px-4 py-2.5 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px] transition"
          >
            <ClipboardCopy className="w-4 h-4 shrink-0" />
            <span>Copy metadata to clipboard</span>
          </button>
        </div>

        {clipboardStatus && (
          <p className={`text-xs font-medium px-3 py-1.5 rounded-xl ${clipboardStatus.tone === 'ok' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
            {clipboardStatus.text}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[42px] hover:bg-neutral-50 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Changes</span>
          </button>

          <button
            type="button"
            disabled={isRunning || !isWritable}
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer min-h-[44px] shadow-sm transition"
          >
            <Download className="w-4 h-4" />
            <span>{isRunning ? 'Saving...' : 'Save & Verify Metadata'}</span>
          </button>
        </div>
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
                  <th className="p-2.5 font-semibold">Original</th>
                  <th className="p-2.5 font-semibold">Saved Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {(() => {
                  const rows = result.reportData.diff as Array<{ field: string; before: string; after: string; changed: boolean }>;
                  const visible = rows.filter(r => r.changed || r.after !== '—' || r.before !== '—');
                  if (visible.length === 0) {
                    return (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-neutral-500 italic">
                          File container stripped cleanly of all metadata tags.
                        </td>
                      </tr>
                    );
                  }
                  return visible.map((row, i) => (
                    <tr key={i} className={row.changed ? 'bg-blue-50/50 font-medium' : ''}>
                      <td className="p-2.5 text-neutral-700 font-semibold">
                        <div className="flex items-center gap-1.5">
                          <span>{row.field}</span>
                          {row.changed && row.after !== '—' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                              ✓ Saved
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-2.5 text-neutral-500 font-mono break-all max-w-[200px]">{row.before}</td>
                      <td className="p-2.5 text-neutral-900 font-mono font-semibold break-all max-w-[200px]">{row.after}</td>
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
