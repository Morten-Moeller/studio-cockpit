import { fitWithin, jpegFileName } from './photoSize.ts';

export const OUTPUT_MAX_EDGE = 2048;
export const JPEG_QUALITY = 0.85;
export const ORIGINAL_MAX_BYTES = 50 * 1024 * 1024;

export interface DownscaledPhoto {
  blob: Blob;
  width: number;
  height: number;
  fileName: string;
}

export class ImageNotReadable extends Error {
  constructor() {
    super('The image cannot be decoded.');
    this.name = 'ImageNotReadable';
  }
}

async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageNotReadable();
  }
}

function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob === null) {
          reject(new ImageNotReadable());
        } else {
          resolve(blob);
        }
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

export async function downscale(file: File): Promise<DownscaledPhoto> {
  const bitmap = await decode(file);
  try {
    const size = fitWithin(bitmap.width, bitmap.height, OUTPUT_MAX_EDGE);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (context === null) {
      throw new ImageNotReadable();
    }
    context.fillStyle = 'white';
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await encode(canvas);
    return { blob, ...size, fileName: jpegFileName(file.name) };
  } finally {
    bitmap.close();
  }
}
