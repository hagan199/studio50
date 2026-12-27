import { Router } from "express";
import multer from "multer";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import path from "path";
import fs from "fs/promises";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { authMiddleware, isAdminRequest } from "../middleware/auth.js";
import { getDataPath } from "../data/dataDir.js";
import { createLimiter } from "../utils/rateLimit.js";
import {
  VIEW_REFRESH_MS,
  endSession,
  hasSession,
  mediaUrl,
  startSession,
  verifyMediaUrl,
} from "../utils/weddingAccess.js";
import {
  allGalleries,
  createGallery,
  deleteGallery,
  findBySlug,
  galleryDir,
  getGallery,
  newId,
  storeProblem,
  tmpDir,
  updateGallery,
} from "../utils/weddingStore.js";
import { buildZip, crc32File, downloadName, sniffImage, zipParts } from "../utils/weddingFiles.js";

const pagePath = getDataPath("weddings.json");

const MAX_PHOTO_MB = Number(process.env.MAX_WEDDING_PHOTO_MB) || 60;
const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores anything beyond this
const BCRYPT_ROUNDS = 12;

const MINUTE = 60 * 1000;
// Wrong guesses only: per visitor on one gallery, per visitor on the whole
// site, and per gallery from everywhere (in case someone rotates addresses).
const guessLimits = {
  visitorGallery: createLimiter({ max: 10, windowMs: 15 * MINUTE }),
  visitor: createLimiter({ max: 40, windowMs: 15 * MINUTE }),
  gallery: createLimiter({ max: 300, windowMs: 60 * MINUTE }),
};

const router = Router();

// ── Helpers ──────────────────────────────────────────────────

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Run an async handler; expected failures carry their own status. */
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (!(err instanceof HttpError)) console.error("[weddings]", err);
    if (res.headersSent) return res.destroy();
    if (err.code === "ENOSPC") return res.status(507).json({ error: "The server has run out of storage space." });
    res.status(err.status || 500).json({ error: err instanceof HttpError ? err.message : "Something went wrong" });
  }
};

const str = (v, max = 5000) => (typeof v === "string" ? v.slice(0, max) : "");
const line = (v, max) => str(v, max).trim();
const bool = (v, fallback = true) => (typeof v === "boolean" ? v : fallback);
const list = (v, max) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : []);
const itemId = (v) => (typeof v === "string" && /^[\w-]{1,60}$/.test(v) ? v : newId());
const dimension = (v) => (Number(v) > 0 && Number(v) < 100000 ? Math.round(Number(v)) : 0);
// Links are rendered as href values; refuse script-capable schemes.
const safeUrl = (v) => {
  const url = line(v, 1000);
  return /^[a-z][a-z0-9+.-]*:/i.test(url) && !/^(https?|mailto|tel):/i.test(url) ? "" : url;
};

function weddingDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || "")) return "";
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v) ? v : "";
}

const slugPart = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);

// Readable names plus a random ending, so knowing the couple is not enough to
// find their gallery. No look-alike characters: links also get typed by hand.
const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
function newSlug({ partnerOne, partnerTwo }) {
  const code = Array.from({ length: 10 }, () => SLUG_CHARS[crypto.randomInt(SLUG_CHARS.length)]).join("");
  return [slugPart(partnerOne), slugPart(partnerTwo), code].filter(Boolean).join("-");
}

async function hashPassword(password) {
  if (typeof password !== "string" || password.trim().length < PASSWORD_MIN) {
    throw new HttpError(400, `The password needs at least ${PASSWORD_MIN} characters`);
  }
  if (Buffer.byteLength(password.trim()) > PASSWORD_MAX_BYTES) throw new HttpError(400, "That password is too long");
  return bcrypt.hash(password.trim(), BCRYPT_ROUNDS);
}

const byDateDesc = (a, b) => (b.date || "").localeCompare(a.date || "") || b.createdAt.localeCompare(a.createdAt);

/** Can guests reach this gallery at all right now? */
const isOpenToGuests = (g) => g.published && g.accessEnabled && Boolean(g.passwordHash);

// ── What each audience gets to see ───────────────────────────

