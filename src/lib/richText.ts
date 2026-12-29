import DOMPurify from "isomorphic-dompurify";
import { marked } from "marked";

/**
 * Renders Markdown or HTML content into sanitized HTML safely
 * in both Next.js Server Components (SSR) and the browser.
 */
export function renderSafeRichText(input: string): string {
  if (!input) return "";
  const parsed = marked.parse(input, { async: false, breaks: true });
  return DOMPurify.sanitize(typeof parsed === "string" ? parsed : "");
}
