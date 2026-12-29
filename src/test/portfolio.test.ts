import { describe, it, expect } from "vitest";
import { extractClientIp, isPrivateIp, parseUserAgent } from "@/lib/geo";
import { renderSafeRichText } from "@/lib/richText";

describe("portfolio helpers", () => {
  it("extracts client IP safely from proxy headers", () => {
    const cf = new Headers({ "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8" });
    expect(extractClientIp(cf)).toBe("1.2.3.4");

    const xff = new Headers({ "x-forwarded-for": "::ffff:9.8.7.6, 10.0.0.1" });
    expect(extractClientIp(xff)).toBe("9.8.7.6");

    expect(extractClientIp(new Headers())).toBe("127.0.0.1");
  });

  it("detects private/local IPs", () => {
    expect(isPrivateIp("127.0.0.1")).toBe(true);
    expect(isPrivateIp("::1")).toBe(true);
    expect(isPrivateIp("192.168.1.5")).toBe(true);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });

  it("parses user-agent device, browser, and OS", () => {
    expect(parseUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/131.0")).toEqual({
      device_type: "Desktop",
      browser: "Chrome",
      os: "macOS",
    });
    expect(parseUserAgent("Googlebot/2.1").device_type).toBe("Bot");
  });

  it("renders markdown and HTML safely while stripping scripts", () => {
    expect(renderSafeRichText("**Bold** text")).toContain("<strong>Bold</strong>");
    const safe = renderSafeRichText('<p>Hi</p><script>alert("xss")</script>');
    expect(safe).toContain("<p>Hi</p>");
    expect(safe).not.toContain("<script>");
  });
});

