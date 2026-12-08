import { PHOTO_FILE_NAME_MAX } from '@studio-cockpit/schema';

export interface Size {
  width: number;
  height: number;
}

export type SizeUnit = 'KB' | 'MB';

export interface SizeParts {
  value: number;
  unit: SizeUnit;
}

const JPEG_EXTENSION = '.jpg';
const KILOBYTE = 1024;
const MEGABYTE = KILOBYTE * KILOBYTE;

export function fitWithin(width: number, height: number, maxEdge: number): Size {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return { width, height };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function jpegFileName(name: string): string {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  return `${base.slice(0, PHOTO_FILE_NAME_MAX - JPEG_EXTENSION.length)}${JPEG_EXTENSION}`;
}

export function sizeParts(bytes: number): SizeParts {
  const kilobytes = Math.round(bytes / KILOBYTE);
  if (kilobytes < KILOBYTE) {
    return { value: Math.max(1, kilobytes), unit: 'KB' };
  }
  return { value: Math.round((bytes / MEGABYTE) * 10) / 10, unit: 'MB' };
}
