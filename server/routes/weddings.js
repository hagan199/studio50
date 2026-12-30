import { Router } from "express";
import multer from "multer";
import bcrypt from "bcryptjs";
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
  COVER_START,
  allGalleries,
  createGallery,
  deleteGallery,
  findBySlug,
  newSlug,
  galleryDir,
  getGallery,
  newId,
  storeProblem,
  tmpDir,
  updateGallery,
} from "../utils/weddingStore.js";
import { coupleSlug } from "../utils/weddingSlug.js";
import { defaultShare, shareWords } from "../utils/sharePreview.js";
import { weatherFrame, weatherPlace, weddingWeather } from "../utils/weather.js";
import { PLACES, placeNamed } from "../utils/weatherPlaces.js";
import { buildZip, crc32File, downloadName, sniffImage, sniffVideo, zipParts } from "../utils/weddingFiles.js";

const pagePath = getDataPath("weddings.json");

const MAX_PHOTO_MB = Number(process.env.MAX_WEDDING_PHOTO_MB) || 60;
const MAX_VIDEO_MB = Number(process.env.MAX_VIDEO_MB) || 200;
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

const clock = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || "") ? v : "");

// Who can see what. The password always unlocks everything; downloads of the
// originals need it in every mode.
//   private: only the names, date, cover and welcome message are open
//   details: the schedule, venue and story are open, photos and videos are not
//   public:  photos and videos can be viewed as well
const VISIBILITY = ["private", "details", "public"];
const visibility = (v) => (VISIBILITY.includes(v) ? v : "private");
const HEADING_KEYS = ["story", "schedule", "details", "weather", "rsvp", "videos", "photos"];
// Each couple's own page colours; an empty one falls back to Studio50's.
const COLOR_KEYS = ["accent", "dark", "soft"];
// Which of the one-line details the page shows in bold.
const BOLD_KEYS = ["date", "time", "venue"];
const hexColor = (v) => (/^#[0-9a-f]{6}$/i.test(v || "") ? v.toLowerCase() : "");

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

// Cover pictures, in order. Each file has its own name, so a new picture gets a
// new address: browsers keep media until its link expires.
const COVER_MAX = 10;
const coverFile = (cover) => `${cover.id}${cover.ext || ".jpg"}`;
const coverView = (g, { ext, mime, ...c }, audience) => ({ ...c, video: Boolean(ext), url: mediaUrl(g, c.id, "cover", audience) });
/** The first picture, where a single one is shown: the CMS list, the cards. */
const firstPicture = (covers) => covers.find((c) => !c.ext);
const coverLink = (g, audience) => (firstPicture(g.covers) ? mediaUrl(g, firstPicture(g.covers).id, "cover", audience) : "");
/** `cover` still names that picture, as it did when there was only one. */
const setCovers = (g, covers) => {
  g.covers = covers;
  g.cover = firstPicture(covers) ? coverFile(firstPicture(covers)) : "";
};

/** The picture link previews are cut from: the studio's choice, else the cover. */
const shareSource = (g) => g.sharePicture || firstPicture(g.covers);
const shareSourceFile = (g) => (g.sharePicture ? pictureFile(g.sharePicture) : coverFile(shareSource(g)));
/** Names that picture and its position. */
const shareCut = (g) => {
  const c = shareSource(g);
  return c ? [c.id.replace("cover-", ""), c.x, c.y, c.zoom].join("_") : "";
};

// Single pictures with a position: under the schedule, and for link previews.
const SCHEDULE_IMAGE_MAX = 3;
const pictureFile = (picture) => `${picture.id}.jpg`;
const pictureView = (g, picture, audience) => ({ ...picture, url: mediaUrl(g, picture.id, "picture", audience) });

const within = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
/** Which part of a cover picture stays in view. */
const place = (p, start) => ({ x: within(p?.x, 0, 100, start.x), y: within(p?.y, 0, 100, start.y), zoom: within(p?.zoom, 1, 3, 1) });
const places = (p, start) => ({ ...place(p, start), phone: p?.phone && typeof p.phone === "object" ? place(p.phone, start) : null });

/** Order and position only. Pictures `sent` does not mention stay, at the end. */
function arrange(stored, sent, position) {
  const left = new Map(stored.map((p) => [p.id, p]));
  const ordered = sent.flatMap((p) => {
    const picture = left.get(p.id);
    return left.delete(p.id) ? [{ ...picture, ...position(p, COVER_START) }] : [];
  });
  return [...ordered, ...left.values()];
}

/** Before the password: only what the couple's invitation already says. */
const teaser = (g, audience = "public") => ({
  partnerOne: g.partnerOne,
  partnerTwo: g.partnerTwo,
  date: g.date,
  intro: g.intro,
  visibility: g.visibility,
  coverUrl: coverLink(g, audience),
  covers: g.covers.map((c) => coverView(g, c, audience)),
  colors: g.colors,
  showCountdown: g.showCountdown,
  showDetails: g.showDetails,
  bold: g.bold,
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

/** Uploaded videos get a signed link; YouTube/Vimeo entries keep their own. */
const videoView = (g, v, audience) => ({
  id: v.id,
  title: v.title,
  uploaded: Boolean(v.ext),
  size: v.size || 0,
  url: v.ext ? mediaUrl(g, v.id, "video", audience) : v.url,
});

const contactView = (g, c, audience) => ({
  ...c,
  photoUrl: c.photo ? mediaUrl(g, c.photo, "contact", audience) : "",
});

/** The event information the studio types in, and who to reply to. */
const infoView = (g, audience) => ({
  startTime: g.startTime,
  endTime: g.endTime,
  location: g.location,
  venue: g.venue,
  address: g.address,
  mapUrl: g.mapUrl,
  dressCode: g.dressCode,
  directions: g.directions,
  hashtag: g.hashtag,
  story: g.story,
  headings: g.headings,
  events: g.events,
  scheduleImages: g.scheduleImages.map((p) => pictureView(g, p, audience)),
  weather: weatherFrame(g),
  details: g.details,
  rsvpNote: g.rsvpNote,
  contacts: g.contacts.map((c) => contactView(g, c, audience)),
});

/** `audience` "public" is a visitor without the password. */
const openView = (g, audience) => {
  const unlocked = audience !== "public";
  const showMedia = unlocked || g.visibility === "public";
  return {
    ...teaser(g, audience),
    ...infoView(g, audience),
    unlocked,
    mediaLocked: !showMedia && g.photos.length + g.videos.length > 0,
    collections: showMedia ? g.collections : [],
    photos: showMedia ? g.photos.map((p) => photoView(g, p, audience)) : [],
    videos: showMedia ? g.videos.map((v) => videoView(g, v, audience)) : [],
    downloadParts: unlocked
      ? zipParts(g.photos).map((photos) => ({
          count: photos.length,
          bytes: photos.reduce((sum, p) => sum + p.size, 0),
        }))
      : [],
  };
};

const adminSummary = (g) => ({
  id: g.id,
  slug: g.slug,
  partnerOne: g.partnerOne,
  partnerTwo: g.partnerTwo,
  date: g.date,
  published: g.published,
  accessEnabled: g.accessEnabled,
  listed: g.listed,
  visibility: g.visibility,
  hasPassword: Boolean(g.passwordHash),
  photoCount: g.photos.length,
  videoCount: g.videos.length,
  bytes: [...g.photos, ...g.videos].reduce((sum, item) => sum + (item.size || 0), 0),
  coverUrl: coverLink(g, "admin"),
});

const adminView = (g) => ({
  ...adminSummary(g),
  ...infoView(g, "admin"),
  intro: g.intro,
  colors: g.colors,
  showCountdown: g.showCountdown,
  showDetails: g.showDetails,
  bold: g.bold,
  shareTitle: g.shareTitle,
  shareText: g.shareText,
  shareDefaults: defaultShare(g),
  shareCut: shareCut(g),
  shareReady: g.shareCut === shareCut(g),
  sharePicture: g.sharePicture && pictureView(g, g.sharePicture, "admin"),
  showWeather: g.showWeather,
  weatherPlace: g.weatherPlace,
  weatherFound: weatherPlace({ ...g, weatherPlace: "" })?.name || "",
  weatherPlaces: PLACES.map((p) => p.name),
  covers: g.covers.map((c) => coverView(g, c, "admin")),
  collections: g.collections,
  videos: g.videos.map((v) => ({ ...videoView(g, v, "admin"), name: v.name || "" })),
  passwordChangedAt: g.passwordChangedAt,
  photos: g.photos.map((p) => ({ ...photoView(g, p, "admin"), name: p.name })),
});

// ── Public page ──────────────────────────────────────────────

const readPage = async () => JSON.parse(await fs.readFile(pagePath, "utf-8"));

const listedWeddings = () => allGalleries().filter((g) => g.listed && isOpenToGuests(g)).sort(byDateDesc);

router.get("/", handle(async (req, res) => {
  const page = await readPage();
  res.json({ page, weddings: listedWeddings().map((g) => ({ slug: g.slug, ...teaser(g) })) });
}));

// The couples in the site menu's Weddings dropdown.
router.get("/menu", handle(async (req, res) => {
  res.json({ weddings: listedWeddings().map(({ slug, partnerOne, partnerTwo }) => ({ slug, partnerOne, partnerTwo })) });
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
  res.json({ status: "open", slug: gallery.slug, refreshInMs: VIEW_REFRESH_MS, wedding: openView(gallery, audience) });

// ?preview=1 with an admin token opens drafts without the password.
router.get("/g/:slug", handle(async (req, res) => {
  if (req.query.preview === "1" && isAdminRequest(req)) {
    const draft = findBySlug(req.params.slug);
    if (!draft) throw new HttpError(404, "Gallery not found");
    return sendOpenGallery(res, draft, "admin");
  }
  const gallery = guestGallery(req);
  if (hasSession(req, gallery)) return sendOpenGallery(res, gallery, "guest");
  if (gallery.visibility !== "private") return sendOpenGallery(res, gallery, "public");
  res.json({ status: "locked", slug: gallery.slug, wedding: teaser(gallery) });
}));

// Asked for separately: the page must not wait for a weather service.
router.get("/g/:slug/weather", handle(async (req, res) => {
  const preview = req.query.preview === "1" && isAdminRequest(req);
  const gallery = preview ? findBySlug(req.params.slug) : guestGallery(req);
  if (!gallery) throw new HttpError(404, "Gallery not found");
  if (!preview && gallery.visibility === "private" && !hasSession(req, gallery)) throw new HttpError(403, "Please enter the gallery password again");
  res.json({ weather: await weddingWeather(gallery) });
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

// The picture in link previews. Public like the cover itself, and only while
// the wedding is open. Its address never expires: chat apps fetch it later.
const SHARE_FILE = "share.jpg";
router.get("/g/:slug/share.jpg", handle(async (req, res) => {
  const gallery = guestGallery(req);
  if (!shareSource(gallery)) throw new HttpError(404, "Not found");
  const file = gallery.shareCut === shareCut(gallery) ? SHARE_FILE : shareSourceFile(gallery);
  res.set({ "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" });
  res.type("image/jpeg").sendFile(path.join(galleryDir(gallery.id), file));
}));

/** What a chat app shows for a couple's link, or null for the site's own preview. */
export function sharePreview(slug, origin) {
  const gallery = findBySlug(slug);
  if (!gallery || !isOpenToGuests(gallery)) return null;
  const cut = shareCut(gallery);
  return {
    ...shareWords(gallery),
    url: `${origin}/weddings/${gallery.slug}`,
    image: cut && { url: `${origin}/api/weddings/g/${gallery.slug}/share.jpg?v=${cut}${gallery.shareCut === cut ? "" : "-full"}`, exact: gallery.shareCut === cut },
  };
}

router.post("/g/:slug/lock", handle(async (req, res) => {
  const gallery = findBySlug(req.params.slug);
  if (gallery) endSession(req, res, gallery);
  res.json({ success: true });
}));

// Hands out a short-lived link for one original ({ photoId } or { videoId }) or
// one ZIP part ({ part }).
router.post("/g/:slug/download", handle(async (req, res) => {
  const preview = req.query.preview === "1" && isAdminRequest(req);
  const gallery = preview ? findBySlug(req.params.slug) : guestGallery(req);
  if (!gallery) throw new HttpError(404, "Gallery not found");
  if (!preview && !hasSession(req, gallery)) throw new HttpError(403, "Please enter the gallery password again");

  const audience = preview ? "admin" : "guest";
  const { photoId, videoId, part } = req.body || {};
  if (gallery.videos.some((v) => v.id === videoId && v.ext)) {
    return res.json({ url: mediaUrl(gallery, videoId, "original", audience, { download: true }) });
  }
  if (gallery.photos.some((p) => p.id === photoId)) {
    return res.json({ url: mediaUrl(gallery, photoId, "original", audience, { download: true }) });
  }
  if (Number.isInteger(part) && zipParts(gallery.photos)[part]) {
    return res.json({ url: mediaUrl(gallery, `part-${part}`, "zip", audience, { download: true }) });
  }
  throw new HttpError(404, "File not found");
}));

// ── Media (signed links only) ────────────────────────────────


const photoFile = (p, variant) => (variant === "original" ? `${p.id}-original${p.ext}` : `${p.id}-${variant}.jpg`);

const videoFile = (v) => `${v.id}-video${v.ext}`;

const contactFile = (photo) => `contact-${photo}.jpg`;
const photoRef = (v) => (/^[0-9a-f]{16}$/.test(v || "") ? v : "");

/** What a link without the password may open. */
const isPublicMedia = (g, variant) =>
  isOpenToGuests(g) &&
  (variant === "cover" || (["contact", "picture"].includes(variant) && g.visibility !== "private") || (g.visibility === "public" && ["thumb", "preview", "video"].includes(variant)));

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
  if (link.audience === "public" && !isPublicMedia(gallery, variant)) {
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
    const cover = gallery.covers.find((c) => c.id === item);
    if (!cover) throw new HttpError(404, "Not found");
    file = coverFile(cover);
    res.type(cover.mime || "image/jpeg");
  } else if (variant === "contact") {
    // The CMS also shows a picture that was uploaded but not saved yet.
    const known = link.audience === "admin" || gallery.contacts.some((c) => c.photo === item);
    if (!known || !photoRef(item)) throw new HttpError(404, "Not found");
    file = contactFile(item);
    res.type("image/jpeg");
  } else if (variant === "picture") {
    const picture = [...gallery.scheduleImages, link.audience === "admin" && gallery.sharePicture].find((p) => p && p.id === item);
    if (!picture) throw new HttpError(404, "Not found");
    file = pictureFile(picture);
    res.type("image/jpeg");
  } else if (gallery.videos.some((v) => v.id === item)) {
    const video = gallery.videos.find((v) => v.id === item);
    if (!video.ext || !["video", "original"].includes(variant)) throw new HttpError(404, "Not found");
    file = videoFile(video);
    if (variant === "original") res.attachment(video.name).set("Cache-Control", "no-store");
    res.type(video.mime);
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
  const slides = Array.isArray(hero.slides) && list(hero.slides, COVER_MAX)
    .map((s) => ({ id: itemId(s.id), url: safeUrl(s.url), video: bool(s.video, false), ...places(s, { x: 50, y: 50 }) }))
    .filter((s) => s.url);
  // A CMS tab from before slideshows does not send them.
  const kept = !slides && (await readPage()).hero.slides;
  const page = {
    hero: {
      label: str(hero.label, 200),
      headline: str(hero.headline, 300),
      subheadline: str(hero.subheadline, 1000),
      imageUrl: slides ? slides.find((s) => !s.video)?.url || "" : safeUrl(hero.imageUrl),
      ...((slides || kept) && { slides: slides || kept }),
      ctaText: str(hero.ctaText, 60),
      ctaLink: safeUrl(hero.ctaLink),
      secondaryCtaText: str(hero.secondaryCtaText, 60),
      secondaryCtaLink: safeUrl(hero.secondaryCtaLink),
    },
    experience: {
      ...heading(experience),
      // Can hold a couple's whole story, so it has more room than the others.
      description: str(experience.description, 8000),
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
    slug: newSlug({ ...couple, date: weddingDate(req.body.date) }),
    oldSlugs: [],
    ...couple,
    date: weddingDate(req.body.date),
    location: "",
    hashtag: "",
    intro: "",
    story: "",
    visibility: visibility(req.body.visibility),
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
    visibility: visibility(body.visibility),
    venue: line(body.venue, 200),
    address: line(body.address, 300),
    mapUrl: safeUrl(body.mapUrl),
    dressCode: str(body.dressCode, 1000),
    directions: str(body.directions, 3000),
    headings: Object.fromEntries(HEADING_KEYS.map((key) => [key, line(body.headings?.[key], 120)])),
    events: list(body.events, 60).map((e) => ({
      id: itemId(e.id),
      title: line(e.title, 120),
      date: weddingDate(e.date),
      startTime: clock(e.startTime),
      endTime: clock(e.endTime),
      venue: line(e.venue, 200),
      address: line(e.address, 300),
      mapUrl: safeUrl(e.mapUrl),
      dressCode: line(e.dressCode, 200),
      description: str(e.description, 3000),
    })),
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
  // Newer fields: left alone when a CMS tab from before they existed saves.
  if (body.colors && typeof body.colors === "object") {
    fields.colors = Object.fromEntries(COLOR_KEYS.map((key) => [key, hexColor(body.colors[key])]));
  }
  if (body.bold && typeof body.bold === "object") {
    fields.bold = Object.fromEntries(BOLD_KEYS.map((key) => [key, bool(body.bold[key], false)]));
  }
  if (typeof body.startTime === "string") fields.startTime = clock(body.startTime);
  if (typeof body.endTime === "string") fields.endTime = clock(body.endTime);
  if (typeof body.showCountdown === "boolean") fields.showCountdown = body.showCountdown;
  if (typeof body.showDetails === "boolean") fields.showDetails = body.showDetails;
  if (typeof body.shareTitle === "string") fields.shareTitle = line(body.shareTitle, 90);
  if (typeof body.shareText === "string") fields.shareText = line(body.shareText, 200);
  if (typeof body.showWeather === "boolean") fields.showWeather = body.showWeather;
  if (typeof body.weatherPlace === "string") fields.weatherPlace = placeNamed(body.weatherPlace)?.name || "";
  if (typeof body.rsvpNote === "string") fields.rsvpNote = str(body.rsvpNote, 1000);
  if (Array.isArray(body.contacts)) {
    fields.contacts = list(body.contacts, 20).map((c) => ({
      id: itemId(c.id),
      name: line(c.name, 120),
      role: line(c.role, 120),
      phone: line(c.phone, 40),
      whatsapp: line(c.whatsapp, 80),
      email: line(c.email, 200),
      photo: photoRef(c.photo),
    }));
  }
  const albumIds = new Set(fields.collections.map((c) => c.id));
  let unusedPhotos = [];

  const saved = await updateGallery(req.params.id, (g) => {
    const kept = new Set((fields.contacts || g.contacts).map((c) => c.photo));
    unusedPhotos = g.contacts.map((c) => c.photo).filter((photo) => photo && !kept.has(photo));
    Object.assign(g, fields);
    if (Array.isArray(body.covers)) setCovers(g, arrange(g.covers, list(body.covers, COVER_MAX), places));
    if (Array.isArray(body.scheduleImages)) g.scheduleImages = arrange(g.scheduleImages, list(body.scheduleImages, SCHEDULE_IMAGE_MAX), place);
    if (g.sharePicture && body.sharePicture?.id === g.sharePicture.id) Object.assign(g.sharePicture, place(body.sharePicture, COVER_START));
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

    // Same for videos: uploads can only be removed by deleting them, while
    // YouTube/Vimeo entries live entirely in this list.
    const uploads = new Map(g.videos.filter((v) => v.ext).map((v) => [v.id, v]));
    const videos = [];
    for (const item of list(body.videos, 100)) {
      const title = line(item.title, 200);
      const uploaded = uploads.get(item.id);
      const url = safeUrl(item.url);
      if (uploaded) {
        uploads.delete(item.id);
        videos.push({ ...uploaded, title });
      } else if (!item.uploaded && /^https?:/i.test(url)) {
        videos.push({ id: itemId(item.id), title, url });
      }
    }
    g.videos = [...videos, ...uploads.values()];
  });
  if (saved) {
    await Promise.all(unusedPhotos.map((photo) => fs.rm(path.join(galleryDir(saved.id), contactFile(photo)), { force: true })));
    // Fetched now, so the first guest does not wait for it.
    weddingWeather(saved).catch((err) => console.warn("[weather]", err.message));
  }
  sendGallery(res, saved);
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
};

admin.post("/galleries/:id/access", handle(async (req, res) => {
  const action = Object.hasOwn(ACCESS_ACTIONS, req.body?.action) && ACCESS_ACTIONS[req.body.action];
  if (!action) throw new HttpError(400, "Unknown action");
  sendGallery(res, await updateGallery(req.params.id, action));
}));

// ── Admin: photos ────────────────────────────────────────────

const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, tmpDir),
  filename: (req, file, cb) => cb(null, newId()),
});

/** Parse the upload, run `fn(files)`, and always clear up temp files. */
const withUpload = (fieldNames, fn, maxMb = MAX_PHOTO_MB) => {
  const upload = multer({ storage: uploadStorage, limits: { fileSize: maxMb * 1024 * 1024, files: 3 } });
  return handle(async (req, res) => {
    if (!getGallery(req.params.id)) throw new HttpError(404, "Gallery not found");
    await new Promise((resolve, reject) => {
      upload.fields(fieldNames.map((name) => ({ name, maxCount: 1 })))(req, res, (err) => {
        if (!err) return resolve();
        if (err.code === "LIMIT_FILE_SIZE") return reject(new HttpError(413, `File too large. Max size is ${maxMb}MB.`));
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
};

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

// ── Admin: videos ────────────────────────────────────────────

admin.post("/galleries/:id/videos", withUpload(["video"], async (req, res, { video: file }) => {
  const type = await sniffVideo(file.path);
  if (!type) throw new HttpError(400, "Unsupported video type. Allowed: MP4, M4V, WEBM, MOV.");
  const video = {
    id: newId(),
    ext: type.ext,
    mime: type.mime,
    name: downloadName(line(req.body.name, 300) || file.originalname, type.ext, "video"),
    size: file.size,
    title: "",
  };
  const saved = await updateGallery(req.params.id, async (g) => {
    await fs.rename(file.path, path.join(galleryDir(g.id), videoFile(video)));
    g.videos.push(video);
  });
  if (!saved) throw new HttpError(404, "Gallery not found");
  res.status(201).json({ ...videoView(saved, video, "admin"), name: video.name });
}, MAX_VIDEO_MB));

admin.post("/galleries/:id/videos/delete", handle(async (req, res) => {
  let removed;
  const saved = await updateGallery(req.params.id, (g) => {
    removed = g.videos.find((v) => v.id === req.body?.id);
    g.videos = g.videos.filter((v) => v !== removed);
  });
  if (!saved) throw new HttpError(404, "Gallery not found");
  if (removed?.ext) await fs.rm(path.join(galleryDir(saved.id), videoFile(removed)), { force: true });
  res.json(adminView(saved));
}));

// ── Admin: cover ─────────────────────────────────────────────

/** Add a cover picture, put in place with `write(target, gallery)`. */
async function addCover(id, write, { first = false, type } = {}) {
  return updateGallery(id, async (g) => {
    if (g.covers.length >= COVER_MAX) throw new HttpError(400, `A cover can have up to ${COVER_MAX} pictures and videos. Remove one first.`);
    const cover = { id: `cover-${newId()}`, ...COVER_START, phone: null, ...(type && { ext: type.ext, mime: type.mime }) };
    await write(path.join(galleryDir(g.id), coverFile(cover)), g);
    setCovers(g, first ? [cover, ...g.covers] : [...g.covers, cover]);
  });
}

admin.post("/galleries/:id/cover", withUpload(["cover"], async (req, res, { cover }) => {
  await requireJpeg(cover);
  sendGallery(res, await addCover(req.params.id, (target) => fs.rename(cover.path, target)));
}));

admin.post("/galleries/:id/cover/from-photo", handle(async (req, res) => {
  sendGallery(res, await addCover(req.params.id, async (target, g) => {
    const photo = g.photos.find((p) => p.id === req.body?.photoId);
    if (!photo) throw new HttpError(404, "Photo not found");
    await fs.copyFile(path.join(galleryDir(g.id), photoFile(photo, "preview")), target);
  }, { first: true }));
}));

// ── Admin: pictures under the schedule ───────────────────────

admin.post("/galleries/:id/schedule-images", withUpload(["picture"], async (req, res, { picture: file }) => {
  await requireJpeg(file);
  sendGallery(res, await updateGallery(req.params.id, async (g) => {
    if (g.scheduleImages.length >= SCHEDULE_IMAGE_MAX) throw new HttpError(400, `Up to ${SCHEDULE_IMAGE_MAX} pictures fit under the schedule. Remove one first.`);
    const picture = { id: `schedule-${newId()}`, ...COVER_START };
    await fs.rename(file.path, path.join(galleryDir(g.id), pictureFile(picture)));
    g.scheduleImages.push(picture);
  }));
}));

admin.delete("/galleries/:id/schedule-images/:pictureId", handle(async (req, res) => {
  let removed;
  const saved = await updateGallery(req.params.id, (g) => {
    removed = g.scheduleImages.find((p) => p.id === req.params.pictureId);
    g.scheduleImages = g.scheduleImages.filter((p) => p !== removed);
  });
  if (saved && removed) await fs.rm(path.join(galleryDir(saved.id), pictureFile(removed)), { force: true });
  sendGallery(res, saved);
}));

// ── Admin: link preview ──────────────────────────────────────

/** Use another picture for link previews. `write` puts it in place; null goes back to the cover. */
async function setSharePicture(id, write) {
  let before;
  const saved = await updateGallery(id, async (g) => {
    before = g.sharePicture;
    g.sharePicture = null;
    if (!write) return;
    const picture = { id: `share-${newId()}`, ...COVER_START };
    Object.assign(picture, await write(path.join(galleryDir(g.id), pictureFile(picture)), g));
    g.sharePicture = picture;
  });
  if (saved && before) await fs.rm(path.join(galleryDir(saved.id), pictureFile(before)), { force: true });
  return saved;
}

admin.post("/galleries/:id/share-source", withUpload(["picture"], async (req, res, { picture }) => {
  await requireJpeg(picture);
  sendGallery(res, await setSharePicture(req.params.id, async (target) => { await fs.rename(picture.path, target); }));
}));

// A copy, so the link keeps its picture when the cover changes later.
admin.post("/galleries/:id/share-source/from-cover", handle(async (req, res) => {
  sendGallery(res, await setSharePicture(req.params.id, async (target, g) => {
    const cover = g.covers.find((c) => c.id === req.body?.coverId && !c.ext);
    if (!cover) throw new HttpError(404, "Picture not found");
    await fs.copyFile(path.join(galleryDir(g.id), coverFile(cover)), target);
    return { from: cover.id, x: cover.x, y: cover.y, zoom: cover.zoom };
  }));
}));

admin.delete("/galleries/:id/share-source", handle(async (req, res) => sendGallery(res, await setSharePicture(req.params.id))));

// The CMS cuts the link preview from the chosen picture; `cut` says from which.
admin.post("/galleries/:id/share-picture", withUpload(["picture"], async (req, res, { picture }) => {
  await requireJpeg(picture);
  sendGallery(res, await updateGallery(req.params.id, async (g) => {
    if (req.body.cut !== shareCut(g)) throw new HttpError(409, "The picture has changed meanwhile");
    await fs.rename(picture.path, path.join(galleryDir(g.id), SHARE_FILE));
    g.shareCut = req.body.cut;
  }));
}));

admin.post("/galleries/:id/cover-video", withUpload(["video"], async (req, res, { video }) => {
  const type = await sniffVideo(video.path);
  if (!type) throw new HttpError(400, "Unsupported video type. Allowed: MP4, M4V, WEBM, MOV.");
  sendGallery(res, await addCover(req.params.id, (target) => fs.rename(video.path, target), { type }));
}, MAX_VIDEO_MB));

admin.delete("/galleries/:id/cover/:coverId", handle(async (req, res) => {
  let removed;
  const saved = await updateGallery(req.params.id, (g) => {
    removed = g.covers.find((c) => c.id === req.params.coverId);
    setCovers(g, g.covers.filter((c) => c !== removed));
  });
  if (saved && removed) await fs.rm(path.join(galleryDir(saved.id), coverFile(removed)), { force: true });
  sendGallery(res, saved);
}));

// ── Admin: RSVP contacts ─────────────────────────────────────

// Only stores the picture; the contact using it is saved with the gallery.
admin.post("/galleries/:id/contact-photo", withUpload(["photo"], async (req, res, { photo: file }) => {
  await requireJpeg(file);
  const photo = newId();
  await fs.rename(file.path, path.join(galleryDir(req.params.id), contactFile(photo)));
  res.status(201).json({ photo, photoUrl: mediaUrl(getGallery(req.params.id), photo, "contact", "admin") });
}));

export default router;
