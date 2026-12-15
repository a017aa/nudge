import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

process.env.DATABASE_URL = 'file::memory:?cache=shared';
process.env.JWT_SECRET = 'test-jwt-secret-with-at-least-32-characters';
process.env.CREDENTIALS_KEY = 'test-credentials-key-with-32-characters';
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin123!';
process.env.VERIFY_TOKEN = 'test-verify-token';
process.env.WHATSAPP_NUMBER = '+994 50 111 22 33';
process.env.WHATSAPP_TOKEN = '';
process.env.WHATSAPP_PHONE_NUMBER_ID = '';
process.env.WHATSAPP_TEMPLATE_NAME = '';
process.env.SEED_ON_START = 'false';
process.env.NODE_ENV = 'test';

const { ensureSeed } = await import('../server/seed.js');
const { createApp } = await import('../server/app.js');
const { all, closeDb, get, run } = await import('../server/db.js');

let server;
let baseUrl;
let adminToken;
let memberToken;
let memberId;

async function request(pathname, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function login(email, password) {
  const { response, data } = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password }
  });
  assert.equal(response.status, 200, data?.error?.message);
  return data;
}

before(async () => {
  await ensureSeed({ reset: true, quiet: true });
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  adminToken = (await login('admin@test.local', 'Admin123!')).token;
});

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  closeDb();
});

test('health, security headers and auth are in place', async () => {
  const health = await request('/api/health');
  assert.equal(health.response.status, 200);

  const page = await fetch(`${baseUrl}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(page.headers.get('x-frame-options'), 'SAMEORIGIN');

  const denied = await request('/api/users');
  assert.equal(denied.response.status, 401);

  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.local', password: 'wrong-password' }
  });
  assert.equal(badLogin.response.status, 401);
});

test('WhatsApp webhook completes the Meta handshake and accepts events', async () => {
  const challenge = await fetch(
    `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=challenge-123`
  );
  assert.equal(challenge.status, 200);
  assert.equal(await challenge.text(), 'challenge-123');

  const denied = await fetch(
    `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=challenge-123`
  );
  assert.equal(denied.status, 403);

  const event = await fetch(`${baseUrl}/api/webhooks/whatsapp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ object: 'whatsapp_business_account', entry: [] })
  });
  assert.equal(event.status, 200);
  assert.equal(await event.text(), 'EVENT_RECEIVED');
});

test('seed creates exactly 8 empty plans and 6 payment methods', async () => {
  const plans = await request('/api/plans', { token: adminToken });
  assert.equal(plans.response.status, 200);
  assert.equal(plans.data.plans.length, 8);
  assert.ok(plans.data.plans.every((plan) => plan.memberCount === 0));

  const methods = await request('/api/payment-methods', { token: adminToken });
  assert.equal(methods.response.status, 200);
  assert.equal(methods.data.paymentMethods.length, 6);
  assert.deepEqual(
    methods.data.paymentMethods.map((method) => method.label),
    ['M10', 'Kapital Bank · Card 1', 'Kapital Bank · Card 2', 'ABB · Card 1', 'ABB · Card 2', 'Leobank']
  );
});

test('admin config exposes the wa.me number as digits', async () => {
  const { response, data } = await request('/api/config', { token: adminToken });
  assert.equal(response.status, 200);
  assert.equal(data.whatsappNumber, '994501112233');
});

test('manager credentials are encrypted in the database and readable by admin', async () => {
  const { response, data } = await request('/api/plans/1', {
    method: 'PATCH',
    token: adminToken,
    body: { name: 'Family One', managerEmail: 'manager@spotify.test', managerPassword: 'ManagerPass123' }
  });
  assert.equal(response.status, 200);
  assert.equal(data.plan.managerEmail, 'manager@spotify.test');
  assert.equal(data.plan.managerPassword, 'ManagerPass123');

  const stored = await get('SELECT manager_password_enc FROM plans WHERE id = 1');
  assert.match(stored.manager_password_enc, /^v1:/);
  assert.ok(!stored.manager_password_enc.includes('ManagerPass123'));
});

