import api from './api';
import { VIDEO_ACCEPT, validateVideoFile } from './videoUpload';

export const WEDDING_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif';
export const COVER_ACCEPT = `${WEDDING_ACCEPT},${VIDEO_ACCEPT}`;
const PREVIEW_EDGE = 2000;
const THUMB_EDGE = 700;
const COVER_EDGE = 2400;
const CONTACT_EDGE = 640;
const PICTURE_EDGE = 2000;

const canvasJpeg = (canvas, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('This photo could not be processed'))), 'image/jpeg', quality);
  });

function drawScaled(source, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // transparent PNGs would otherwise turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function decode(file) {
  if (!WEDDING_ACCEPT.split(',').includes(file.type)) throw new Error('Unsupported file type (JPG, PNG, WEBP or AVIF only)');
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error('This file could not be read as an image');
  }
}

/** Make the web-sized copies of a photo. The original itself is never altered. */
export async function prepareWeddingPhoto(file) {
  const bitmap = await decode(file);
  try {
    const { width, height } = bitmap;
    const preview = drawScaled(bitmap, PREVIEW_EDGE);
    // Scaling the preview down again is quicker than starting from the original.
    const thumb = drawScaled(preview, THUMB_EDGE);
    return {
      file, width, height,
      preview: await canvasJpeg(preview, 0.85),
      thumb: await canvasJpeg(thumb, 0.8),
    };
  } finally {
    bitmap.close?.();
  }
}

const multipart = { 'Content-Type': 'multipart/form-data' };

export async function uploadWeddingPhoto(galleryId, prepared, collectionId, onProgress) {
  const form = new FormData();
  form.append('name', prepared.file.name);
  form.append('width', prepared.width);
  form.append('height', prepared.height);
  form.append('collectionId', collectionId || '');
  form.append('original', prepared.file);
  form.append('preview', prepared.preview, 'preview.jpg');
  form.append('thumb', prepared.thumb, 'thumb.jpg');
  const res = await api.post(`/api/weddings/admin/galleries/${galleryId}/photos`, form, {
    headers: multipart,
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
  return res.data;
}

export async function uploadWeddingVideo(galleryId, file, onProgress) {
  const form = new FormData();
  form.append('name', file.name);
  form.append('video', file);
  const res = await api.post(`/api/weddings/admin/galleries/${galleryId}/videos`, form, {
    headers: multipart,
    timeout: 0,
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
  return res.data;
}

/** `name` is both the form field and the kind of picture. */
async function uploadPicture(galleryId, path, name, file, edge) {
  const bitmap = await decode(file);
  const form = new FormData();
  try {
    form.append(name, await canvasJpeg(drawScaled(bitmap, edge), 0.86), `${name}.jpg`);
  } finally {
    bitmap.close?.();
  }
  const res = await api.post(`/api/weddings/admin/galleries/${galleryId}/${path}`, form, { headers: multipart });
  return res.data;
}

export const uploadWeddingCover = (galleryId, file) => uploadPicture(galleryId, 'cover', 'cover', file, COVER_EDGE);
/** Returns { photo, photoUrl } to put on the contact; saved with the gallery. */
export const uploadContactPhoto = (galleryId, file) => uploadPicture(galleryId, 'contact-photo', 'photo', file, CONTACT_EDGE);

export const uploadSchedulePicture = (galleryId, file) => uploadPicture(galleryId, 'schedule-images', 'picture', file, PICTURE_EDGE);
export const uploadShareSource = (galleryId, file) => uploadPicture(galleryId, 'share-source', 'picture', file, PICTURE_EDGE);

const SHARE_SIZE = [1200, 630]; // what WhatsApp and Facebook ask for

/** Cut the link preview from the chosen picture, else the first cover picture as positioned for computers. */
export async function uploadSharePicture(gallery) {
  const cover = gallery.sharePicture || gallery.covers.find((c) => !c.video);
  const bitmap = await createImageBitmap(await (await fetch(cover.url)).blob());
  const [width, height] = SHARE_SIZE;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const form = new FormData();
  try {
    const scale = Math.max(width / bitmap.width, height / bitmap.height) * cover.zoom;
    const [w, h] = [width / scale, height / scale];
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, ((bitmap.width - w) * cover.x) / 100, ((bitmap.height - h) * cover.y) / 100, w, h, 0, 0, width, height);
    // Chat apps skip pictures that are too heavy.
    form.append('cut', gallery.shareCut);
    form.append('picture', await canvasJpeg(canvas, 0.8), 'share.jpg');
  } finally {
    bitmap.close?.();
  }
  return (await api.post(`/api/weddings/admin/galleries/${gallery.id}/share-picture`, form, { headers: multipart })).data;
}

const isVideoFile = (file) => file.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(file.name);

/** Some phone videos only play on that brand of phone: better to hear it now. */
function checkPlayable(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const finish = (error) => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      if (error) reject(new Error(`${file.name}: this video would not play for every visitor. Please save it as MP4 (H.264) and try again.`));
      else resolve();
    };
    const timer = setTimeout(finish, 15000);
    video.muted = true;
    video.preload = 'auto';
    video.onloadeddata = () => finish(!video.videoWidth);
    video.onerror = () => finish(true);
    video.src = url;
  });
}

/** Runs the right upload for each file, telling `onStatus` how far it is. */
export async function uploadCoverFiles(files, { picture, video, onStatus }) {
  for (const [i, file] of files.entries()) {
    const which = files.length > 1 ? ` ${i + 1} of ${files.length}` : '';
    onStatus(`Uploading${which}…`);
    if (isVideoFile(file)) {
      const problem = validateVideoFile(file);
      if (problem) throw new Error(`${file.name}: ${problem}`);
      await checkPlayable(file);
      await video(file, (percent) => onStatus(`Uploading${which}… ${percent}%`));
    } else await picture(file);
  }
}

export async function uploadWeddingCoverVideo(galleryId, file, onProgress) {
  const form = new FormData();
  form.append('video', file);
  const res = await api.post(`/api/weddings/admin/galleries/${galleryId}/cover-video`, form, {
    headers: multipart,
    timeout: 0,
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });
  return res.data;
}
