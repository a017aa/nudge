import { decrypt } from '../crypto.js';

export function userView(row) {
  if (!row) return null;
  const avatarData = row.avatar_data ? Buffer.from(row.avatar_data).toString('base64') : '';
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    planId: row.plan_id,
    planName: row.plan_name ?? null,
    avatarDataUrl: row.avatar_mime && avatarData ? `data:${row.avatar_mime};base64,${avatarData}` : null
  };
}

export function planView(row, members = []) {
  return {
    id: row.id,
    name: row.name,
    managerEmail: row.manager_email || '',
    managerPassword: decrypt(row.manager_password_enc),
    memberCount: members.length,
    capacity: 6,
    members: members.map((member) => ({
      id: member.id,
      fullName: member.full_name,
      email: member.email,
      phone: member.phone
    }))
  };
}

export function paymentMethodView(row) {
  return {
    id: row.id,
    label: row.label,
    details: decrypt(row.details_enc)
  };
}