test('admin creates a member who can sign in and sees only their own plan', async () => {
  const created = await request('/api/users', {
    method: 'POST',
    token: adminToken,
    body: {
      fullName: 'Member One',
      email: 'member.one@example.com',
      phone: '+994501112244',
      password: 'Member123!',
      planId: 1
    }
  });
  assert.equal(created.response.status, 201, created.data?.error?.message);
  memberId = created.data.user.id;

  const session = await login('member.one@example.com', 'Member123!');
  memberToken = session.token;
  assert.equal(session.user.role, 'member');

  const me = await request('/api/dashboard/me', { token: memberToken });
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.email, 'member.one@example.com');
  assert.equal(me.data.plan.name, 'Family One');
  assert.equal(me.data.plan.memberCount, 1);
  assert.ok(!JSON.stringify(me.data).toLowerCase().includes('managerpassword'));

  const forbiddenUsers = await request('/api/users', { token: memberToken });
  assert.equal(forbiddenUsers.response.status, 403);
  const methodsForMember = await request('/api/payment-methods', { token: memberToken });
  assert.equal(methodsForMember.response.status, 200);
  assert.equal(typeof methodsForMember.data.paymentMethods[0].details, 'string');
  const forbiddenAnalytics = await request('/api/dashboard/analytics', { token: memberToken });
  assert.equal(forbiddenAnalytics.response.status, 403);
  const forbiddenConfig = await request('/api/config', { token: memberToken });
  assert.equal(forbiddenConfig.response.status, 403);
});

test('admin can upload and remove a profile picture', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const form = new FormData();
  form.append('avatar', new Blob([png], { type: 'image/png' }), 'avatar.png');

  const uploaded = await fetch(`${baseUrl}/api/auth/avatar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: form
  });
  const uploadedData = await uploaded.json();
  assert.equal(uploaded.status, 200, uploadedData?.error?.message);
  assert.match(uploadedData.user.avatarDataUrl, /^data:image\/png;base64,/);

  const me = await request('/api/auth/me', { token: adminToken });
  assert.equal(me.data.user.avatarDataUrl, uploadedData.user.avatarDataUrl);

  const memberForm = new FormData();
  memberForm.append('avatar', new Blob([png], { type: 'image/png' }), 'avatar.png');
  const forbidden = await fetch(`${baseUrl}/api/auth/avatar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: memberForm
  });
  assert.equal(forbidden.status, 403);

  const removed = await request('/api/auth/avatar', { method: 'DELETE', token: adminToken });
  assert.equal(removed.response.status, 200);
  assert.equal(removed.data.user.avatarDataUrl, null);
});

test('payment method details are editable and encrypted at rest', async () => {
  const { response, data } = await request('/api/payment-methods/1', {
    method: 'PATCH',
    token: adminToken,
    body: { details: 'M10 number: 050 111 22 33' }
  });
  assert.equal(response.status, 200);
  assert.equal(data.paymentMethod.details, 'M10 number: 050 111 22 33');

  const stored = await get('SELECT details_enc FROM payment_methods WHERE id = 1');
  assert.match(stored.details_enc, /^v1:/);
  assert.ok(!stored.details_enc.includes('111 22 33'));

  const memberView = await request('/api/payment-methods', { token: memberToken });
  assert.equal(memberView.response.status, 200);
  assert.equal(memberView.data.paymentMethods.find((method) => method.id === 1).details, 'M10 number: 050 111 22 33');
});

test('payment method changes are streamed to members in realtime', async () => {
  const controller = new AbortController();
  const response = await fetch(`${baseUrl}/api/events`, {
    headers: { Authorization: `Bearer ${memberToken}` },
    signal: controller.signal
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/event-stream/);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const waitForMethodEvent = async () => {
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const timeout = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('SSE timeout')), Math.max(1, deadline - Date.now()));
      });
      const result = await Promise.race([reader.read(), timeout]);
      if (result.done) return false;
      buffer += decoder.decode(result.value, { stream: true });
      if (buffer.includes('event: payment-methods')) return true;
    }
    return false;
  };

  const waiting = waitForMethodEvent();
  await new Promise((resolve) => setTimeout(resolve, 100));
  const updated = await request('/api/payment-methods/2', {
    method: 'PATCH',
    token: adminToken,
    body: { details: 'Technical issue — use Card 2.' }
  });
  assert.equal(updated.response.status, 200);
  assert.equal(await waiting, true);

  controller.abort();
  await reader.cancel().catch(() => {});
});

