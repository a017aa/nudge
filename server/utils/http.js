export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function text(value, field, { min = 1, max = 190, required = true } = {}) {
  if (value === undefined || value === null || (required && String(value).trim() === '')) {
    if (required) throw new ApiError(422, 'VALIDATION_ERROR', `${field} is required.`);
    return null;
  }
  const result = String(value).trim();
  if (result.length < min || result.length > max) {
    throw new ApiError(422, 'VALIDATION_ERROR', `${field} must be ${min}-${max} characters.`);
  }
  return result;
}

export function email(value) {
  const result = text(value, 'Email', { max: 190 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(result)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid email.');
  }
  return result;
}

export function phone(value) {
  let result = text(value, 'Phone', { max: 30 }).replace(/[^\d+]/g, '');
  if (result.startsWith('00')) result = `+${result.slice(2)}`;
  if (result.startsWith('0') && result.length === 10) result = `+994${result.slice(1)}`;
  if (!result.startsWith('+')) result = `+${result}`;
  if (!/^\+[1-9]\d{7,14}$/.test(result)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Phone must be in international format.');
  }
  return result;
}

export function password(value) {
  const result = String(value ?? '');
  if (result.length < 8 || result.length > 128 || !/[A-Za-z]/.test(result) || !/\d/.test(result)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Password must be 8+ characters with a letter and a number.');
  }
  return result;
}

export function integer(value, field) {
  const result = Number(value);
  if (!Number.isInteger(result) || result < 1) {
    throw new ApiError(422, 'VALIDATION_ERROR', `Invalid ${field}.`);
  }
  return result;
}
