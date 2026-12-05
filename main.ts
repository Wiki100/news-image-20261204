// "The World in One Day" — 4 December 2026, make.fun news-image-20261204.
// A Node 22 main.ts, standard library only. It copies entry.png (a 1024x1024
// newspaper front page summing up 4 December 2026 world news) to the output
// directory and prints the gate limits it can check locally: file size and
// pixel dimensions. Run it with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync } from 'node:fs';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const src = new URL('./entry.png', import.meta.url);
let crcTable: Uint32Array | undefined; // CRC-32 table, built lazily by crc32()

copyFileSync(src, join(outDir, 'entry.png'));

for (const line of pictureRefusals(src, { max_bytes: 1048576, max_width: 1024, max_height: 1024 })) console.error(line);
for (const line of pictureIntegrity(src)) console.error(line);

/**
 * A whole-PNG integrity check the starter's header-only check does not do:
 * walks every PNG chunk, verifies each chunk's CRC32 over its type and data,
 * and requires the file to end exactly at its IEND chunk. A truncated or
 * corrupted PNG — one whose pixels the judge would never see whole — is
 * named on stderr instead of silently copied. JPEGs are left alone.
 */
function pictureIntegrity(file: URL): string[] {
  const fd = openSync(file, 'r');
  let buf: Buffer;
  try {
    const size = fstatSync(fd).size;
    buf = Buffer.alloc(size);
    readSync(fd, buf, 0, size, 0);
  } finally {
    closeSync(fd);
  }
  const name = file.pathname.slice(file.pathname.lastIndexOf('/') + 1);
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 8 || !png.every((v, i) => buf[i] === v)) return [];
  const found: string[] = [];
  let at = 8;
  let sawIend = false;
  while (at + 12 <= buf.length) {
    const len = buf.readUInt32BE(at);
    const type = buf.subarray(at + 4, at + 8).toString('latin1');
    if (at + 12 + len > buf.length) {
      found.push(`picture integrity: ${name} ends inside its ${type} chunk (truncated file)`);
      break;
    }
    const crc = buf.readUInt32BE(at + 8 + len);
    if (crc32(buf.subarray(at + 4, at + 8 + len)) !== crc) found.push(`picture integrity: ${name} has a bad CRC in its ${type} chunk`);
    at += 12 + len;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }
  if (!sawIend && found.length === 0) found.push(`picture integrity: ${name} has no IEND chunk (truncated file)`);
  if (sawIend && at !== buf.length) found.push(`picture integrity: ${name} has ${buf.length - at} trailing bytes after its IEND chunk`);
  if (found.length === 0) return [];
  return [`main.ts: copied ${name}, but its PNG is not whole (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`, ...found.map((line) => `  ${line}`)];
}

/** CRC-32 (IEEE 802.3) of a byte range, the checksum PNG chunks carry. */
function crc32(b: Uint8Array): number {
  if (crcTable === undefined) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i += 1) c = crcTable[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Each gate limit the picture at `file` is past, one line each, under a line
 * naming it: its bytes (`picture cap:`), its pixel size from the PNG's IHDR
 * or the JPEG's frame header, or no PNG or JPEG at all (`picture:`); none
 * when it is within them. It reads at most the file's first 4 MiB.
 */
function pictureRefusals(file: URL, limits: { max_bytes: number; max_width: number; max_height: number }): string[] {
  const n = (v: number): string => v.toLocaleString('en-US');
  const fd = openSync(file, 'r');
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const name = file.pathname.slice(file.pathname.lastIndexOf('/') + 1);
  const size = pictureSize(head);
  const found: string[] = [];
  if (bytes > limits.max_bytes) found.push(`picture cap: ${name} is ${n(bytes)} bytes (max ${n(limits.max_bytes)})`);
  if (size === null) found.push(`picture: ${name} is neither a PNG nor a JPEG whose size can be read (by its first bytes, whatever its name says)`);
  else if (size.width > limits.max_width || size.height > limits.max_height) found.push(`picture cap: ${name} is ${size.width}x${size.height} pixels (max ${limits.max_width}x${limits.max_height})`);
  else if (size.width < 1 || size.height < 1) found.push(`picture cap: ${name} is ${size.width}x${size.height} pixels (min 1x1)`);
  if (found.length === 0) return [];
  const facts = size === null ? `${n(bytes)} bytes` : `${n(bytes)} bytes, ${size.width}x${size.height} pixels`;
  return [`main.ts: copied ${name} (${facts}), but the gate refuses it (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`, ...found.map((line) => `  ${line}`)];
}

/** A PNG's or a JPEG's width and height in pixels from its first bytes, or null when they are neither. */
function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && png.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') return { width: u32(16), height: u32(20) };
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  // A JPEG: its segments walked to the first frame header (SOF0 to SOF15 but DHT, JPG and DAC).
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { width: u16(at + 7), height: u16(at + 5) };
    else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
