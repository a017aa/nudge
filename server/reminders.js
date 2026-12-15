import { config } from './config.js';
import { all } from './db.js';

const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  az: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'],
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
};

export function normalizeLocale(value) {
  return ['en', 'az', 'tr'].includes(value) ? value : 'en';
}

export function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function monthLabel(locale) {
  const now = new Date();
  return `${MONTHS[normalizeLocale(locale)][now.getUTCMonth()]} ${now.getUTCFullYear()}`;
}

export function buildReminder(_fullName, locale) {
  const month = monthLabel(locale);
  const texts = {
    en: `Hi! Please submit your Spotify Family payment receipt for ${month}. If you have already paid, please ignore this message. — Nudge`,
    az: `Salam! ${month} üçün Spotify Family ödəniş qəbzini yükləyin. Ödənişi artıq etmisinizsə, bu mesajı nəzərə almayın. — Nudge`,
    tr: `Merhaba! ${month} için Spotify Family ödeme makbuzunuzu yükleyin. Ödemenizi zaten yaptıysanız bu mesajı dikkate almayın. — Nudge`
  };
  return texts[normalizeLocale(locale)];
}

// Matches a Utility template with one body variable: {{1}} month and year.
export function templateParameters() {
  const templateLocale = normalizeLocale(
    String(config.whatsappCloud.templateLanguage || 'en').split(/[-_]/)[0]
  );
  return [monthLabel(templateLocale)];
}

export async function eligibleMembers(planId = null) {
  const planFilter = planId ? 'AND u.plan_id = ?' : '';
  const params = [`${currentMonth()}-%`];
  if (planId) params.push(planId);

  return all(
    `SELECT u.id, u.full_name, u.phone, p.name AS plan_name
     FROM users u
     LEFT JOIN plans p ON p.id = u.plan_id
     WHERE u.role = 'member'
       AND NOT EXISTS (
         SELECT 1 FROM payments pay
         WHERE pay.user_id = u.id AND pay.status = 'approved'
           AND pay.created_at LIKE ?
       )
       ${planFilter}
     ORDER BY u.full_name COLLATE NOCASE`,
    ...params
  );
}

export function providerStatus() {
  const { token, phoneNumberId, templateName } = config.whatsappCloud;
  const configured = Boolean(token && phoneNumberId);
  return {
    mode: configured ? 'live' : 'simulation',
    configured,
    templateConfigured: Boolean(templateName)
  };
}

export async function sendReminder(to, message, parameters = [message]) {
  const { token, phoneNumberId, apiVersion, templateName, templateLanguage } = config.whatsappCloud;
  if (!token || !phoneNumberId) {
    return {
      provider: 'simulation',
      status: 'simulated',
      messageId: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      error: null
    };
  }

  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: String(to).replace(/\D/g, ''),
        type: 'template',
        template: {
          name: templateName,
          language: { code: templateLanguage },
          components: [{
            type: 'body',
            parameters: parameters.map((value) => ({ type: 'text', text: String(value) }))
          }]
        }
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: String(to).replace(/\D/g, ''),
        type: 'text',
        text: { preview_url: false, body: message }
      };

  try {
    const response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        provider: 'meta',
        status: 'failed',
        messageId: null,
        error: data?.error?.message || `Meta API ${response.status}`
      };
    }
    return {
      provider: 'meta',
      status: 'sent',
      messageId: data?.messages?.[0]?.id || null,
      error: null
    };
  } catch (error) {
    return { provider: 'meta', status: 'failed', messageId: null, error: error.message };
  }
}
