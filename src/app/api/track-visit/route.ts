import { NextResponse } from "next/server";
import { getPayload } from "payload";
import config from "@payload-config";
import { extractClientIp, lookupIpLocation, parseUserAgent } from "@/lib/geo";
import { sendEmailNotification } from "@/lib/mailer";

const recentVisitsByIp = new Map<string, number>();

function getDedupWindowMs(): number {
  const minutes = Number(process.env.VISIT_DEDUP_MINUTES ?? "30");
  if (!Number.isFinite(minutes) || minutes < 0) return 30 * 60 * 1000;
  return minutes * 60 * 1000;
}

function sanitizeString(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    const json = await request.json();
    if (json && typeof json === "object") {
      body = json as Record<string, unknown>;
    }
  } catch {
    // Allow empty POST body gracefully
  }

  const path = sanitizeString(body.path, 500) || "/";
  const referrer =
    sanitizeString(body.referrer, 500) ||
    sanitizeString(request.headers.get("referer"), 500);
  const userAgent = sanitizeString(request.headers.get("user-agent"), 1000);
  const ip = extractClientIp(request.headers);

  const dedupMs = getDedupWindowMs();
  const now = Date.now();
  if (dedupMs > 0) {
    const lastSeen = recentVisitsByIp.get(ip);
    if (lastSeen && now - lastSeen < dedupMs) {
      return NextResponse.json(
        { ok: true, recorded: false, reason: "deduplicated" },
        { status: 200 }
      );
    }

    if (recentVisitsByIp.size > 2000) {
      for (const [key, ts] of recentVisitsByIp.entries()) {
        if (now - ts >= dedupMs) recentVisitsByIp.delete(key);
      }
    }
    recentVisitsByIp.set(ip, now);
  }

  try {
    const [geo, parsedUa] = await Promise.all([
      lookupIpLocation(ip),
      Promise.resolve(parseUserAgent(userAgent)),
    ]);

    const payload = await getPayload({ config });
    const record = await payload.create({
      collection: "visits",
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
      overrideAccess: true,
    });

    const notifyEnabled = process.env.NOTIFY_ON_VISIT === "true";
    const notifyBots = process.env.NOTIFY_ON_BOT_VISIT === "true";
    if (notifyEnabled && (parsedUa.device_type !== "Bot" || notifyBots)) {
      const locationParts = [geo.city, geo.region, geo.country].filter(Boolean);
      const locationText =
        locationParts.length > 0 ? locationParts.join(", ") : "Unknown location";

      void sendEmailNotification({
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
          .join("\n"),
      });
    }

    return NextResponse.json({ ok: true, recorded: true, id: record.id }, { status: 201 });
  } catch (err) {
    console.error("[api/track-visit] Failed to record visit:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

