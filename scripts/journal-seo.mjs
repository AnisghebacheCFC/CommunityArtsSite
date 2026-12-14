const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const topicTests = [
  /collage/i,
  /\bdyes?\b|cabbage|turmeric|onion|walnut/i,
  /fern|botanical|monoprint|printmaking|\bleaves?\b|\bplants?\b/i,
  /\btower\b/i,
  /\bvoid\b/i,
  /unreal/i,
];

const siteHost = (value) =>
  String(value ?? "").replace(/https?:\/\/www\.communityarts\.org\.uk/gi, "https://communityarts.org.uk");

const isSubheading = (text) => {
  const value = text.replace(/\s+/g, " ").trim();
  if (!value || value.length > 120) return false;
  if (/^\d|[|]/.test(value)) return false;
  if (/\b(?:19|20)\d{2}\b/.test(value) && /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(value)) {
    return false;
  }
  return true;
};

const demoteBodyHeadings = (html) =>
  html.replace(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi, (match, attrs, inner) => {
    const text = inner
      .replace(/<br\s*\/?>/gi, "")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) return "";
    return `<h2 class="entry-display"${attrs}>${inner}</h2>`;
  });

const promoteSubheadings = (html) =>
  html.replace(
    /<p\b[^>]*>\s*(?:<span\b[^>]*>\s*)?<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>\s*(?:<\/span>\s*)?<\/p>/gi,
    (match, _tag, inner) => {
      if (/<[a-z]/i.test(inner)) return match;
      const text = inner.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      if (!isSubheading(text)) return match;
      return `<h2 class="entry-subhead">${text}</h2>`;
    },
  );

const linkifyText = (text) =>
  text.replace(/https?:\/\/[^\s<>"']+/g, (url) => {
    const trimmed = url.replace(/[)\].,;:!?]+$/g, "");
    const trailing = url.slice(trimmed.length);
    const href = siteHost(trimmed);
    return `<a href="${escapeHtml(href)}">${escapeHtml(siteHost(trimmed))}</a>${trailing}`;
  });

const anchorDepth = (tag, depth) => {
  if (/^<a\b/i.test(tag) && !/\/>$/.test(tag)) return depth + 1;
  if (/^<\/a>/i.test(tag)) return Math.max(0, depth - 1);
  return depth;
};

const mapOutsideAnchors = (html, transform) => {
  let depth = 0;
  return String(html).replace(/(<[^>]+>)|([^<]+)/g, (match, tag, text) => {
    if (tag) {
      depth = anchorDepth(tag, depth);
      return tag;
    }
    return depth ? text : transform(text);
  });
};

const partnerVenues = [
  ["UAL’s Community Exchanges", "https://www.arts.ac.uk/colleges/camberwell-college-of-arts/partnerships-knowledge-exchange/community-exchanges"],
  ["UAL's Community Exchanges", "https://www.arts.ac.uk/colleges/camberwell-college-of-arts/partnerships-knowledge-exchange/community-exchanges"],
  ["UAL Community Exchanges", "https://www.arts.ac.uk/colleges/camberwell-college-of-arts/partnerships-knowledge-exchange/community-exchanges"],
  ["Camberwell College of Arts", "https://www.arts.ac.uk/colleges/camberwell-college-of-arts"],
  ["Two Temple Place", "https://twotempleplace.org/"],
  ["Walworth Living Room", "https://www.walworthlivingroom.org/"],
  ["Hypha Studios", "https://hyphastudios.com/"],
  ["Trinity Centre", "https://www.trinitycollegecentre.org/"],
  ["Barbican Conservatory", "https://www.barbican.org.uk/visit/conservatory"],
  ["PlantSocieTree", "https://www.plantsocietree.com/"],
  ["Societree", "https://www.plantsocietree.com/"],
  ["Walworth Garden", "https://walworthgarden.org.uk/"],
  ["Bird & Blend Tea Co.", "https://www.birdandblendtea.com/"],
  ["Bird &amp; Blend Tea Co.", "https://www.birdandblendtea.com/"],
  ["Draper Hall", "https://www.drapertogether.org/"],
];

const partnerPattern = new RegExp(
  partnerVenues.map(([name]) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
  "g",
);

const linkPartnerText = (text) =>
  text.replace(partnerPattern, (match) => {
    const href = partnerVenues.find(([name]) => name === match)?.[1];
    if (!href) return match;
    return `<a class="institution-link" href="${href}" target="_blank" rel="noopener noreferrer">${match}</a>`;
  });

const linkifyUrls = (html) => {
  let depth = 0;
  return html.replace(/(<[^>]+>)|([^<]+)/g, (match, tag, text) => {
    if (tag) {
      depth = anchorDepth(tag, depth);
      return siteHost(tag);
    }
    if (depth) return text;
    return mapOutsideAnchors(linkPartnerText(text), linkifyText);
  });
};

export const linkPartnerVenues = (html) => mapOutsideAnchors(html, linkPartnerText);

export const categoryLabel = (value) => {
  const text = String(value ?? "").trim();
  return text === "Art Practise" ? "Art Practice" : text;
};

export const cleanBody = (html) =>
  linkifyUrls(
    promoteSubheadings(
      demoteBodyHeadings(
        String(html || "")
          .replace(/<div\b[^>]*\btitle="MDH:[^"]*"[^>]*>[\s\S]*?<\/div>/gi, "")
          .replace(/\sdata-md-url="[^"]*"/gi, "")
          .replace(/\smarkdown-here-wrapper-content-modified="(?:true|false)"/gi, ""),
      ),
    ),
  );

const breadcrumbList = (crumbs) => ({
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((crumb, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: crumb.name,
    item: siteHost(crumb.item),
  })),
});

