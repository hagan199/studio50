import fs from "fs";
import path from "path";

// ── Image type ───────────────────────────────────────────────

async function readHead(file) {
  const handle = await fs.promises.open(file, "r");
  const head = Buffer.alloc(16);
  try {
    await handle.read(head, 0, 16, 0);
  } finally {
    await handle.close();
  }
  return head;
}

/** Work out the image type from the file's first bytes, not its name. */
export async function sniffImage(file) {
  const head = await readHead(file);
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { ext: ".jpg", mime: "image/jpeg" };
  if (head.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return { ext: ".png", mime: "image/png" };
  if (head.toString("latin1", 0, 4) === "RIFF" && head.toString("latin1", 8, 12) === "WEBP") return { ext: ".webp", mime: "image/webp" };
  if (["ftypavif", "ftypavis"].includes(head.toString("latin1", 4, 12))) return { ext: ".avif", mime: "image/avif" };
  return null;
}

// Photos (AVIF, HEIC) share the MP4 container, so their brands are refused.
const IMAGE_BRANDS = new Set(["avif", "avis", "heic", "heix", "heif", "hevc", "mif1", "msf1"]);

/** The same for videos: MP4/M4V, MOV and WEBM. */
export async function sniffVideo(file) {
  const head = await readHead(file);
  if (head.readUInt32BE(0) === 0x1a45dfa3) return { ext: ".webm", mime: "video/webm" };
  if (head.toString("latin1", 4, 8) !== "ftyp") return null;
  const brand = head.toString("latin1", 8, 12);
  if (IMAGE_BRANDS.has(brand)) return null;
  return brand === "qt  " ? { ext: ".mov", mime: "video/quicktime" } : { ext: ".mp4", mime: "video/mp4" };
}

// ── CRC-32 (needed by the ZIP format; worked out once, at upload) ──

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export async function crc32File(file) {
  let crc = 0xffffffff;
  for await (const chunk of fs.createReadStream(file)) {
    for (let i = 0; i < chunk.length; i += 1) crc = CRC_TABLE[(crc ^ chunk[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ── "Download all" archives ──────────────────────────────────

// Photos are already compressed, so they are stored as-is. Big galleries are
// split into parts: phones cope better, and it stays below the 4GB ZIP limit.
const MAX_PART_BYTES = 1500 * 1000 * 1000;

export function zipParts(photos) {
  const parts = [];
  let bytes = 0;
  for (const photo of photos) {
    if (!parts.length || bytes + photo.size > MAX_PART_BYTES) {
      parts.push([]);
      bytes = 0;
    }
    parts.at(-1).push(photo);
    bytes += photo.size;
  }
  return parts;
}

const DOS_DATE = ((2020 - 1980) << 9) | (1 << 5) | 1;

function zipHeader(entry, offset) {
  const central = offset !== undefined;
  const header = Buffer.alloc(central ? 46 : 30);
  let at = 0;
  const u16 = (v) => { at = header.writeUInt16LE(v, at); };
  const u32 = (v) => { at = header.writeUInt32LE(v, at); };
  u32(central ? 0x02014b50 : 0x04034b50);
  if (central) u16(20); // made by
  u16(20); // version needed
  u16(0x0800); // UTF-8 names
  u16(0); // stored, no compression
  u16(0);
  u16(DOS_DATE);
  u32(entry.crc);
  u32(entry.size);
  u32(entry.size);
  u16(entry.name.length);
  u16(0);
  if (central) {
    u16(0);
    u16(0);
    u16(0);
    u32(0);
    u32(offset);
  }
  return Buffer.concat([header, entry.name]);
}

/** Build a ZIP of `files` ({ path, name, size, crc }) as { length, chunks() }. */
export function buildZip(files) {
  const entries = files.map((f) => ({ ...f, name: Buffer.from(f.name, "utf-8") }));
  const length = entries.reduce((sum, e) => sum + 30 + 46 + e.name.length * 2 + e.size, 22);

  async function* chunks() {
    const central = [];
    let offset = 0;
    for (const entry of entries) {
      central.push(zipHeader(entry, offset));
      const local = zipHeader(entry);
      yield local;
      yield* fs.createReadStream(entry.path);
      offset += local.length + entry.size;
    }
    const directory = Buffer.concat(central);
    yield directory;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(directory.length, 12);
    end.writeUInt32LE(offset, 16);
    yield end;
  }

  return { length, chunks };
}

/** Original file name made safe to hand back as a download name. */
export function downloadName(originalname, ext, fallback = "photo") {
  const stem = path.parse(String(originalname || "")).name
    .replace(/[^\p{L}\p{N} ._()-]+/gu, "-")
    .replace(/^[ .-]+|[ .-]+$/g, "")
    .slice(0, 80);
  return `${stem || fallback}${ext}`;
}
