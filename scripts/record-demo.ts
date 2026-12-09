import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export type DeviceClass = 'phone' | 'tablet' | 'desktop' | 'wide';

export const DEVICE_CLASSES: readonly DeviceClass[] = ['phone', 'tablet', 'desktop', 'wide'];

export const GIF_WIDTHS: Record<DeviceClass, number> = {
  phone: 360,
  tablet: 540,
  desktop: 960,
  wide: 1280,
};

export interface Limits {
  durationMs: number;
  fileBytes: number;
  totalBytes: number;
}

export const LIMITS: Limits = {
  durationMs: 12_000,
  fileBytes: 3 * 1024 * 1024,
  totalBytes: 10 * 1024 * 1024,
};

export const FRAME_RATE = 10;
export const MAX_COLORS = 128;

export const FFMPEG_MISSING =
  'ffmpeg is not in PATH. Install it with `brew install ffmpeg` (macOS) or `sudo apt-get install ffmpeg` (Debian, Ubuntu), then run `node scripts/record-demo.ts` again.';

export interface GifInfo {
  version: string;
  width: number;
  height: number;
  frames: number;
  durationMs: number;
  loopsForever: boolean;
}

export interface GifFile {
  deviceClass: DeviceClass;
  file: string;
  bytes: number;
  info: GifInfo;
}

export interface ExecuteOptions {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  quiet?: boolean;
}

export type Execute = (command: string, args: string[], options: ExecuteOptions) => Promise<string>;

export interface RecordResult {
  output: string;
  errors: string[];
}

export function gifName(deviceClass: DeviceClass): string {
  return `demo-${deviceClass}.gif`;
}

export function ffmpegArguments(deviceClass: DeviceClass, input: string, output: string): string[] {
  const filter = [
    `fps=${FRAME_RATE}`,
    `scale=${GIF_WIDTHS[deviceClass]}:-1:flags=lanczos`,
    'split[frames][source]',
    `[frames]palettegen=max_colors=${MAX_COLORS}:stats_mode=diff[palette]`,
    '[source][palette]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
  ];
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    input,
    '-vf',
    `${filter.slice(0, 3).join(',')};${filter[3]};${filter[4]}`,
    '-loop',
    '0',
    output,
  ];
}

function skipSubBlocks(bytes: Uint8Array, start: number): number {
  let offset = start;
  while (offset < bytes.length) {
    const size = bytes[offset] ?? 0;
    offset += 1;
    if (size === 0) {
      return offset;
    }
    offset += size;
  }
  throw new Error('the gif ends inside a data block');
}

function colorTableBytes(packed: number): number {
  return (packed & 0x80) === 0 ? 0 : 3 * 2 ** ((packed & 0x07) + 1);
}

export function readGifInfo(bytes: Uint8Array): GifInfo {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = new TextDecoder('ascii').decode(bytes.subarray(0, 6));
  if (version !== 'GIF89a' && version !== 'GIF87a') {
    throw new Error('the file is no gif');
  }
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  let offset = 13 + colorTableBytes(bytes[10] ?? 0);
  let frames = 0;
  let durationMs = 0;
  let loopsForever = false;
  let delayMs = 0;
  while (offset < bytes.length) {
    const marker = bytes[offset];
    if (marker === 0x3b) {
      return { version, width, height, frames, durationMs, loopsForever };
    }
    if (marker === 0x21) {
      const label = bytes[offset + 1];
      if (label === 0xf9) {
        delayMs = view.getUint16(offset + 4, true) * 10;
      }
      if (label === 0xff) {
        const identifier = new TextDecoder('ascii').decode(bytes.subarray(offset + 3, offset + 14));
        if (identifier === 'NETSCAPE2.0' && bytes[offset + 15] === 1) {
          loopsForever = view.getUint16(offset + 16, true) === 0;
        }
      }
      offset = skipSubBlocks(bytes, offset + 2);
    } else if (marker === 0x2c) {
      frames += 1;
      durationMs += delayMs;
      delayMs = 0;
      offset = skipSubBlocks(bytes, offset + 10 + colorTableBytes(bytes[offset + 9] ?? 0) + 1);
    } else {
      throw new Error(`unknown block 0x${(marker ?? 0).toString(16)} at byte ${offset}`);
    }
  }
  throw new Error('the gif has no trailer');
}

