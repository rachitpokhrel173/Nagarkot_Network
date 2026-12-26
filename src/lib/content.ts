import "server-only";
import sanitizeHtml from "sanitize-html";
import { withPhotoCopies } from "@/lib/photo";

// Article HTML from the rich-text editor is sanitised on save AND on render, so a compromised
// account or a direct database write cannot inject scripts into the public site.

const YOUTUBE_EMBED = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[\w-]+/;

export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "blockquote", "ul", "ol", "li", "a",
      "figure", "figcaption", "img", "table", "thead", "tbody", "tr", "th", "td", "hr", "iframe", "div", "span",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      iframe: ["src", "width", "height", "allowfullscreen", "frameborder", "allow", "title"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
      div: ["data-youtube-video"],
      p: ["style"],
      h2: ["style"],
      h3: ["style"],
      h4: ["style"],
    },
    allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/] } },
    allowedSchemes: ["https", "http", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"] },
    allowedIframeHostnames: ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "youtube-nocookie.com"],
    exclusiveFilter: (frame) => frame.tag === "iframe" && !YOUTUBE_EMBED.test(frame.attribs.src ?? ""),
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "#";
        const external = /^https?:\/\//.test(href) && !/^https?:\/\/(www\.)?nagarkotnetwork\.com/.test(href);
        const out: Record<string, string> = external ? { href, target: "_blank", rel: "noopener noreferrer nofollow" } : { href };
        return { tagName, attribs: out };
      },
      iframe: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, src: (attribs.src ?? "").replace("youtube.com/embed", "youtube-nocookie.com/embed"), loading: "lazy", allowfullscreen: "true", title: attribs.title ?? "Video" },
      }),
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy", decoding: "async" } }),
    },
  });
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Article body as safe HTML, for both legacy plain-text articles and new rich-text ones */
export function articleHtml(n: { content: string; content_format: "text" | "html" }): string {
  if (n.content_format === "html") return withPhotoCopies(sanitizeArticleHtml(n.content));
  return n.content
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
}

/** Split article HTML after roughly the middle paragraph, for the in-article ad slot */
export function splitForAd(html: string): [string, string] {
  const parts = html.split(/(?<=<\/p>)/);
  if (parts.length < 4) return [html, ""];
  const mid = Math.ceil(parts.length / 2);
  return [parts.slice(0, mid).join(""), parts.slice(mid).join("")];
}
