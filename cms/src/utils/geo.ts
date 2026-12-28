export interface GeoLocation {
  city?: string | null;
  region?: string | null;
  country?: string | null;
  country_code?: string | null;
  isp?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  timezone?: string | null;
}

export interface ParsedUserAgent {
  device_type: 'Desktop' | 'Mobile' | 'Tablet' | 'Bot' | 'Unknown';
  browser: string;
  os: string;
}

export function normalizeIp(raw: string | undefined | null): string {
  if (!raw) return 'unknown';
  let ip = raw.trim();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip || 'unknown';
}

export function extractClientIp(
  headers: Record<string, string | string[] | undefined>,
  fallbackIp?: string
): string {
  const cfIp = headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return normalizeIp(cfIp);
  }

  const xff = headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return normalizeIp(xff.split(',')[0]);
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return normalizeIp(xff[0].split(',')[0]);
  }

  const realIp = headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return normalizeIp(realIp);
  }

  return normalizeIp(fallbackIp);
}

export function isPrivateIp(ip: string): boolean {
  if (!ip || ip === 'unknown' || ip === 'localhost' || ip === '::1') return true;
  if (ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.')) return true;
  if (ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  return false;
}

export async function lookupIpLocation(ip: string): Promise<GeoLocation> {
  if (isPrivateIp(ip)) {
    return {
      city: 'Local',
      region: null,
      country: 'Local Network',
      country_code: null,
      isp: null,
      latitude: null,
      longitude: null,
      timezone: null,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      success?: boolean;
      city?: string;
      region?: string;
      country?: string;
      country_code?: string;
      latitude?: number;
      longitude?: number;
      connection?: { isp?: string; org?: string };
      timezone?: { id?: string };
    };
    if (data.success === false) return {};

    return {
      city: data.city || null,
      region: data.region || null,
      country: data.country || null,
      country_code: data.country_code || null,
      isp: data.connection?.isp || data.connection?.org || null,
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
      timezone: data.timezone?.id || null,
    };
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}

export function parseUserAgent(uaRaw: string | undefined): ParsedUserAgent {
  const ua = uaRaw || '';
  if (!ua) {
    return { device_type: 'Unknown', browser: 'Unknown', os: 'Unknown' };
  }

  let device_type: ParsedUserAgent['device_type'] = 'Desktop';
  if (/bot|crawl|spider|slurp|facebookexternalhit|preview|curl|wget|python-requests/i.test(ua)) {
    device_type = 'Bot';
  } else if (/ipad|tablet|playbook|silk/i.test(ua)) {
    device_type = 'Tablet';
  } else if (/mobi|android|iphone|ipod|blackberry|opera mini|iemobile/i.test(ua)) {
    device_type = 'Mobile';
  }

  let browser = 'Unknown';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  else if (/curl/i.test(ua)) browser = 'curl';

  let os = 'Unknown';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return { device_type, browser, os };
}

