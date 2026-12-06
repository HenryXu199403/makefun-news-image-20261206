// entry picture, copied out for the grader. Standard library only: resolve the
// paths, read the file once, check bytes/type/pixels, copy, print one line.

import { copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Size = { width: number; height: number };

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const inputPath = fileURLToPath(new URL('./entry.png', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const outputPath = join(outputDir, 'entry.png');

function pngSize(b: Buffer): Size | null {
  if (b.length < 24) return null;
  if (!PNG_MAGIC.every((v, i) => b[i] === v)) return null;
  if (b.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

function jpegSize(b: Buffer): Size | null {
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      at += 2;
      continue;
    }
    const isFrameHeader = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrameHeader) return { width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
    if (marker === 0xd9 || marker === 0xda) return null;
    at += 2 + b.readUInt16BE(at + 2);
  }
  return null;
}

function inspect(b: Buffer): { size: Size | null; problem: string | null } {
  const cap = `limit ${MAX_BYTES} bytes and ${MAX_SIDE}x${MAX_SIDE} pixels`;
  if (b.length > MAX_BYTES) return { size: null, problem: `${b.length} bytes is over the ${cap}` };
  const size = pngSize(b) ?? jpegSize(b);
  if (size === null) return { size, problem: `first bytes match neither PNG nor JPEG (the file name is ignored), under ${cap}` };
  if (size.width < 1 || size.height < 1) return { size, problem: `picture is empty, ${size.width}x${size.height} pixels, under ${cap}` };
  if (size.width > MAX_SIDE || size.height > MAX_SIDE) return { size, problem: `${size.width}x${size.height} pixels is over the ${cap}` };
  return { size, problem: null };
}

function run(): number {
  if (process.env.MAKEFUN_OUTPUT_DIR !== undefined) console.error(`main.ts: writing to ${outputDir} (MAKEFUN_OUTPUT_DIR), not /output`);
  const bytes = readFileSync(inputPath);
  const { size, problem } = inspect(bytes);
  if (size === null || problem !== null) {
    console.error(`main.ts: entry.png was not copied: ${problem}`);
    return 1;
  }
  copyFileSync(inputPath, outputPath);
  console.log(`main.ts: copied entry.png (${bytes.length} bytes, ${size.width}x${size.height} pixels) to ${outputPath}`);
  return 0;
}

process.exitCode = run();
