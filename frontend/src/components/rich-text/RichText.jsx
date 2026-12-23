const ALLOWED = new Set([
  "P", "DIV", "BR", "B", "STRONG", "I", "EM", "U",
  "S", "STRIKE", "DEL", "CODE", "A", "HR",
  "H2", "H3", "H6", "UL", "OL", "LI",
]);

const DROP = new Set(["SCRIPT", "STYLE", "TEMPLATE", "IFRAME", "OBJECT", "SVG"]);

const escape = (text) =>
  text.replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

function safeHref(value = "") {
  const href = value.trim();

  if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) return href;

  return "";
}

function clean(node) {
  if (node.nodeType === 3) return escape(node.textContent);

  if (node.nodeType !== 1 || DROP.has(node.tagName)) return "";

  const inner = [...node.childNodes].map(clean).join("");
  const tag = node.tagName.toLowerCase();

  if (!ALLOWED.has(node.tagName)) return inner;

  if (tag === "br" || tag === "hr") return `<${tag}>`;

  if (tag === "a") {
    const href = safeHref(node.getAttribute("href"));
    return href
      ? `<a href="${escape(href)}">${inner}</a>`
      : inner;
  }

  return `<${tag}>${inner}</${tag}>`;
}

export function sanitize(value = "") {
  if (!/<\/?(p|div|br|b|strong|i|em|u|s|strike|del|code|a|hr|h[236]|ul|ol|li)\b[^>]*>/i.test(value)) {
    return escape(value).replace(/\n/g, "<br>");
  }

  return [...new DOMParser().parseFromString(value, "text/html").body.childNodes]
    .map(clean)
    .join("");
}

export const toPlain = (value = "") =>
  (new DOMParser()
    .parseFromString(sanitize(value), "text/html")
    .body.textContent || "")
    .replace(/\s+/g, " ")
    .trim();

export const RICH_STYLES =
  "break-words [&_p]:mb-2 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:mb-1 [&_h3]:text-base [&_h3]:font-bold [&_h6]:text-xs [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_code]:rounded [&_code]:bg-[var(--erander-surface-muted)] [&_code]:px-1 [&_code]:font-mono [&_hr]:my-3 [&_hr]:border-[var(--erander-border)] [&_a]:text-[var(--erander-brand)] [&_a]:underline";

export default function RichText({ html, className = "" }) {
  return (
    <div
      className={`${RICH_STYLES} ${className}`}
      dangerouslySetInnerHTML={{ __html: sanitize(html) }}
    />
  );
}