test('member uploads a receipt, admin reviews it, and access is protected', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const form = new FormData();
  form.append('methodId', '1');
  form.append('note', 'Paid by transfer');
  form.append('receipt', new Blob([png], { type: 'image/png' }), 'receipt.png');

  const upload = await fetch(`${baseUrl}/api/payments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: form
  });
  const uploaded = await upload.json();
  assert.equal(upload.status, 201, uploaded?.error?.message);
  const paymentId = uploaded.payment.id;
  assert.equal(uploaded.payment.status, 'pending');
  assert.equal(uploaded.payment.method, 'M10');

  const mine = await request('/api/payments', { token: memberToken });
  assert.equal(mine.response.status, 200);
  assert.equal(mine.data.payments.length, 1);
  assert.equal(mine.data.payments[0].status, 'pending');

  const file = await fetch(`${baseUrl}/api/payments/${paymentId}/receipt`, {
    headers: { Authorization: `Bearer ${memberToken}` }
  });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('x-content-type-options'), 'nosniff');
  assert.ok((await file.arrayBuffer()).byteLength > 20);

  const unauthenticated = await fetch(`${baseUrl}/api/payments/${paymentId}/receipt`);
  assert.equal(unauthenticated.status, 401);

  const other = await request('/api/users', {
    method: 'POST',
    token: adminToken,
    body: {
      fullName: 'Other Member',
      email: 'other.member@example.com',
      phone: '+994551234567',
      password: 'Member123!',
      planId: 3
    }
  });
  assert.equal(other.response.status, 201, other.data?.error?.message);
  const otherToken = (await login('other.member@example.com', 'Member123!')).token;
  const forbidden = await fetch(`${baseUrl}/api/payments/${paymentId}/receipt`, {
    headers: { Authorization: `Bearer ${otherToken}` }
  });
  assert.equal(forbidden.status, 403);

  const adminList = await request('/api/payments', { token: adminToken });
  assert.equal(adminList.response.status, 200);
  assert.equal(adminList.data.pendingCount, 1);
  assert.equal(adminList.data.payments[0].member.email, 'member.one@example.com');

  const reviewed = await request(`/api/payments/${paymentId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved', adminNote: 'Verified in bank app.' }
  });
  assert.equal(reviewed.response.status, 200);
  assert.equal(reviewed.data.payment.status, 'approved');

  const mineAfter = await request('/api/payments', { token: memberToken });
  assert.equal(mineAfter.data.payments[0].status, 'approved');
  assert.equal(mineAfter.data.payments[0].adminNote, 'Verified in bank app.');

  const rejected = await request(`/api/payments/${paymentId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'rejected', adminNote: 'Receipt does not match.' }
  });
  assert.equal(rejected.response.status, 200);
  assert.equal(rejected.data.payment.status, 'rejected');

  const badFile = new FormData();
  badFile.append('methodId', '1');
  badFile.append('receipt', new Blob(['not a receipt'], { type: 'text/plain' }), 'note.txt');
  const rejectedUpload = await fetch(`${baseUrl}/api/payments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: badFile
  });
  assert.equal(rejectedUpload.status, 422);
});

test('admin can preview and simulate payment reminders', async () => {
  const queue = await request('/api/reminders/queue?lang=az', { token: adminToken });
  assert.equal(queue.response.status, 200);
  assert.ok(queue.data.count > 0);
  assert.equal(queue.data.provider.mode, 'simulation');
  assert.match(queue.data.preview, /Nudge/);

  const planQueue = await request('/api/reminders/queue?lang=az&planId=1', { token: adminToken });
  assert.equal(planQueue.response.status, 200);
  assert.equal(planQueue.data.planId, 1);
  assert.ok(planQueue.data.members.every((member) => member.planName === 'Family One'));

  const forbidden = await request('/api/reminders/queue', { token: memberToken });
  assert.equal(forbidden.response.status, 403);

  const sent = await request('/api/reminders/send', {
    method: 'POST',
    token: adminToken,
    body: { lang: 'az' }
  });
  assert.equal(sent.response.status, 200);
  assert.equal(sent.data.total, queue.data.count);
  assert.equal(sent.data.simulated, queue.data.count);
  assert.equal(sent.data.sent, 0);
  assert.equal(sent.data.failed, 0);
  assert.ok(Number((await get('SELECT COUNT(*) AS count FROM reminder_logs')).count) >= queue.data.count);
});