/** Before the password: only what the couple's invitation already says. */
const teaser = (g, audience = "public") => ({
  partnerOne: g.partnerOne,
  partnerTwo: g.partnerTwo,
  date: g.date,
  intro: g.intro,
  coverUrl: g.cover ? mediaUrl(g, "cover", "cover", audience) : "",
});

const photoView = (g, p, audience) => ({
  id: p.id,
  caption: p.caption,
  collectionId: p.collectionId,
  width: p.width,
  height: p.height,
  size: p.size,
  thumbUrl: mediaUrl(g, p.id, "thumb", audience),
  previewUrl: mediaUrl(g, p.id, "preview", audience),
});

const openView = (g, audience) => ({
  ...teaser(g, audience),
  location: g.location,
  hashtag: g.hashtag,
  story: g.story,
  details: g.details,
  collections: g.collections,
  photos: g.photos.map((p) => photoView(g, p, audience)),
  downloadParts: zipParts(g.photos).map((photos) => ({
    count: photos.length,
    bytes: photos.reduce((sum, p) => sum + p.size, 0),
  })),
});

const adminSummary = (g) => ({
  id: g.id,
  slug: g.slug,
  partnerOne: g.partnerOne,
  partnerTwo: g.partnerTwo,
  date: g.date,
  published: g.published,
  accessEnabled: g.accessEnabled,
  listed: g.listed,
  hasPassword: Boolean(g.passwordHash),
  photoCount: g.photos.length,
  bytes: g.photos.reduce((sum, p) => sum + p.size, 0),
  coverUrl: g.cover ? mediaUrl(g, "cover", "cover", "admin") : "",
});

const adminView = (g) => ({
  ...adminSummary(g),
  location: g.location,
  hashtag: g.hashtag,
  intro: g.intro,
  story: g.story,
  details: g.details,
  collections: g.collections,
  passwordChangedAt: g.passwordChangedAt,
  photos: g.photos.map((p) => ({ ...photoView(g, p, "admin"), name: p.name })),
});

// ── Public page ──────────────────────────────────────────────

const readPage = async () => JSON.parse(await fs.readFile(pagePath, "utf-8"));

router.get("/", handle(async (req, res) => {
  const page = await readPage();
  const weddings = allGalleries()
    .filter((g) => g.listed && isOpenToGuests(g))
    .sort(byDateDesc)
    .map((g) => ({ slug: g.slug, ...teaser(g) }));
  res.json({ page, weddings });
}));

// ── Guest access ─────────────────────────────────────────────

/** Unknown and unpublished galleries look the same from outside. */
function guestGallery(req) {
  const gallery = findBySlug(req.params.slug);
  if (!gallery?.published) throw new HttpError(404, "Gallery not found");
  if (!isOpenToGuests(gallery)) throw new HttpError(410, "Access to this gallery has been turned off");
  return gallery;
}

const sendOpenGallery = (res, gallery, audience) =>
  res.json({ status: "open", refreshInMs: VIEW_REFRESH_MS, wedding: openView(gallery, audience) });

// ?preview=1 with an admin token opens drafts without the password.
router.get("/g/:slug", handle(async (req, res) => {
  if (req.query.preview === "1" && isAdminRequest(req)) {
    const draft = findBySlug(req.params.slug);
    if (!draft) throw new HttpError(404, "Gallery not found");
    return sendOpenGallery(res, draft, "admin");
  }
  const gallery = guestGallery(req);
  if (hasSession(req, gallery)) return sendOpenGallery(res, gallery, "guest");
  res.json({ status: "locked", wedding: teaser(gallery) });
}));

