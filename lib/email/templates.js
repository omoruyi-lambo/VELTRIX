import BRAND from '@/lib/brand';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":"&#39;", '"':'&quot;' }[char]));

function layout({ title, preheader = '', bodyHtml }) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
  <body style="margin:0;background:#F5F7FA;font-family:Arial,Helvetica,sans-serif;color:#172536">
  <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 12px">
  <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #E4E9F0;border-radius:12px;overflow:hidden">
  <tr><td style="background:#14283D;padding:22px 28px;color:#fff"><div style="font-size:22px;font-weight:700">SORELO</div></td></tr>
  <tr><td style="padding:32px 28px">${bodyHtml}</td></tr>
  <tr><td style="background:#263B50;padding:20px 28px;color:#fff;font-size:12px"><div style="font-weight:700;margin-bottom:6px">SORELO</div><div>Customer support: <a style="color:#fff" href="mailto:${BRAND.support}">${BRAND.support}</a></div>${appUrl ? `<div style="margin-top:6px"><a style="color:#fff" href="${escapeHtml(appUrl)}">Visit SORELO</a></div>` : ''}</td></tr>
  </table></td></tr></table></body></html>`;
}

export function welcomeTemplate({ name }) {
  const safeName = escapeHtml(name || 'Customer');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';
  const body = `<h1 style="font-size:24px;margin:0 0 12px;color:#14283D">Welcome to SORELO</h1><p style="line-height:1.6;color:#52657A">Hello ${safeName},</p><p style="line-height:1.6;color:#52657A">Your SORELO email address has been verified and your account is active.</p><table role="presentation" style="margin-top:22px"><tr><td style="background:#3B82A0;border-radius:8px"><a href="${escapeHtml(appUrl || '/dashboard')}" style="display:inline-block;padding:12px 18px;color:#fff;text-decoration:none;font-weight:700">Open my dashboard</a></td></tr></table>`;
  return layout({ title: 'Welcome to SORELO', preheader: 'Your SORELO account is active.', bodyHtml: body });
}

export function transactionTemplate({ name, title = 'Transaction update', reference, amount, currency, date, status, type, recipient }) {
  const rows = [
    ['Transaction reference', reference], ['Transaction type', type], ['Amount', amount ? `${currency || ''} ${amount}` : null],
    ['Date', date], ['Status', status], ['Recipient', recipient],
  ].filter(([, value]) => value != null && value !== '').map(([label, value]) => `<tr><td style="padding:9px 0;border-bottom:1px solid #EDF0F5;color:#52657A;width:45%">${escapeHtml(label)}</td><td style="padding:9px 0;border-bottom:1px solid #EDF0F5;color:#172536;text-align:right;font-weight:700">${escapeHtml(value)}</td></tr>`).join('');
  const body = `<h1 style="font-size:24px;margin:0 0 12px;color:#14283D">${escapeHtml(title)}</h1><p style="line-height:1.6;color:#52657A">Hello ${escapeHtml(name || 'Customer')},</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px;font-size:14px">${rows}</table><p style="margin-top:22px;color:#52657A;font-size:13px;line-height:1.6">If you did not authorize this activity, contact SORELO support immediately.</p>`;
  return layout({ title, preheader: `${title}${reference ? ` — ${reference}` : ''}`, bodyHtml: body });
}

export function securityTemplate({ name, title, message, date }) {
  const body = `<h1 style="font-size:24px;margin:0 0 12px;color:#14283D">${escapeHtml(title)}</h1><p style="line-height:1.6;color:#52657A">Hello ${escapeHtml(name || 'Customer')},</p><p style="line-height:1.6;color:#52657A">${escapeHtml(message)}</p>${date ? `<p style="font-size:13px;color:#52657A">Activity date: ${escapeHtml(date)}</p>` : ''}<p style="margin-top:20px;color:#52657A;font-size:13px">If this was not you, contact <a href="mailto:security@sorelo.com" style="color:#3B82A0">security@sorelo.com</a> immediately.</p>`;
  return layout({ title, preheader: title, bodyHtml: body });
}
