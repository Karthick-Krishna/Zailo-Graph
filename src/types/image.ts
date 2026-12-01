export interface ImageMetadata {
  format?: string;
  width?: number;
  height?: number;
  aspectRatio?: number;
  orientation?: number;
  colorSpace?: string;
  hasAlpha?: boolean;
  title?: string;
  description?: string;
  author?: string;
  creator?: string;
  copyright?: string;
  keywords?: string[];
  rating?: number;
  comment?: string;
  software?: string;
  dateCreated?: string;
  dateDigitized?: string;
  dateModified?: string;
  location?: string;
  iccProfile?: string;
  camera?: {
    make?: string;
    model?: string;
    lensMake?: string;
    lens?: string;
    focalLength?: string;
    focalLength35mm?: number;
    digitalZoom?: string;
    iso?: number;
    aperture?: string;
    shutterSpeed?: string;
    exposureCompensation?: string;
    exposureMode?: string;
    meteringMode?: string;
    flash?: string;
    whiteBalance?: string;
    dateTime?: string;
  };
  gps?: {
    latitude?: number;
    longitude?: number;
    altitude?: number;
  };
  iptc?: Record<string, any>;
  xmp?: Record<string, any>;
  rawExifTags?: Record<string, any>;
}

export interface EditablePhotoMetadata {
  title?: string;
  description?: string;
  comment?: string;
  author?: string;
  copyright?: string;
  keywords?: string;
  rating?: number | '';
  software?: string;
  cameraMake?: string;
  cameraModel?: string;
  lensMake?: string;
  lensModel?: string;
  iso?: number | '';
  shutterSpeed?: string; // e.g. "1/125" or "0.5"
  aperture?: number | ''; // e.g. 2.8
  focalLength?: number | ''; // mm e.g. 35
  focalLength35mm?: number | ''; // 35mm equivalent e.g. 50
  digitalZoom?: number | ''; // e.g. 1.0 or 2.0
  exposureCompensation?: number | ''; // EV e.g. -0.3
  whiteBalance?: 'auto' | 'manual' | '';
  flash?: 'fired' | 'off' | '';
  dateCreated?: string;
  dateDigitized?: string;
  orientation?: number;
  location?: string;
  latitude?: number | '';
  longitude?: number | '';
  altitude?: number | '';
  clearCategories?: Array<'gps' | 'camera' | 'ownership' | 'dates' | 'all'>;
}

export interface ImageItem {
  id: string;
  name: string;
  size: number; // File size in bytes
  type: string; // MIME type
  blob: Blob;
  url: string; // Object URL for original
  width: number;
  height: number;
  previewUrl: string; // Fast 512px thumbnail URL
  metadata: ImageMetadata;

  // Transformation result
  processedBlob?: Blob;
  processedUrl?: string;
  processedSize?: number;
  processedWidth?: number;
  processedHeight?: number;

  // Status & Progress
  status: 'idle' | 'processing' | 'done' | 'error';
  progress: number; // 0 - 100
  error?: string;
  lastUtilityApplied?: string;
  extraData?: any;
  createdAt: number;
}