router.post("/g/:slug/unlock", handle(async (req, res) => {
  const gallery = guestGallery(req);
  const password = req.body?.password;
  if (typeof password !== "string" || !password.trim()) throw new HttpError(400, "Enter the gallery password");

  const attempts = [
    [guessLimits.visitorGallery, `${req.ip}|${gallery.id}`],
    [guessLimits.visitor, req.ip],
    [guessLimits.gallery, gallery.id],
  ];
  for (const [i, [limiter, key]] of attempts.entries()) {
    const wait = limiter.take(key);
    if (wait) {
      attempts.slice(0, i).forEach(([l, k]) => l.refund(k));
      res.set("Retry-After", String(wait));
      const minutes = Math.ceil(wait / 60);
      throw new HttpError(429, `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
    }
  }

  const correct = await bcrypt.compare(password.trim(), gallery.passwordHash);
  // 403, not 401: the site's API client treats 401 as an expired admin login.
  if (!correct) throw new HttpError(403, "That password is not correct. Please check it and try again.");
  attempts.forEach(([limiter, key]) => limiter.refund(key));

  // Access may have changed while the password was being checked.
  const current = guestGallery(req);
  if (current.accessVersion !== gallery.accessVersion) throw new HttpError(403, "Please try again.");
  startSession(req, res, current);
  sendOpenGallery(res, current, "guest");
}));

router.post("/g/:slug/lock", handle(async (req, res) => {
  const gallery = findBySlug(req.params.slug);
  if (gallery) endSession(req, res, gallery);
  res.json({ success: true });
}));

// Hands out a short-lived link for one original ({ photoId }) or one ZIP part ({ part }).
router.post("/g/:slug/download", handle(async (req, res) => {
  const preview = req.query.preview === "1" && isAdminRequest(req);
  const gallery = preview ? findBySlug(req.params.slug) : guestGallery(req);
  if (!gallery) throw new HttpError(404, "Gallery not found");
  if (!preview && !hasSession(req, gallery)) throw new HttpError(403, "Please enter the gallery password again");

  const audience = preview ? "admin" : "guest";
  const { photoId, part } = req.body || {};
  if (gallery.photos.some((p) => p.id === photoId)) {
    return res.json({ url: mediaUrl(gallery, photoId, "original", audience, { download: true }) });
  }
  if (Number.isInteger(part) && zipParts(gallery.photos)[part]) {
    return res.json({ url: mediaUrl(gallery, `part-${part}`, "zip", audience, { download: true }) });
  }
  throw new HttpError(404, "Photo not found");
}));

// ── Media (signed links only) ────────────────────────────────

const coupleSlug = (g) => [slugPart(g.partnerOne), slugPart(g.partnerTwo)].filter(Boolean).join("-") || "wedding";

const photoFile = (p, variant) => (variant === "original" ? `${p.id}-original${p.ext}` : `${p.id}-${variant}.jpg`);

async function sendZip(res, gallery, part) {
  const photos = zipParts(gallery.photos)[part];
  if (!photos) throw new HttpError(404, "Not found");

  const files = [];
  for (const photo of photos) {
    const file = path.join(galleryDir(gallery.id), photoFile(photo, "original"));
    const stat = await fs.stat(file).catch(() => null);
    // The archive length is announced up front, so sizes must match exactly.
    if (stat?.size !== photo.size) continue;
    const position = String(gallery.photos.indexOf(photo) + 1).padStart(4, "0");
    files.push({ path: file, size: photo.size, crc: photo.crc, name: `${position}-${photo.name}` });
  }
  const zip = buildZip(files);
  const suffix = zipParts(gallery.photos).length > 1 ? `-part-${part + 1}` : "";
  res.attachment(`${coupleSlug(gallery)}-photos${suffix}.zip`);
  res.set("Content-Length", String(zip.length));
  // A guest closing the page mid-download is normal, not a server error.
  await pipeline(Readable.from(zip.chunks()), res).catch(() => res.destroy());
}

router.get("/media/:galleryId/:item/:variant", handle(async (req, res) => {
  const { galleryId, item, variant } = req.params;
  const link = verifyMediaUrl(req.params, req.query);
  const gallery = link && getGallery(galleryId);
  if (!gallery) throw new HttpError(403, "This link has expired");

  // Checked on every request, so revoking access also stops links already sent out.
  if (link.audience === "public" && !(isOpenToGuests(gallery) && variant === "cover")) {
    throw new HttpError(403, "This link has expired");
  }
  if (link.audience === "guest" && !(isOpenToGuests(gallery) && link.version === gallery.accessVersion)) {
    throw new HttpError(403, "This link has expired");
  }

  res.set({
    "Cache-Control": `private, max-age=${Math.floor((link.expires - Date.now()) / 1000)}`,
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": "sandbox; default-src 'none'",
  });
  res.removeHeader("Pragma");

  if (variant === "zip") {
    res.set("Cache-Control", "no-store");
    return sendZip(res, gallery, Number(item.replace("part-", "")));
  }

  let file;
  if (variant === "cover") {
    if (!gallery.cover) throw new HttpError(404, "Not found");
    file = gallery.cover;
    res.type("image/jpeg");
  } else {
    const photo = gallery.photos.find((p) => p.id === item);
    if (!photo || !["thumb", "preview", "original"].includes(variant)) throw new HttpError(404, "Not found");
    file = photoFile(photo, variant);
    if (variant === "original") res.attachment(photo.name).set("Cache-Control", "no-store");
    res.type(variant === "original" ? photo.mime : "image/jpeg");
  }
  await new Promise((resolve) => {
    res.sendFile(file, { root: galleryDir(gallery.id), cacheControl: false, etag: false }, (err) => {
      if (err && !res.headersSent) {
        res.removeHeader("Content-Disposition");
        res.set("Cache-Control", "no-store").status(404).json({ error: "Not found" });
      }
      resolve();
    });
  });
}));

// ── Admin ────────────────────────────────────────────────────

const admin = Router();
router.use("/admin", authMiddleware, admin);
admin.use("/galleries", (req, res, next) => {
  if (storeProblem()) return res.status(503).json({ error: storeProblem() });
  next();
});

admin.get("/", handle(async (req, res) => {
  res.json({ page: await readPage(), galleries: allGalleries().sort(byDateDesc).map(adminSummary) });
}));

admin.put("/page", handle(async (req, res) => {
  const { hero, experience, showcase, portfolio } = req.body || {};
  if ([hero, experience, showcase, portfolio].some((block) => !block || typeof block !== "object")) {
    throw new HttpError(400, "Invalid weddings page content");
  }
  const heading = (block) => ({
    label: str(block.label, 200),
    heading: str(block.heading, 200),
    description: str(block.description, 1000),
    visible: bool(block.visible),
  });
  const page = {
    hero: {
      label: str(hero.label, 200),
      headline: str(hero.headline, 300),
      subheadline: str(hero.subheadline, 1000),
      imageUrl: safeUrl(hero.imageUrl),
      ctaText: str(hero.ctaText, 60),
      ctaLink: safeUrl(hero.ctaLink),
      secondaryCtaText: str(hero.secondaryCtaText, 60),
      secondaryCtaLink: safeUrl(hero.secondaryCtaLink),
    },
    experience: {
      ...heading(experience),
      items: list(experience.items, 12).map((i) => ({ id: itemId(i.id), title: str(i.title, 200), text: str(i.text, 1000) })),
    },
    showcase: heading(showcase),
    portfolio: {
      ...heading(portfolio),
      items: list(portfolio.items, 200)
        .map((i) => ({ id: itemId(i.id), url: safeUrl(i.url), caption: str(i.caption, 500) }))
        .filter((i) => i.url),
    },
  };
  await fs.writeFile(`${pagePath}.tmp`, JSON.stringify(page, null, 2));
  await fs.rename(`${pagePath}.tmp`, pagePath);
  res.json({ success: true, page });
}));

function names(body) {
  const partnerOne = line(body?.partnerOne, 80);
  const partnerTwo = line(body?.partnerTwo, 80);
  if (!partnerOne || !partnerTwo) throw new HttpError(400, "Both names are needed");
  return { partnerOne, partnerTwo };
}

admin.post("/galleries", handle(async (req, res) => {
  const couple = names(req.body);
  const now = new Date().toISOString();
  const gallery = await createGallery({
    id: newId(),
    slug: newSlug(couple),
    ...couple,
    date: weddingDate(req.body.date),
    location: "",
    hashtag: "",
    intro: "",
    story: "",
    details: [],
    collections: [],
    photos: [],
    cover: "",
    // New galleries start hidden so they can be filled in and previewed first.
    published: false,
    listed: false,
    accessEnabled: true,
    accessVersion: 1,
    passwordHash: await hashPassword(req.body.password),
    passwordChangedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json(adminView(gallery));
}));

const sendGallery = (res, gallery) => {
  if (!gallery) throw new HttpError(404, "Gallery not found");
  res.json(adminView(gallery));
};

admin.get("/galleries/:id", handle(async (req, res) => sendGallery(res, getGallery(req.params.id))));

admin.patch("/galleries/:id", handle(async (req, res) => {
  const body = req.body || {};
  const fields = {
    ...names(body),
    date: weddingDate(body.date),
    location: line(body.location, 200),
    hashtag: line(body.hashtag, 80),
    intro: str(body.intro, 600),
    story: str(body.story, 8000),
    listed: bool(body.listed, false),
    details: list(body.details, 20).map((d) => ({
      id: itemId(d.id),
      title: line(d.title, 120),
      text: str(d.text, 2000),
      linkLabel: line(d.linkLabel, 60),
      linkUrl: safeUrl(d.linkUrl),
    })),
    collections: list(body.collections, 40)
      .map((c) => ({ id: itemId(c.id), name: line(c.name, 60) }))
      .filter((c) => c.name),
  };
  const albumIds = new Set(fields.collections.map((c) => c.id));

  sendGallery(res, await updateGallery(req.params.id, (g) => {
    Object.assign(g, fields);
    // `photos` carries order, caption and album. Photos it does not mention
    // (e.g. uploaded from another tab meanwhile) are kept, at the end.
    const byId = new Map(g.photos.map((p) => [p.id, p]));
    const arranged = [];
    for (const item of list(body.photos, 20000)) {
      const photo = byId.get(item.id);
      if (!photo) continue;
      byId.delete(item.id);
      arranged.push({ ...photo, caption: str(item.caption, 500), collectionId: str(item.collectionId, 60) });
    }
    g.photos = [...arranged, ...byId.values()].map((p) => ({
      ...p,
      collectionId: albumIds.has(p.collectionId) ? p.collectionId : "",
    }));
  }));
}));

admin.delete("/galleries/:id", handle(async (req, res) => {
  if (!(await deleteGallery(req.params.id))) throw new HttpError(404, "Gallery not found");
  res.json({ success: true });
}));

admin.post("/galleries/:id/password", handle(async (req, res) => {
  const passwordHash = await hashPassword(req.body?.password);
  sendGallery(res, await updateGallery(req.params.id, (g) => {
    g.passwordHash = passwordHash;
    g.passwordChangedAt = new Date().toISOString();
    g.accessVersion += 1; // anyone using the old password has to sign in again
  }));
}));

const ACCESS_ACTIONS = {
  publish: (g) => { g.published = true; },
  unpublish: (g) => { g.published = false; },
  revoke: (g) => { g.accessEnabled = false; g.accessVersion += 1; },
  restore: (g) => { g.accessEnabled = true; },
  "sign-out-guests": (g) => { g.accessVersion += 1; },
  "new-link": (g) => { g.slug = newSlug(g); g.accessVersion += 1; },
};

admin.post("/galleries/:id/access", handle(async (req, res) => {
  const action = Object.hasOwn(ACCESS_ACTIONS, req.body?.action) && ACCESS_ACTIONS[req.body.action];
  if (!action) throw new HttpError(400, "Unknown action");
  sendGallery(res, await updateGallery(req.params.id, action));
}));

// ── Admin: photos ────────────────────────────────────────────

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, tmpDir),
    filename: (req, file, cb) => cb(null, newId()),
  }),
  limits: { fileSize: MAX_PHOTO_MB * 1024 * 1024, files: 3 },
});

/** Parse the upload, run `fn(files)`, and always clear up temp files. */
const withUpload = (fieldNames, fn) => handle(async (req, res) => {
  if (!getGallery(req.params.id)) throw new HttpError(404, "Gallery not found");
  await new Promise((resolve, reject) => {
    upload.fields(fieldNames.map((name) => ({ name, maxCount: 1 })))(req, res, (err) => {
      if (!err) return resolve();
      if (err.code === "LIMIT_FILE_SIZE") return reject(new HttpError(413, `File too large. Max size is ${MAX_PHOTO_MB}MB.`));
      reject(err instanceof multer.MulterError ? new HttpError(400, err.message) : err);
    });
  });
  const files = Object.fromEntries(fieldNames.map((name) => [name, req.files?.[name]?.[0]]));
  try {
    if (Object.values(files).some((f) => !f)) throw new HttpError(400, "The upload was incomplete");
    await fn(req, res, files);
  } finally {
    await Promise.all(Object.values(files).filter(Boolean).map((f) => fs.rm(f.path, { force: true })));
  }
});

async function requireJpeg(file) {
  if ((await sniffImage(file.path))?.ext !== ".jpg") throw new HttpError(400, "The preview image is not valid");
}

// The browser sends the untouched original plus a preview and a thumbnail.
admin.post("/galleries/:id/photos", withUpload(["original", "preview", "thumb"], async (req, res, files) => {
  const type = await sniffImage(files.original.path);
  if (!type) throw new HttpError(400, "Unsupported image type. Allowed: JPG, PNG, WEBP, AVIF.");
  await requireJpeg(files.preview);
  await requireJpeg(files.thumb);

  const photo = {
    id: newId(),
    ext: type.ext,
    mime: type.mime,
    // Sent as a form field: multipart file names lose non-English letters.
    name: downloadName(line(req.body.name, 300) || files.original.originalname, type.ext),
    size: files.original.size,
    crc: await crc32File(files.original.path),
    width: dimension(req.body.width),
    height: dimension(req.body.height),
    caption: "",
    collectionId: "",
    addedAt: new Date().toISOString(),
  };

  const saved = await updateGallery(req.params.id, async (g) => {
    if (g.collections.some((c) => c.id === req.body.collectionId)) photo.collectionId = req.body.collectionId;
    for (const variant of ["original", "preview", "thumb"]) {
      await fs.rename(files[variant].path, path.join(galleryDir(g.id), photoFile(photo, variant)));
    }
    g.photos.push(photo);
  });
  if (!saved) throw new HttpError(404, "Gallery not found");
  res.status(201).json({ ...photoView(saved, photo, "admin"), name: photo.name });
}));

admin.post("/galleries/:id/photos/delete", handle(async (req, res) => {
  const ids = new Set(Array.isArray(req.body?.ids) ? req.body.ids : []);
  let removed = [];
  const saved = await updateGallery(req.params.id, (g) => {
    removed = g.photos.filter((p) => ids.has(p.id));
    g.photos = g.photos.filter((p) => !ids.has(p.id));
  });
  if (!saved) throw new HttpError(404, "Gallery not found");
  await Promise.all(removed.flatMap((p) => ["original", "preview", "thumb"].map((variant) =>
    fs.rm(path.join(galleryDir(saved.id), photoFile(p, variant)), { force: true }))));
  res.json(adminView(saved));
}));

// ── Admin: cover ─────────────────────────────────────────────

/** Put a new cover in place with `place(target)` and drop the previous one. */
async function replaceCover(id, place) {
  let previous = "";
  const saved = await updateGallery(id, async (g) => {
    previous = g.cover;
    g.cover = "";
    if (place) {
      const name = `cover-${newId()}.jpg`;
      await place(path.join(galleryDir(g.id), name), g);
      g.cover = name;
    }
  });
  if (saved && previous) await fs.rm(path.join(galleryDir(saved.id), previous), { force: true });
  return saved;
}

admin.post("/galleries/:id/cover", withUpload(["cover"], async (req, res, { cover }) => {
  await requireJpeg(cover);
  sendGallery(res, await replaceCover(req.params.id, (target) => fs.rename(cover.path, target)));
}));

admin.post("/galleries/:id/cover/from-photo", handle(async (req, res) => {
  sendGallery(res, await replaceCover(req.params.id, async (target, g) => {
    const photo = g.photos.find((p) => p.id === req.body?.photoId);
    if (!photo) throw new HttpError(404, "Photo not found");
    await fs.copyFile(path.join(galleryDir(g.id), photoFile(photo, "preview")), target);
  }));
}));

admin.delete("/galleries/:id/cover", handle(async (req, res) => sendGallery(res, await replaceCover(req.params.id))));

export default router;
