// How a link looks when it is sent on WhatsApp, Facebook and the like. Those
// apps do not run the website; they only read the tags in the page's HTML.

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Text typed in the CMS, on one line and without its bold/italic marks. */
const oneLine = (text) => String(text ?? "").replace(/\*\*|~~|__/g, "").replace(/\s+/g, " ").trim();

const shorten = (text, max) => (text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, "")}…`);

const longDate = (date) =>
  date ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";

/** The wording used until the studio writes its own. Only what is public anyway. */
export function defaultShare(g) {
  const names = [g.partnerOne, g.partnerTwo].filter(Boolean).join(" & ");
  const facts = [longDate(g.date), g.visibility !== "private" && oneLine(g.venue)].filter(Boolean).join(" · ");
  return { title: `${names}’s Wedding`, text: shorten([facts, oneLine(g.intro)].filter(Boolean).join(" — "), 180) };
}

export function shareWords(g) {
  const usual = defaultShare(g);
  return { title: oneLine(g.shareTitle) || usual.title, text: oneLine(g.shareText) || usual.text };
}

/** index.html with its preview tags replaced. `image` is optional. */
export function withShareTags(html, { title, text, url, image }) {
  const values = {
    description: text,
    "og:title": title,
    "og:description": text,
    "og:url": url,
    ...(image && { "og:image": image.url, "twitter:image": image.url }),
  };
  let page = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`);
  for (const [name, value] of Object.entries(values)) {
    page = page.replace(
      new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*(")`),
      (whole, before, after) => before + escape(value) + after,
    );
  }
  const extra = ['<meta property="og:site_name" content="Studio50">', '<meta property="og:image:type" content="image/jpeg">'];
  if (image?.exact) extra.push('<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">');
  return page.replace("</head>", () => `  ${(image ? extra : extra.slice(0, 1)).join("\n  ")}\n</head>`);
}
