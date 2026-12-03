/** Salesforce link check. Must be https and on a salesforce.com or force.com host. */
export function validateSalesforceUrl(url) {
  if (!url) return { ok: false, message: 'No Salesforce URL' };
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, message: 'Not a valid URL' };
  }
  const isSalesforceHost = parsed.hostname.includes('salesforce.com') || parsed.hostname.endsWith('force.com');
  if (parsed.protocol !== 'https:' || !isSalesforceHost) {
    return { ok: false, message: 'Not an https Salesforce link' };
  }
  return { ok: true, message: 'OK' };
}

export function formatUsd(value) {
  if (value === null || value === undefined || value === '') return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value));
}

const escapeCsv = (v) => {
  const s = v === null || v === undefined ? '' : Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** columns: [{ label, key }] or [{ label, value: fn }] */
export function toCsv(rows, columns) {
  const header = columns.map((c) => escapeCsv(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => escapeCsv(typeof c.value === 'function' ? c.value(r) : r[c.key])).join(','));
  return [header, ...body].join('\n');
}
