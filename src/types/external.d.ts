declare module 'piexifjs' {
  export const TagValues: Record<string, any>;
  export const ImageIFD: Record<string, number>;
  export const ExifIFD: Record<string, number>;
  export const GPSIFD: Record<string, number>;
  export const InteropIFD: Record<string, number>;
  export function load(jpegDataUrlOrBinary: string): {
    '0th': Record<number, any>;
    Exif: Record<number, any>;
    GPS: Record<number, any>;
    Interop: Record<number, any>;
    '1st': Record<number, any>;
    thumbnail: string | null;
  };
  export function dump(exifObj: Record<string, any>): string;
  export function insert(exifBinaryStr: string, jpegDataUrlOrBinary: string): string;
  export function remove(jpegDataUrlOrBinary: string): string;
  export const GPSHelper: {
    degToDmsRational(degFloat: number): [[number, number], [number, number], [number, number]];
    dmsRationalToDeg(dmsArray: [[number, number], [number, number], [number, number]], ref: string): number;
  };
}
