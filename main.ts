// "The World in One Day" — 4 December 2026, make.fun news-image-20261204.
// Node 22, standard library only. The entry is a fixed picture: this program
// copies entry.png — a 1024x1024 newspaper front page carrying 41 verified
// stories from Friday 4 December 2026 — into the output directory, checks the
// picture against the competition gate, and verifies the copy byte for byte.
// A one-line summary goes to stdout; any gate problem goes to stderr. The
// output directory is created when it does not exist yet, so no mkdir is
// needed first. Run it with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BYTE_CAP = 1048576; // the gate allows at most 1 MiB
const SIDE_CAP = 1024; // and at most 1024 pixels on either side

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const picture = readFileSync(new URL('./entry.png', import.meta.url));
const size = pictureSize(picture);

const problems: string[] = [];
problems.push(...gateProblems(picture, size));
mkdirSync(outDir, { recursive: true });
const target = join(outDir, 'entry.png');
writeFileSync(target, picture);
if (!readFileSync(target).equals(picture)) {
  problems.push('copy check: the file in the output directory is not byte-identical to entry.png');
}
for (const problem of problems) console.error(problem);
console.log(
  `entry.png: ${picture.length.toLocaleString('en-US')} bytes, ` +
    `${size === null ? 'unknown size' : `${size.width}x${size.height}`}, copied to ${target}`,
);

/**
 * Every gate limit the picture breaks, as one line each: too many bytes,
 * too many pixels, or a first byte that is neither a PNG nor a JPEG. An
 * empty list means the picture is inside every limit. At most the first
 * 4 MiB of the file are read to decide this.
 */
function gateProblems(data: Buffer, size: { width: number; height: number } | null): string[] {
  const found: string[] = [];
  if (data.length > BYTE_CAP) {
    found.push(
      `picture cap: entry.png is ${data.length.toLocaleString('en-US')} bytes (max ${BYTE_CAP.toLocaleString('en-US')})`,
    );
  }
  if (size === null) {
    found.push('picture: entry.png is neither a PNG nor a JPEG whose size can be read from its first bytes');
  } else if (size.width > SIDE_CAP || size.height > SIDE_CAP) {
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (max ${SIDE_CAP}x${SIDE_CAP})`);
  } else if (size.width < 1 || size.height < 1) {
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (min 1x1)`);
  }
  found.push(...pngIntegrityProblems(data));
  return found;
}

/**
 * A whole-PNG check the gate also needs: walk every chunk, check each
 * chunk's CRC32 over its type and data, and require the file to end exactly
 * at its IEND chunk. A truncated or corrupted PNG — one whose pixels the
 * judge would never see whole — is reported instead of silently copied.
 * Anything that is not a PNG is left alone.
 */
function pngIntegrityProblems(data: Buffer): string[] {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (data.length < 8 || !magic.every((value, i) => data[i] === value)) return [];
  const found: string[] = [];
  let at = 8;
  let closed = false;
  while (at + 12 <= data.length) {
    const length = data.readUInt32BE(at);
    const type = data.subarray(at + 4, at + 8).toString('latin1');
    if (at + 12 + length > data.length) {
      found.push(`picture integrity: entry.png ends inside its ${type} chunk (truncated file)`);
      break;
    }
    const stored = data.readUInt32BE(at + 8 + length);
    if (crc32(data.subarray(at + 4, at + 8 + length)) !== stored) {
      found.push(`picture integrity: entry.png has a bad CRC in its ${type} chunk`);
    }
    at += 12 + length;
    if (type === 'IEND') {
      closed = true;
      break;
    }
  }
  if (!closed && found.length === 0) {
    found.push('picture integrity: entry.png has no IEND chunk (truncated file)');
  }
  if (closed && at !== data.length) {
    found.push(`picture integrity: entry.png has ${data.length - at} trailing bytes after its IEND chunk`);
  }
  return found;
}

/** CRC-32 (IEEE 802.3) of a byte range, the checksum PNG chunks carry. */
function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * A PNG's or a JPEG's width and height in pixels from its first bytes, or
 * null when the bytes are neither. A PNG reads its IHDR; a JPEG walks its
 * segments to the first frame header.
 */
function pictureSize(data: Buffer): { width: number; height: number } | null {
  const u16 = (at: number): number => (data[at]! << 8) | data[at + 1]!;
  const u32 = (at: number): number =>
    ((data[at]! << 24) | (data[at + 1]! << 16) | (data[at + 2]! << 8) | data[at + 3]!) >>> 0;
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (
    data.length >= 24 &&
    magic.every((value, i) => data[i] === value) &&
    data.subarray(12, 16).toString('latin1') === 'IHDR'
  ) {
    return { width: u32(16), height: u32(20) };
  }
  if (data.length < 3 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= data.length && data[at] === 0xff) {
    const marker = data[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: u16(at + 7), height: u16(at + 5) };
    } else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
