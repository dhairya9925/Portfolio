import DOMPurify from "dompurify";
import { marked } from "marked";

/**
 * Renders Markdown or HTML content into sanitized HTML.
 * Supports existing HTML migrated from FastAPI as well as Markdown
 * authored in Strapi's default richtext field.
 */
export function renderSafeRichText(input: string): string {
  if (!input) return "";
  const parsed = marked.parse(input, { async: false, breaks: true });
  return DOMPurify.sanitize(typeof parsed === "string" ? parsed : "");
}

