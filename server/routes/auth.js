import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { get, run } from '../db.js';
import { findUser, requireAdmin, requireAuth, signToken } from '../middleware/auth.js';
import { detectFileType, receiptUpload } from '../middleware/receipt-upload.js';
import { ApiError, asyncHandler, email, password, phone, text } from '../utils/http.js';
import { userView } from '../utils/mappers.js';
import { nowIso } from '../utils/dates.js';

export const authRouter = Router();

authRouter.post('/login', asyncHandler(async (req, res) => {
  const emailValue = email(req.body?.email);
  const passwordValue = String(req.body?.password ?? '');

  const row = await get(
    `SELECT u.*, p.name AS plan_name, a.mime_type AS avatar_mime, a.image AS avatar_data
     FROM users u
     LEFT JOIN plans p ON p.id = u.plan_id
     LEFT JOIN admin_avatars a ON a.user_id = u.id
     WHERE u.email = ?`,
    emailValue
  );
  if (!row || !(await bcrypt.compare(passwordValue, row.password_hash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  const token = signToken(row);
  res.json({ token, user: userView(row) });
}));

authRouter.get('/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: userView(await findUser(req.user.id)) });
}));

authRouter.patch('/profile', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const fullName = text(req.body?.fullName, 'Full name', { min: 2, max: 120 });
  const emailValue = email(req.body?.email);
  const phoneValue = phone(req.body?.phone);

  if (await get('SELECT id FROM users WHERE email = ? AND id != ?', emailValue, req.user.id)) {
    throw new ApiError(409, 'EMAIL_EXISTS', 'This email is already in use.');
  }
  if (await get('SELECT id FROM users WHERE phone = ? AND id != ?', phoneValue, req.user.id)) {
    throw new ApiError(409, 'PHONE_EXISTS', 'This phone number is already in use.');
  }

  let passwordHash = req.userRow.password_hash;
  let tokenVersion = req.userRow.token_version;
  if (req.body?.newPassword) {
    const current = String(req.body?.currentPassword || '');
    if (!current || !(await bcrypt.compare(current, req.userRow.password_hash))) {
      throw new ApiError(422, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }
    passwordHash = await bcrypt.hash(password(req.body.newPassword), 10);
    tokenVersion += 1;
  }

  await run(
    `UPDATE users SET full_name = ?, email = ?, phone = ?, password_hash = ?,
      token_version = ?, updated_at = ? WHERE id = ? AND role = 'admin'`,
    fullName, emailValue, phoneValue, passwordHash, tokenVersion, nowIso(), req.user.id
  );

  const fresh = await findUser(req.user.id);
  res.json({ user: userView(fresh), token: signToken(fresh) });
}));

authRouter.post(
  '/avatar',
  requireAuth,
  requireAdmin,
  receiptUpload.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(422, 'FILE_REQUIRED', 'Choose an image.');
    if (req.file.size > 2 * 1024 * 1024) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'Profile picture must not exceed 2 MB.');
    }
    const detected = detectFileType(req.file.buffer);
    if (!detected || !['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime)) {
      throw new ApiError(422, 'UNSUPPORTED_FILE_TYPE', 'Use a JPG, PNG, or WebP image.');
    }

    await run(
      `INSERT INTO admin_avatars (user_id, mime_type, image, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         mime_type = excluded.mime_type,
         image = excluded.image,
         updated_at = excluded.updated_at`,
      req.user.id, detected.mime, req.file.buffer, nowIso()
    );
    res.json({ user: userView(await findUser(req.user.id)) });
  })
);

authRouter.delete('/avatar', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  await run('DELETE FROM admin_avatars WHERE user_id = ?', req.user.id);
  res.json({ user: userView(await findUser(req.user.id)) });
}));
