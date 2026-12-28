import { factories } from '@strapi/strapi';
import { extractClientIp, lookupIpLocation, parseUserAgent } from '../../../utils/geo';
import { sendEmailNotification } from '../../../utils/mailer';

const recentVisitsByIp = new Map<string, number>();

function getDedupWindowMs(): number {
  const minutes = Number(process.env.VISIT_DEDUP_MINUTES ?? '30');
  if (!Number.isFinite(minutes) || minutes < 0) return 30 * 60 * 1000;
  return minutes * 60 * 1000;
}

function sanitizeString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

export default factories.createCoreController('api::visit.visit', ({ strapi }) => ({
  async create(ctx) {
    const body = (ctx.request.body as { data?: Record<string, unknown> } | undefined)?.data || {};
    const path = sanitizeString(body.path, 500) || '/';
    const referrer =
      sanitizeString(body.referrer, 500) ||
      sanitizeString(ctx.request.headers.referer, 500);
    const userAgent = sanitizeString(ctx.request.headers['user-agent'], 1000);

    const ip = extractClientIp(
      ctx.request.headers as Record<string, string | string[] | undefined>,
      ctx.request.ip
    );

    const dedupMs = getDedupWindowMs();
    const now = Date.now();
    if (dedupMs > 0) {
      const lastSeen = recentVisitsByIp.get(ip);
      if (lastSeen && now - lastSeen < dedupMs) {
        ctx.status = 200;
        ctx.body = { ok: true, recorded: false, reason: 'deduplicated' };
        return;
      }

      // Periodically prune stale map entries to avoid unbounded memory growth
      if (recentVisitsByIp.size > 2000) {
        for (const [key, ts] of recentVisitsByIp.entries()) {
          if (now - ts >= dedupMs) recentVisitsByIp.delete(key);
        }
      }
      recentVisitsByIp.set(ip, now);
    }

    const [geo, parsedUa] = await Promise.all([
      lookupIpLocation(ip),
      Promise.resolve(parseUserAgent(userAgent || undefined)),
    ]);

    const record = await strapi.documents('api::visit.visit').create({
      data: {
        ip,
        city: geo.city || null,
        region: geo.region || null,
        country: geo.country || null,
        country_code: geo.country_code || null,
        isp: geo.isp || null,
        latitude: geo.latitude ?? null,
        longitude: geo.longitude ?? null,
        timezone: geo.timezone || null,
        path,
        referrer,
        user_agent: userAgent,
        device_type: parsedUa.device_type,
        browser: parsedUa.browser,
        os: parsedUa.os,
        visited_at: new Date(now).toISOString(),
      },
    });

    const notifyEnabled = process.env.NOTIFY_ON_VISIT === 'true';
    const notifyBots = process.env.NOTIFY_ON_BOT_VISIT === 'true';
    if (notifyEnabled && (parsedUa.device_type !== 'Bot' || notifyBots)) {
      const locationParts = [geo.city, geo.region, geo.country].filter(Boolean);
      const locationText = locationParts.length > 0 ? locationParts.join(', ') : 'Unknown location';

      void sendEmailNotification(strapi.log, {
        subject: `Portfolio Visit from ${locationText}`,
        text: [
          `Time: ${new Date(now).toISOString()}`,
          `IP: ${ip}`,
          `Approx Location: ${locationText}`,
          geo.isp ? `ISP: ${geo.isp}` : null,
          geo.timezone ? `Timezone: ${geo.timezone}` : null,
          `Page: ${path}`,
          referrer ? `Referrer: ${referrer}` : null,
          `Device: ${parsedUa.device_type} · ${parsedUa.browser} on ${parsedUa.os}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });
    }

    ctx.status = 201;
    ctx.body = { ok: true, recorded: true, id: record.id };
  },
}));