export function checkLimits(files: GifFile[], limits: Limits = LIMITS): string[] {
  const errors: string[] = [];
  for (const { deviceClass, file, bytes, info } of files) {
    if (info.version !== 'GIF89a') {
      errors.push(`${file}: version ${info.version}, expected GIF89a`);
    }
    if (info.width !== GIF_WIDTHS[deviceClass]) {
      errors.push(`${file}: width ${info.width} px, expected ${GIF_WIDTHS[deviceClass]} px`);
    }
    if (!info.loopsForever) {
      errors.push(`${file}: no endless loop (NETSCAPE2.0 with count 0)`);
    }
    if (info.durationMs > limits.durationMs) {
      errors.push(`${file}: duration ${info.durationMs} ms, limit ${limits.durationMs} ms`);
    }
    if (bytes > limits.fileBytes) {
      errors.push(`${file}: size ${bytes} bytes, limit ${limits.fileBytes} bytes`);
    }
  }
  const total = files.reduce((sum, file) => sum + file.bytes, 0);
  if (total > limits.totalBytes) {
    errors.push(`all gifs: size ${total} bytes, limit ${limits.totalBytes} bytes`);
  }
  return errors;
}

export function formatTable(files: GifFile[]): string {
  const rows = files.map(
    ({ file, bytes, info }) =>
      `| ${file} | ${info.width} x ${info.height} | ${(info.durationMs / 1000).toFixed(1)} s | ${(bytes / 1024 / 1024).toFixed(2)} MiB (${bytes} B) |`,
  );
  return `${['| GIF | Size | Duration | File size |', '|---|---|---:|---:|', ...rows].join('\n')}\n`;
}

export function checkAssets(assets: string, limits: Limits = LIMITS): RecordResult {
  const expected = DEVICE_CLASSES.map(gifName);
  const errors: string[] = [];
  const present = existsSync(assets) ? readdirSync(assets).sort() : [];
  for (const name of present) {
    if (!expected.includes(name)) {
      errors.push(`${join(assets, name)}: unexpected file, docs/assets holds only the four gifs`);
    }
  }
  const files: GifFile[] = [];
  for (const deviceClass of DEVICE_CLASSES) {
    const file = join(assets, gifName(deviceClass));
    if (!existsSync(file)) {
      errors.push(`${file}: missing. Run \`node scripts/record-demo.ts\`.`);
      continue;
    }
    try {
      files.push({
        deviceClass,
        file,
        bytes: statSync(file).size,
        info: readGifInfo(readFileSync(file)),
      });
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return {
    output: files.length === 0 ? '' : formatTable(files),
    errors: [...errors, ...checkLimits(files, limits)],
  };
}

export interface RecordOptions {
  root: string;
  execute: Execute;
  videoDir: string;
}

export async function recordDemo({
  root,
  execute,
  videoDir,
}: RecordOptions): Promise<RecordResult> {
  try {
    await execute('ffmpeg', ['-version'], { cwd: root, quiet: true });
  } catch {
    return { output: '', errors: [FFMPEG_MISSING] };
  }
  await execute('pnpm', ['build'], { cwd: root });
  const port = (await execute('node', ['scripts/free-port.ts'], { cwd: root, quiet: true })).trim();
  await execute(
    'pnpm',
    [
      '--filter',
      '@studio-cockpit/web',
      'exec',
      'playwright',
      'test',
      '--config',
      'demo/playwright.config.ts',
    ],
    { cwd: root, env: { ...process.env, E2E_PORT: port, DEMO_VIDEO_DIR: videoDir } },
  );
  const assets = join(root, 'docs/assets');
  mkdirSync(assets, { recursive: true });
  for (const deviceClass of DEVICE_CLASSES) {
    await execute(
      'ffmpeg',
      ffmpegArguments(
        deviceClass,
        join(videoDir, `${deviceClass}.webm`),
        join(assets, gifName(deviceClass)),
      ),
      { cwd: root },
    );
  }
  return checkAssets(assets);
}

export const execute: Execute = (command, args, { cwd, env, quiet = false }) =>
  new Promise((done, fail) => {
    const child = execFile(
      command,
      args,
      { cwd, env, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout) => {
        if (error === null) {
          done(stdout);
        } else {
          fail(error);
        }
      },
    );
    if (!quiet) {
      child.stdout?.pipe(process.stdout);
      child.stderr?.pipe(process.stderr);
    }
  });

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '..');
  const result = process.argv.includes('--check')
    ? checkAssets(join(root, 'docs/assets'))
    : await recordDemo({
        root,
        execute,
        videoDir: mkdtempSync(join(tmpdir(), 'record-demo-')),
      }).catch((error: unknown) => ({
        output: '',
        errors: [error instanceof Error ? error.message : String(error)],
      }));
  process.stdout.write(result.output);
  for (const error of result.errors) {
    process.stderr.write(`record-demo: ${error}\n`);
  }
  if (result.errors.length > 0) {
    process.exitCode = 1;
  }
}
