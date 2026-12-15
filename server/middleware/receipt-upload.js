import multer from 'multer';
import { config } from '../config.js';
import { ApiError } from '../utils/http.js';

const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export function detectFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', extension: 'jpg' };
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', extension: 'png' };
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', extension: 'webp' };
  }
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', extension: 'pdf' };
  }
  return null;
}

export const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxBytes, files: 1, fields: 4 },
  fileFilter: (_req, file, callback) => {
    if (!MIMES.includes(file.mimetype)) {
      callback(new ApiError(422, 'UNSUPPORTED_FILE_TYPE', 'Receipt must be JPG, PNG, WebP, or PDF.'));
      return;
    }
    callback(null, true);
  }
});
