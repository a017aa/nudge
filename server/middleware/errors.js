import multer from 'multer';
import { config } from '../config.js';
import { ApiError } from '../utils/http.js';

export function notFound(_req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'Endpoint not found.'));
}

export function errorHandler(error, req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Unexpected server error.';
  let details;

  if (error instanceof ApiError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof multer.MulterError) {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 422;
    code = error.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR';
    message = error.code === 'LIMIT_FILE_SIZE'
      ? `Receipt must not exceed ${Math.round(config.uploadMaxBytes / 1024 / 1024)} MB.`
      : 'Receipt upload failed.';
  } else if (error?.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Invalid JSON body.';
  } else if (
    String(error?.code || '').startsWith('SQLITE_CONSTRAINT')
    || (error?.code === 'ERR_SQLITE_ERROR' && /constraint failed|PLAN_CAPACITY|MEMBER_LIMIT/i.test(error.message || ''))
  ) {
    status = 409;
    code = 'CONFLICT';
    message = String(error.message).includes('PLAN_CAPACITY')
      ? 'This family plan is full (6 members).'
      : String(error.message).includes('MEMBER_LIMIT')
        ? 'Member limit reached (47).'
        : 'A record with these details already exists.';
  }

  if (status >= 500) console.error('[error]', req.method, req.originalUrl, error);
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}
