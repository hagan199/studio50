import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { dataDir } from "../data/dataDir.js";
import { uploadsDir } from "./uploads.js";
import { coupleSlug, freeSlug } from "./weddingSlug.js";

// Private wedding storage. Each gallery is one folder holding gallery.json and
// its photos. It lives next to the CMS data (so it is on the persistent volume
// in production) and must never sit inside the publicly served uploads folder.
const root = path.resolve(process.env.PRIVATE_DIR || path.join(dataDir, "private"), "weddings");
export const tmpDir = path.join(root, ".tmp");

const isInside = (child, parent) => {
  const rel = path.relative(path.resolve(parent), child);
  return !rel.startsWith("..") && !path.isAbsolute(rel);
};

// Fields added after the first galleries were saved. Older weddings keep
// everything behind the password until the studio chooses otherwise.
const ADDED_FIELDS = {
  visibility: "private",
  venue: "",
  address: "",
  mapUrl: "",
  dressCode: "",
  directions: "",
  headings: {},
  events: [],
  videos: [],
  contacts: [],
  rsvpNote: "",
  colors: {},
  showCountdown: true,
  showDetails: false, // "Good to Know" under the schedule
  startTime: "",
  endTime: "",
  bold: {},
  covers: [],
  shareTitle: "",
  shareText: "",
  shareCut: "",
  sharePicture: null, // chosen for link previews; without it, the first cover picture
  scheduleImages: [], // up to three, under the schedule
  showWeather: true,
  weatherPlace: "", // empty: the town named in the addresses
};

/** Where a new cover picture starts: a little above the middle, for the faces. */
export const COVER_START = { x: 50, y: 28, zoom: 1 };

const galleries = new Map(); // id -> record (write-through cache of gallery.json)
const queues = new Map(); // id -> tail of that gallery's write queue

export const newId = () => crypto.randomBytes(8).toString("hex");
const isId = (value) => /^[0-9a-f]{16}$/.test(value);

export const galleryDir = (id) => {
  if (!isId(id)) throw new Error("Invalid gallery id");
  return path.join(root, id);
};

let problem = "";
/** Why galleries are unavailable ("" when all is well). */
export const storeProblem = () => problem;

export async function initWeddingStore() {
  if (isInside(root, uploadsDir)) {
    // Only galleries are switched off; the rest of the site keeps working.
    problem =
      "Wedding galleries are off: the private photo folder is inside the public uploads folder. " +
      "Set PRIVATE_DIR to a folder outside UPLOADS_DIR.";
    console.error(`[weddings] ${problem} (currently ${root})`);
    return;
  }
  // Anything left in .tmp is from an upload that was cut short.
  await fs.rm(tmpDir, { recursive: true, force: true });
  await fs.mkdir(tmpDir, { recursive: true });

  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !isId(entry.name)) continue;
    try {
      const record = JSON.parse(await fs.readFile(path.join(root, entry.name, "gallery.json"), "utf-8"));
      // Covers were a single file before they became a slideshow.
      record.covers ??= record.cover ? [{ id: record.cover.replace(/\.\w+$/, ""), ...COVER_START, phone: null }] : [];
      galleries.set(entry.name, { ...structuredClone(ADDED_FIELDS), ...record });
    } catch (err) {
      console.warn(`[weddings] Could not read gallery ${entry.name}:`, err.message);
    }
  }
  await shortenLinks();
}

/**
 * Links used to end in random characters. Give those weddings a link of just
 * their names, once; the link already sent to guests keeps working.
 */
async function shortenLinks() {
  const older = allGalleries().filter((g) => !g.oldSlugs).sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
  for (const g of older) {
    const next = { ...g, oldSlugs: [] };
    moveLink(next);
    galleries.set(g.id, next);
    await write(next).catch((err) => console.warn(`[weddings] Could not save the new link of ${g.id}:`, err.message));
  }
}

export const allGalleries = () => [...galleries.values()];
export const getGallery = (id) => galleries.get(id) || null;
/** By its link, or by one it had before. */
export const findBySlug = (slug) =>
  allGalleries().find((g) => g.slug === slug) || allGalleries().find((g) => g.oldSlugs?.includes(slug)) || null;

/** A link for this couple that no other wedding uses or used. */
export const newSlug = (couple) =>
  freeSlug(couple, (slug) => allGalleries().some((g) => g.id !== couple.id && (g.slug === slug || g.oldSlugs?.includes(slug))));

/** Point a wedding's link at its current names; the previous link still opens it. */
function moveLink(g) {
  const slug = newSlug(g);
  if (slug === g.slug) return;
  g.oldSlugs = [...new Set([...g.oldSlugs, g.slug])].filter((old) => old !== slug);
  g.slug = slug;
}

async function write(record) {
  const target = path.join(galleryDir(record.id), "gallery.json");
  // Temp file + rename so a crash mid-write can't leave half a JSON file.
  await fs.writeFile(`${target}.tmp`, JSON.stringify(record, null, 2));
  await fs.rename(`${target}.tmp`, target);
  galleries.set(record.id, record);
}

/** Run jobs for one gallery strictly one after another. */
function enqueue(id, job) {
  const run = (queues.get(id) || Promise.resolve()).then(job);
  const tail = run.catch(() => {});
  queues.set(id, tail);
  tail.then(() => { if (queues.get(id) === tail) queues.delete(id); });
  return run;
}

export async function createGallery(record) {
  const full = { ...structuredClone(ADDED_FIELDS), ...record };
  await fs.mkdir(galleryDir(full.id), { recursive: true });
  await write(full);
  return full;
}

/**
 * Apply `mutate(copy)` to a gallery and save it. Returns the saved record, or
 * null when the gallery no longer exists. Throwing inside mutate saves nothing.
 */
export function updateGallery(id, mutate) {
  return enqueue(id, async () => {
    const current = galleries.get(id);
    if (!current) return null;
    const next = structuredClone(current);
    await mutate(next);
    if (coupleSlug(next) !== coupleSlug(current)) moveLink(next);
    next.updatedAt = new Date().toISOString();
    await write(next);
    return next;
  });
}

export function deleteGallery(id) {
  return enqueue(id, async () => {
    if (!galleries.has(id)) return false;
    galleries.delete(id);
    await fs.rm(galleryDir(id), { recursive: true, force: true });
    return true;
  });
}
