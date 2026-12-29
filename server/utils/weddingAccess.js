import crypto from "crypto";
import jwt from "jsonwebtoken";

// Guest sessions and signed media links. Both use keys derived from JWT_SECRET
// rather than JWT_SECRET itself: the admin middleware accepts any token signed
// with JWT_SECRET, so a guest token must never verify against it.

const SESSION_DAYS = 7;
const VIEW_WINDOW_MS = 30 * 60 * 1000;
const DOWNLOAD_TTL_MS = 10 * 60 * 1000;

/** How often an open gallery should fetch fresh view links. */
export const VIEW_REFRESH_MS = VIEW_WINDOW_MS - 5 * 60 * 1000;

function key(purpose) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return crypto.createHmac("sha256", process.env.JWT_SECRET).update(`weddings:${purpose}`).digest();
}

// ── Guest session (HttpOnly cookie, one per gallery) ─────────

const cookieName = (galleryId) => `s50_gallery_${galleryId}`;

const cookieOptions = (req) => ({
  httpOnly: true,
  sameSite: "strict",
  secure: req.secure,
  path: "/api/weddings",
});

export function startSession(req, res, gallery) {
  const token = jwt.sign({ g: gallery.id, v: gallery.accessVersion }, key("session"), {
    expiresIn: `${SESSION_DAYS}d`,
  });
  res.cookie(cookieName(gallery.id), token, {
    ...cookieOptions(req),
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function endSession(req, res, gallery) {
  res.clearCookie(cookieName(gallery.id), cookieOptions(req));
}

export function hasSession(req, gallery) {
  const prefix = `${cookieName(gallery.id)}=`;
  const raw = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (!raw) return false;
  try {
    const session = jwt.verify(raw.slice(prefix.length), key("session"), { algorithms: ["HS256"] });
    // accessVersion moves on whenever the password changes or access is
    // revoked, which invalidates every session issued before that.
    return session.g === gallery.id && session.v === gallery.accessVersion;
  } catch {
    return false;
  }
}

// ── Signed media links ───────────────────────────────────────

// Audience: "guest" links stop working as soon as access is revoked, "admin"
// links also work for drafts, "public" links open the cover and, for weddings
// shared publicly, the web-sized photos and videos (never the originals).
const sign = (parts) => crypto.createHmac("sha256", key("media")).update(parts.join("|")).digest("base64url");

export function mediaUrl(gallery, item, variant, audience, { download = false } = {}) {
  const now = Date.now();
  // View links share an expiry within each window so the URL (and with it the
  // browser cache) stays the same when the gallery is reloaded.
  const expires = download
    ? now + DOWNLOAD_TTL_MS
    : (Math.floor(now / VIEW_WINDOW_MS) + 2) * VIEW_WINDOW_MS;
  const version = gallery.accessVersion;
  const s = sign([audience, gallery.id, item, variant, expires, version]);
  return `/api/weddings/media/${gallery.id}/${item}/${variant}?a=${audience}&e=${expires}&v=${version}&s=${s}`;
}

/** Returns { audience, version, expires } for a valid unexpired link, else null. */
export function verifyMediaUrl(params, query) {
  const { a, e, v, s } = query;
  if (![a, e, v, s].every((value) => typeof value === "string")) return null;
  const expected = Buffer.from(sign([a, params.galleryId, params.item, params.variant, e, v]));
  const given = Buffer.from(s);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  const expires = Number(e);
  if (!(expires > Date.now())) return null;
  return { audience: a, version: Number(v), expires };
}