test('a family plan can never receive a seventh member', async () => {
  for (let index = 2; index <= 7; index += 1) {
    const { response, data } = await request('/api/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: `Member ${index}`,
        email: `member.${index}@example.com`,
        phone: `+99455${2000000 + index}`,
        password: 'Member123!',
        planId: 2
      }
    });
    assert.equal(response.status, 201, data?.error?.message);
  }

  const overflow = await request('/api/users', {
    method: 'POST',
    token: adminToken,
    body: {
      fullName: 'Member Eight',
      email: 'member.eight@example.com',
      phone: '+994501112299',
      password: 'Member123!',
      planId: 2
    }
  });
  assert.equal(overflow.response.status, 409);
  assert.equal(overflow.data.error.code, 'PLAN_FULL');
});

test('moving a member into a full plan is rejected', async () => {
  const { response, data } = await request(`/api/users/${memberId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { planId: 2 }
  });
  assert.equal(response.status, 409);
  assert.equal(data.error.code, 'PLAN_FULL');
});

test('admin can delete a member and the seat is released', async () => {
  const beforeCount = (await request('/api/users', { token: adminToken })).data.users.length;
  const deleted = await request(`/api/users/${memberId}`, { method: 'DELETE', token: adminToken });
  assert.equal(deleted.response.status, 204);

  const afterList = await request('/api/users', { token: adminToken });
  assert.equal(afterList.data.users.length, beforeCount - 1);

  const failedLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'member.one@example.com', password: 'Member123!' }
  });
  assert.equal(failedLogin.response.status, 401);
});

test('the total member limit is 47 and is enforced by the API and database', async () => {
  let total = Number((await get("SELECT COUNT(*) AS count FROM users WHERE role = 'member'")).count);
  const plans = await all(
    "SELECT p.id, COUNT(u.id) AS count FROM plans p LEFT JOIN users u ON u.plan_id = p.id AND u.role = 'member' GROUP BY p.id"
  );
  let index = 0;
  while (total < 47) {
    const plan = plans.find((item) => Number(item.count) < 6);
    assert.ok(plan, 'There must be an available seat while below 47 members.');
    await run(
      `INSERT INTO users (full_name, email, phone, password_hash, role, plan_id, created_at, updated_at)
       VALUES (?, ?, ?, 'not-a-login-hash', 'member', ?, ?, ?)`,
      `Capacity ${index}`, `capacity.${index}@example.com`,
      `+99456${String(3000000 + index).slice(-7)}`, plan.id, new Date().toISOString(), new Date().toISOString()
    );
    plan.count = Number(plan.count) + 1;
    total += 1;
    index += 1;
  }
  assert.equal(total, 47);

  const overflow = await request('/api/users', {
    method: 'POST',
    token: adminToken,
    body: {
      fullName: 'One Too Many',
      email: 'one.too.many@example.com',
      phone: '+994569999999',
      password: 'Member123!',
      planId: 1
    }
  });
  assert.equal(overflow.response.status, 409);
  assert.equal(overflow.data.error.code, 'MEMBER_LIMIT');

  const freePlan = (await all(
    "SELECT p.id FROM plans p LEFT JOIN users u ON u.plan_id = p.id AND u.role = 'member' WHERE p.id IS NOT NULL GROUP BY p.id HAVING COUNT(u.id) < 6 LIMIT 1"
  ))[0];
  await assert.rejects(() => run(
    `INSERT INTO users (full_name, email, phone, password_hash, role, plan_id, created_at, updated_at)
     VALUES ('DB Overflow', 'db.overflow@example.com', '+994569999998', 'x', 'member', ?, ?, ?)`,
    freePlan.id, new Date().toISOString(), new Date().toISOString()
  ), /MEMBER_LIMIT/);
});

test('admin can update their own profile and password', async () => {
  const updated = await request('/api/auth/profile', {
    method: 'PATCH',
    token: adminToken,
    body: {
      fullName: 'Admin Updated',
      email: 'admin.updated@test.local',
      phone: '+994551112233',
      currentPassword: 'Admin123!',
      newPassword: 'NewAdmin123!'
    }
  });
  assert.equal(updated.response.status, 200, updated.data?.error?.message);
  assert.equal(updated.data.user.fullName, 'Admin Updated');
  assert.equal(updated.data.user.email, 'admin.updated@test.local');
  assert.ok(updated.data.token);

  const oldLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.local', password: 'Admin123!' }
  });
  assert.equal(oldLogin.response.status, 401);

  const session = await login('admin.updated@test.local', 'NewAdmin123!');
  const me = await request('/api/auth/me', { token: session.token });
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.phone, '+994551112233');
});