export const withBreadcrumb = (posting, crumbs) => {
  const article = Object.fromEntries(
    Object.entries(posting).filter(([key]) => key !== "@context" && key !== "@graph"),
  );
  for (const key of ["url", "mainEntityOfPage"]) {
    if (typeof article[key] === "string") article[key] = siteHost(article[key]);
  }
  if (article.author?.url) article.author = { ...article.author, url: siteHost(article.author.url) };
  if (article.publisher?.url) article.publisher = { ...article.publisher, url: siteHost(article.publisher.url) };
  if (article.publisher?.logo?.url) {
    article.publisher = {
      ...article.publisher,
      logo: { ...article.publisher.logo, url: siteHost(article.publisher.logo.url) },
    };
  }
  return {
    "@context": "https://schema.org",
    "@graph": [article, breadcrumbList(crumbs)],
  };
};

export const normaliseArticleJson = (data) => {
  const nodes = Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
  const posting = nodes.find((node) => node?.["@type"] === "BlogPosting");
  if (!posting) return null;
  const existing = nodes.find((node) => node?.["@type"] === "BreadcrumbList");
  const crumbs = existing?.itemListElement?.map((item) => ({ name: item.name, item: item.item })) || [];
  return withBreadcrumb(posting, crumbs);
};

export const relatedEntries = (currentText, candidates) => {
  const matched = new Set(
    topicTests.map((test, index) => (test.test(currentText) ? index : -1)).filter((index) => index >= 0),
  );
  if (!matched.size) return [];
  return candidates
    .map((item) => ({
      item,
      score: topicTests.reduce(
        (total, test, index) => total + (matched.has(index) && test.test(item.text) ? 1 : 0),
        0,
      ),
    }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || String(b.item.title).localeCompare(String(a.item.title)))
    .slice(0, 2)
    .map((row) => row.item);
};

const uniqueLinks = (items, limit) => {
  const unique = [];
  const seen = new Set();
  for (const item of items || []) {
    if (!item?.href || seen.has(item.href)) continue;
    seen.add(item.href);
    unique.push(item);
    if (unique.length === limit) break;
  }
  return unique;
};

const linkList = (className, items) => {
  const links = uniqueLinks(items, 4);
  if (!links.length) return "";
  return `<nav class="${className}" aria-label="Related reading">
          <h2>Related reading</h2>
          <ul>
            ${links.map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a></li>`).join("\n            ")}
          </ul>
        </nav>`;
};

const pager = (className, earlier, later) => {
  if (!earlier?.href && !later?.href) return "";
  return `<nav class="${className}" aria-label="More journal entries">
          ${earlier?.href ? `<a class="is-prev" href="${escapeHtml(earlier.href)}"><span>Earlier</span>${escapeHtml(earlier.title)}</a>` : ""}
          ${later?.href ? `<a class="is-next" href="${escapeHtml(later.href)}"><span>Later</span>${escapeHtml(later.title)}</a>` : ""}
        </nav>`;
};

export const communityContextHtml = ({ earlier, later, related }) =>
  [linkList("entry-links", related), pager("entry-pager", earlier, later)].filter(Boolean).join("\n        ");

export const personalContextHtml = ({ earlier, later, related }) =>
  [linkList("dj-links", related), pager("dj-pager", earlier, later)].filter(Boolean).join("\n          ");

export const contextForEntry = ({ journal, slug, text, ordered, index }) => {
  const current = ordered[index];
  const later = ordered[index - 1]
    ? { href: ordered[index - 1].href, title: ordered[index - 1].title }
    : null;
  const earlier = ordered[index + 1]
    ? { href: ordered[index + 1].href, title: ordered[index + 1].title }
    : null;
  const adjacent = new Set([earlier?.href, later?.href].filter(Boolean));
  const topical = relatedEntries(
    text,
    ordered
      .filter((item) => item.href !== current.href && !adjacent.has(item.href))
      .map((item) => ({ href: item.href, title: item.title, text: item.text })),
  );
  const extras = [];
  if (String(slug).includes("darts-of-death")) {
    extras.push({
      href: "/DartsofDeath_Viewer/",
      title: "Interactive 3D model of the Darts of Death venue",
    });
  }
  if (journal === "community" && /\bMiki\b/.test(text)) {
    extras.push({ href: "/miki-takekawa/journal/", title: "Miki Takekawa's journal" });
  }
  if (journal === "community" && /\bAnna Verdes\b/.test(text)) {
    extras.push({ href: "/anna-verdes/journal/", title: "Anna Verdes' journal" });
  }
  const related = [...extras, ...topical];
  const html = journal === "community"
    ? communityContextHtml({ earlier, later, related })
    : personalContextHtml({ earlier, later, related });
  return html;
};
