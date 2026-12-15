import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { get } from '../db.js';
import { ApiError } from '../utils/http.js';

const USER_SELECT = `
  SELECT u.*, p.name AS plan_name, a.mime_type AS avatar_mime, a.image AS avatar_data
  FROM users u
  LEFT JOIN plans p ON p.id = u.plan_id
  LEFT JOIN admin_avatars a ON a.user_id = u.id
`;

export function signToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, ver: user.token_version },
    config.jwt.secret,
    { algorithm: 'HS256', expiresIn: config.jwt.expiresIn }
  );
}

export async function findUser(id) {
  return get(`${USER_SELECT} WHERE u.id = ?`, id);
}

export async function requireAuth(req, _res, next) {
  try {
    const [scheme, token] = (req.get('authorization') || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'UNAUTHORIZED', 'Login required.');

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'UNAUTHORIZED', 'Session expired or invalid.');
    }

    const row = await findUser(Number(payload.sub));
    if (!row) throw new ApiError(401, 'UNAUTHORIZED', 'Account not found.');
    if (Number(payload.ver) !== Number(row.token_version)) {
      throw new ApiError(401, 'TOKEN_REVOKED', 'Session expired or invalid.');
    }

    req.userRow = row;
    req.user = {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      planId: row.plan_id,
      planName: row.plan_name
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') {
    next(new ApiError(403, 'FORBIDDEN', 'Admin access required.'));
    return;
  }
  next();
}
