import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  checkAssets,
  checkLimits,
  type DeviceClass,
  type ExecuteOptions,
  FFMPEG_MISSING,
  ffmpegArguments,
  type GifFile,
  type GifInfo,
  LIMITS,
  readGifInfo,
  recordDemo,
} from './record-demo.ts';

interface GifShape {
  version?: string;
  width: number;
  height: number;
  frames: number;
  delayCs: number;
  loopCount?: number | null;
  localColorTable?: boolean;
}

function uint16(value: number): number[] {
  return [value & 0xff, value >> 8];
}

function buildGif({
  version = 'GIF89a',
  width,
  height,
  frames,
  delayCs,
  loopCount = 0,
  localColorTable = false,
}: GifShape): Uint8Array {
  const bytes: number[] = [...Buffer.from(version, 'ascii')];
  bytes.push(...uint16(width), ...uint16(height), 0x80, 0, 0);
  bytes.push(0, 0, 0, 255, 255, 255);
  if (loopCount !== null) {
    bytes.push(0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0', 'ascii'));
    bytes.push(0x03, 0x01, ...uint16(loopCount), 0x00);
  }
  bytes.push(0x21, 0xfe, 0x02, 0x68, 0x69, 0x00);
  for (let frame = 0; frame < frames; frame += 1) {
    bytes.push(0x21, 0xf9, 0x04, 0x00, ...uint16(delayCs), 0x00, 0x00);
    bytes.push(0x2c, ...uint16(0), ...uint16(0), ...uint16(width), ...uint16(height));
    if (localColorTable) {
      bytes.push(0x81, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3);
    } else {
      bytes.push(0x00);
    }
    bytes.push(0x02, 0x03, 0x4c, 0x01, 0x05, 0x01, 0x00, 0x00);
  }
  bytes.push(0x3b);
  return Uint8Array.from(bytes);
}

const GOOD_INFO: Record<DeviceClass, GifInfo> = {
  phone: info(360),
  tablet: info(540),
  desktop: info(960),
  wide: info(1280),
};

function info(width: number): GifInfo {
  return {
    version: 'GIF89a',
    width,
    height: 600,
    frames: 100,
    durationMs: 10_000,
    loopsForever: true,
  };
}

function gifFiles(overrides: Partial<Record<DeviceClass, Partial<GifFile>>> = {}): GifFile[] {
  return (Object.keys(GOOD_INFO) as DeviceClass[]).map((deviceClass) => ({
    deviceClass,
    file: `demo-${deviceClass}.gif`,
    bytes: 2 * 1024 * 1024,
    info: GOOD_INFO[deviceClass],
    ...overrides[deviceClass],
  }));
}

describe('ffmpegArguments', () => {
  it.each([
    { deviceClass: 'phone', width: 360 },
    { deviceClass: 'tablet', width: 540 },
    { deviceClass: 'desktop', width: 960 },
    { deviceClass: 'wide', width: 1280 },
  ] as const)('builds the ffmpeg arguments of the class $deviceClass', ({ deviceClass, width }) => {
    expect(ffmpegArguments(deviceClass, '/videos/in.webm', '/assets/out.gif')).toEqual([
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      '/videos/in.webm',
      '-vf',
      `fps=10,scale=${width}:-1:flags=lanczos,split[frames][source];[frames]palettegen=max_colors=128:stats_mode=diff[palette];[source][palette]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
      '-loop',
      '0',
      '/assets/out.gif',
    ]);
  });
});

describe('readGifInfo', () => {
  it('reads width, height, duration and loop of a gif', () => {
    expect(readGifInfo(buildGif({ width: 360, height: 779, frames: 3, delayCs: 10 }))).toEqual({
      version: 'GIF89a',
      width: 360,
      height: 779,
      frames: 3,
      durationMs: 300,
      loopsForever: true,
    });
  });

  it.each([
    { shape: { loopCount: 3 }, loopsForever: false },
    { shape: { loopCount: null }, loopsForever: false },
    { shape: { localColorTable: true }, loopsForever: true },
  ])('reads the loop of $shape', ({ shape, loopsForever }) => {
    const result = readGifInfo(
      buildGif({ width: 540, height: 100, frames: 2, delayCs: 25, ...shape }),
    );

    expect(result.loopsForever).toBe(loopsForever);
    expect(result.durationMs).toBe(500);
    expect(result.frames).toBe(2);
  });

  it('reads the version of a gif87a', () => {
    expect(
      readGifInfo(buildGif({ version: 'GIF87a', width: 1, height: 1, frames: 1, delayCs: 0 }))
        .version,
    ).toBe('GIF87a');
  });

  it.each([
    { name: 'a png', bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
    {
      name: 'a gif without trailer',
      bytes: buildGif({ width: 1, height: 1, frames: 1, delayCs: 1 }).subarray(0, -1),
    },
  ])('rejects $name', ({ bytes }) => {
    expect(() => readGifInfo(bytes)).toThrow();
  });
});

describe('checkLimits', () => {
  it('passes four gifs inside the limits', () => {
    expect(checkLimits(gifFiles())).toEqual([]);
  });

  it('applies 12 s, 3 MiB per gif and 10 MiB in total', () => {
    expect(LIMITS).toEqual({ durationMs: 12_000, fileBytes: 3_145_728, totalBytes: 10_485_760 });
  });

  it('passes a gif at the limits exactly', () => {
    expect(
      checkLimits(
        gifFiles({
          phone: { bytes: 3_145_728, info: { ...GOOD_INFO.phone, durationMs: 12_000 } },
        }),
      ),
    ).toEqual([]);
  });

  it.each([
    {
      name: 'a gif above 3 MiB',
      files: gifFiles({ wide: { bytes: 3_145_729 } }),
      error: 'demo-wide.gif: size 3145729 bytes, limit 3145728 bytes',
    },
    {
      name: 'a gif above 12 s',
      files: gifFiles({ tablet: { info: { ...GOOD_INFO.tablet, durationMs: 12_100 } } }),
      error: 'demo-tablet.gif: duration 12100 ms, limit 12000 ms',
    },
    {
      name: 'a gif with another width',
      files: gifFiles({ desktop: { info: { ...GOOD_INFO.desktop, width: 1000 } } }),
      error: 'demo-desktop.gif: width 1000 px, expected 960 px',
    },
    {
      name: 'a gif without endless loop',
      files: gifFiles({ phone: { info: { ...GOOD_INFO.phone, loopsForever: false } } }),
      error: 'demo-phone.gif: no endless loop (NETSCAPE2.0 with count 0)',
    },
    {
      name: 'a gif87a',
      files: gifFiles({ phone: { info: { ...GOOD_INFO.phone, version: 'GIF87a' } } }),
      error: 'demo-phone.gif: version GIF87a, expected GIF89a',
    },
    {
      name: 'a total above 10 MiB',
      files: gifFiles({
        phone: { bytes: 2_700_000 },
        tablet: { bytes: 2_700_000 },
        desktop: { bytes: 2_700_000 },
        wide: { bytes: 2_700_000 },
      }),
      error: 'all gifs: size 10800000 bytes, limit 10485760 bytes',
    },
  ])('rejects $name', ({ files, error }) => {
    expect(checkLimits(files)).toEqual([error]);
  });
});

describe('checkAssets', () => {
  let assets = '';

  beforeEach(() => {
    assets = mkdtempSync(join(tmpdir(), 'record-demo-'));
  });

  afterEach(() => {
    rmSync(assets, { recursive: true, force: true });
  });

  function writeGifs(widths: Record<DeviceClass, number>): void {
    for (const [deviceClass, width] of Object.entries(widths)) {
      writeFileSync(
        join(assets, `demo-${deviceClass}.gif`),
        buildGif({ width, height: 10, frames: 4, delayCs: 10 }),
      );
    }
  }

  it('prints name, dimensions, duration and size of each gif', () => {
    writeGifs({ phone: 360, tablet: 540, desktop: 960, wide: 1280 });

    const result = checkAssets(assets);

    expect(result.errors).toEqual([]);
    expect(result.output).toContain(`| ${join(assets, 'demo-phone.gif')} | 360 x 10 | 0.4 s |`);
    expect(result.output).toContain(`| ${join(assets, 'demo-wide.gif')} | 1280 x 10 | 0.4 s |`);
  });

  it('names the file, the value and the limit of a violation', () => {
    writeGifs({ phone: 360, tablet: 540, desktop: 960, wide: 1280 });

    const result = checkAssets(assets, { durationMs: 300, fileBytes: 1024, totalBytes: 1024 });

    expect(result.errors).toContain(
      `${join(assets, 'demo-phone.gif')}: duration 400 ms, limit 300 ms`,
    );
  });

  it('reports a missing gif and an unexpected file', () => {
    writeGifs({ phone: 360, tablet: 540, desktop: 960, wide: 1280 });
    rmSync(join(assets, 'demo-tablet.gif'));
    writeFileSync(join(assets, 'demo.mp4'), '');

    const result = checkAssets(assets);

    expect(result.errors).toEqual([
      `${join(assets, 'demo.mp4')}: unexpected file, docs/assets holds only the four gifs`,
      `${join(assets, 'demo-tablet.gif')}: missing. Run \`node scripts/record-demo.ts\`.`,
    ]);
  });
});

describe('recordDemo', () => {
  it('stops with the install command without ffmpeg', async () => {
    const calls: string[] = [];
    const execute = (command: string, args: string[], options: ExecuteOptions) => {
      calls.push([command, ...args, options.cwd].join(' '));
      if (command === 'ffmpeg') {
        return Promise.reject(Object.assign(new Error('spawn ffmpeg ENOENT'), { code: 'ENOENT' }));
      }
      return Promise.resolve('');
    };

    const result = await recordDemo({ root: '/repo', execute, videoDir: '/videos' });

    expect(result.errors).toEqual([FFMPEG_MISSING]);
    expect(FFMPEG_MISSING).toContain('brew install ffmpeg');
    expect(FFMPEG_MISSING).toContain('sudo apt-get install ffmpeg');
    expect(calls).toEqual(['ffmpeg -version /repo']);
  });

  it('builds, records on a free port and converts each video', async () => {
    const calls: { command: string; args: string[]; env: NodeJS.ProcessEnv | undefined }[] = [];
    const execute = (command: string, args: string[], options: ExecuteOptions) => {
      calls.push({ command, args, env: options.env });
      return Promise.resolve(command === 'node' ? '41234\n' : '');
    };
    const root = mkdtempSync(join(tmpdir(), 'record-demo-root-'));

    try {
      const result = await recordDemo({ root, execute, videoDir: '/videos' });

      expect(calls.map(({ command, args }) => [command, ...args.slice(0, 2)].join(' '))).toEqual([
        'ffmpeg -version',
        'pnpm build',
        'node scripts/free-port.ts',
        'pnpm --filter @studio-cockpit/web',
        'ffmpeg -hide_banner -loglevel',
        'ffmpeg -hide_banner -loglevel',
        'ffmpeg -hide_banner -loglevel',
        'ffmpeg -hide_banner -loglevel',
      ]);
      expect(calls[3]?.args).toEqual([
        '--filter',
        '@studio-cockpit/web',
        'exec',
        'playwright',
        'test',
        '--config',
        'demo/playwright.config.ts',
      ]);
      expect(calls[3]?.env?.E2E_PORT).toBe('41234');
      expect(calls[3]?.env?.DEMO_VIDEO_DIR).toBe('/videos');
      expect(calls[4]?.args).toContain('/videos/phone.webm');
      expect(calls[4]?.args.at(-1)).toBe(join(root, 'docs/assets/demo-phone.gif'));
      expect(calls[7]?.args.at(-1)).toBe(join(root, 'docs/assets/demo-wide.gif'));
      expect(result.errors).toContain(
        `${join(root, 'docs/assets/demo-phone.gif')}: missing. Run \`node scripts/record-demo.ts\`.`,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
