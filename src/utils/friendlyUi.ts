import { PlatformCategoryId, PlatformTool } from '../data/platformTools';

/**
 * Returns a plain-English, zero-jargon primary action label for any tool.
 */
export function getToolPrimaryCta(tool: PlatformTool): string {
  const id = tool.id;
  if (id === 'pdf-editor') return 'Save Edited PDF';
  if (id === 'pdf-organizer') return 'Save Organized PDF';
  if (id === 'video-editor') return 'Apply & Export Video';
  if (id === 'audio-editor') return 'Apply & Export Audio';
  if (id === 'image-resizer') return 'Resize & Save';
  if (id === 'merge-pdf') return 'Merge PDF';
  if (id === 'split-pdf') return 'Split PDF';
  if (id === 'compress-pdf' || id === 'compress-pptx' || id === 'video-compressor' || id === 'audio-compressor') return 'Compress File';
  if (id === 'rotate-pdf' || id === 'video-rotator') return 'Rotate Now';
  if (id === 'remove-image-gps') return 'Remove Location';
  if (id === 'remove-image-metadata' || id === 'video-metadata-remover' || id === 'audio-metadata-remover') return 'Remove Information';
  if (id.includes('metadata-editor') || id === 'edit-image-gps' || id === 'restore-photo-metadata') return 'Save Information';
  if (id === 'image-resolution-changer' || id === 'video-resizer') return 'Resize Now';
  if (id === 'image-aspect-ratio' || id === 'video-cropper' || id === 'crop-pdf') return 'Crop & Save';
  if (id === 'protect-pdf' || id === 'add-pdf-permissions') return 'Lock PDF';
  if (id === 'unlock-pdf') return 'Unlock PDF';
  if (id === 'redact-pdf') return 'Apply Redaction';
  if (id === 'sign-pdf') return 'Sign PDF';
  if (id === 'zip-creator') return 'Create ZIP';
  if (id === 'zip-extractor') return 'Process Archive';
  if (id.includes('extractor') || id.startsWith('extract-')) return 'Extract Files';
  if (id.includes('-to-') || id.includes('converter')) return 'Convert Now';
  if (id.includes('inspector') || id.includes('viewer') || id.includes('scanner') || id.includes('finder') || id.includes('counter')) return 'Inspect File';
  if (id.includes('compare-')) return 'Compare Files';
  if (id.includes('formatter')) return 'Format & Check';
  return 'Start Now';
}

/**
 * Maps tool category/intent to a normalized icon key so icons remain cohesive across the platform.
 */
export type SemanticIconKind =
  | 'pdf'
  | 'document'
  | 'image'
  | 'video'
  | 'audio'
  | 'metadata'
  | 'convert'
  | 'compress'
  | 'security'
  | 'spreadsheet'
  | 'presentation'
  | 'utility';

export function getSemanticIconKind(toolOrCat: { id: string; category?: PlatformCategoryId; subcategory?: string }): SemanticIconKind {
  const id = toolOrCat.id;
  if (id.includes('compress') || id.includes('optimize')) return 'compress';
  if (id.includes('protect') || id.includes('unlock') || id.includes('redact') || id.includes('sign') || id.includes('privacy') || id.includes('security') || id.includes('permission')) return 'security';
  if (id.includes('-to-')) return 'convert';
  const cat = toolOrCat.category || (id as PlatformCategoryId);
  switch (cat) {
    case 'pdf-tools': return 'pdf';
    case 'document-tools': return 'document';
    case 'image-tools': return 'image';
    case 'photo-metadata-tools':
    case 'video-metadata-tools': return 'metadata';
    case 'video-tools': return 'video';
    case 'audio-tools': return 'audio';
    case 'spreadsheet-tools': return 'spreadsheet';
    case 'presentation-tools': return 'presentation';
    case 'file-utilities':
    default: return 'utility';
  }
}

/**
 * Converts internal technical exceptions into clear, helpful messages for everyday users.
 */
export function toFriendlyErrorMessage(rawError: unknown): { title: string; detail: string } {
  const msg = rawError instanceof Error ? rawError.message : String(rawError || '');
  const lower = msg.toLowerCase();

  if (lower.includes('incorrect pdf password') || lower.includes('passwordexception')) {
    return {
      title: 'Incorrect password',
      detail: 'That password did not unlock this PDF. Check your spelling and try again.',
    };
  }
  if (lower.includes('enter a document password') || lower.includes('enter the current document password')) {
    return {
      title: 'Password required',
      detail: 'Please type a password in the box above before clicking the button.',
    };
  }
  if (lower.includes('overlay image') || lower.includes('select a png or jpeg')) {
    return {
      title: 'Missing picture',
      detail: 'Please choose an image file (PNG or JPG) to add to your PDF first.',
    };
  }
  if (lower.includes('select 2 or more') || lower.includes('upload 2')) {
    return {
      title: 'More files needed',
      detail: 'Please select at least 2 files to compare or combine.',
    };
  }
  if (lower.includes('unsupported') || lower.includes('not supported') || lower.includes('could not decode') || lower.includes('libreoffice')) {
    return {
      title: 'Unsupported file format',
      detail: 'This file type is not supported here. Please choose one of the accepted file formats.',
    };
  }
  if (lower.includes('zip bomb') || lower.includes('too large') || lower.includes('memory')) {
    return {
      title: 'The file is too large',
      detail: 'This file is larger than your browser can safely process at once. Try a smaller file.',
    };
  }
  if (lower.includes('invalid') || lower.includes('corrupt') || lower.includes('damaged') || lower.includes('missing content.xml')) {
    return {
      title: 'The document appears damaged',
      detail: 'This file could not be opened. Try re-saving it or choosing another copy.',
    };
  }
  if (lower.includes('no raster image') || lower.includes('no embedded images')) {
    return {
      title: 'No images found',
      detail: 'This file does not contain any extractable pictures inside.',
    };
  }
  if (lower.includes('no compatible audio') || lower.includes('does not contain any stream')) {
    return {
      title: 'Missing audio or subtitle track',
      detail: 'This video does not contain an audio or subtitle track to extract.',
    };
  }
  if (lower.includes('invalid json') || lower.includes('invalid xml') || lower.includes('empty csv')) {
    return {
      title: 'Formatting error in text',
      detail: 'Please check your input text for missing brackets, quotes, or tags and try again.',
    };
  }

  return {
    title: 'This file could not be processed',
    detail: 'Something went wrong while working on this file. Please double-check the file format or try another file.',
  };
}
