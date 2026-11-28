import { ImageMetadata } from '../../types/image';
import {
  editPhotoMetadata,
  removeGpsMetadataOnly,
  stripAllImageMetadata,
  diffPhotoMetadata,
  parseImageMetadata,
  getPhotoMetadataCapabilities,
} from './photoMetadataEngine';

export async function parsePhotoMetadataFullOrFallback(file: Blob): Promise<ImageMetadata> {
  return parseImageMetadata(file);
}

export {
  editPhotoMetadata,
  removeGpsMetadataOnly,
  stripAllImageMetadata,
  diffPhotoMetadata,
  getPhotoMetadataCapabilities,
};
