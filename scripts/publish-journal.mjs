import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { categoryLabel, cleanBody, contextForEntry, withBreadcrumb } from "./journal-seo.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = "https://communityarts.org.uk";
const endpoint = "https://njsmvpdgdsoalbmmcxhh.supabase.co/functions/v1/public-journal";
const key = "sb_publishable_MqY7bonc7YdJ4gTkwyot6w_2LS2ZyOY";
const manifestPath = path.join(root, "journal", "manifest.json");

const journals = {
  community: {
    folder: "journal",
    archive: "/#journal",
    archiveLabel: "Community Journal",
    listFile: path.join(root, "index.html"),
    listStart: "<!-- journal-static:start -->",
    listEnd: "<!-- journal-static:end -->",
    card: "community",
  },
  dev: {
    folder: path.join("anis-ghebache", "dev-journal"),
    archive: "/anis-ghebache/dev-journal/",
    archiveLabel: "Anis Ghebache · Journal",
    listFile: path.join(root, "anis-ghebache", "dev-journal", "index.html"),
    listStart: "<!-- journal-static:start -->",
    listEnd: "<!-- journal-static:end -->",
    card: "personal",
  },
  anna: {
    folder: path.join("anna-verdes", "journal"),
    archive: "/anna-verdes/journal/",
    archiveLabel: "Anna Verdes · Journal",
    listFile: path.join(root, "anna-verdes", "journal", "index.html"),
    listStart: "<!-- journal-static:start -->",
    listEnd: "<!-- journal-static:end -->",
    card: "personal",
  },
  miki: {
    folder: path.join("miki-takekawa", "journal"),
    archive: "/miki-takekawa/journal/",
    archiveLabel: "Miki Takekawa · Journal",
    listFile: path.join(root, "miki-takekawa", "journal", "index.html"),
    listStart: "<!-- journal-static:start -->",
    listEnd: "<!-- journal-static:end -->",
    card: "personal",
  },
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const formatDate = (value) => {
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

const slugify = (title) => {
  const base = String(title)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base || "entry";
};

const callJournal = async (body) => {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The journal could not be loaded.");
  return result;
};

const replaceBetween = (source, start, end, inner) => {
  const startAt = source.indexOf(start);
  const endAt = source.indexOf(end);
  if (startAt < 0 || endAt < startAt) throw new Error(`Missing markers ${start}`);
  return `${source.slice(0, startAt + start.length)}\n${inner}\n${source.slice(endAt)}`;
};

const descriptionFrom = (entry) => {
  const text = String(entry.excerpt || entry.title || "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 160 ? `${text.slice(0, 157).trim()}…` : text;
};

const publisher = {
  "@type": "Organization",
  name: "Community Arts",
  url: `${site}/`,
  logo: {
    "@type": "ImageObject",
    url: `${site}/favicon-192.png`,
    width: 192,
    height: 192,
  },
};

const articleImage = (entry) => {
  const pathValue = String(entry.featured_path || "");
  if (pathValue.includes("token=") || pathValue.includes("/object/sign/")) return "";
  if (pathValue.startsWith("https://") || pathValue.startsWith("http://")) return pathValue;
  if (pathValue.startsWith("/")) return `${site}${pathValue}`;
  return "";
};

const reactionSet = (entry) => {
  const allow = ["love", "applaud", "inspired", "growth", "together"];
  const fallback = ["love", "inspired", "growth", "together"];
  const raw = Array.isArray(entry.reaction_emojis) ? entry.reaction_emojis : [];
  const names = allow.filter((name) => raw.map((item) => String(item).trim().toLowerCase()).includes(name));
  return (names.length ? names : fallback).join(" ");
};

const communityPage = (entry, url, contextHtml = "") => `<!DOCTYPE html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48" />
    <link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(entry.title)} | Community Arts</title>
    <meta name="description" content="${escapeHtml(descriptionFrom(entry))}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escapeHtml(entry.title)} | Community Arts" />
    <meta property="og:description" content="${escapeHtml(descriptionFrom(entry))}" />
    <meta property="og:url" content="${url}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Outfit:wght@400;500;600&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/styles.css" />
    <script type="application/ld+json">
      ${JSON.stringify(withBreadcrumb({
        "@type": "BlogPosting",
        headline: entry.title,
        description: descriptionFrom(entry),
        datePublished: String(entry.entry_date).slice(0, 10),
        inLanguage: "en-GB",
        url,
        ...(articleImage(entry) ? { image: articleImage(entry) } : {}),
        author: entry.author_name
          ? { "@type": "Person", name: String(entry.author_name).trim() }
          : { "@type": "Organization", name: "Community Arts", url: `${site}/` },
        publisher,
        mainEntityOfPage: url,
      }, [
        { name: "Community Arts", item: `${site}/` },
        { name: "Community Journal", item: `${site}/#journal` },
        { name: entry.title, item: url },
      ])).replace(/</g, "\\u003c")}
    </script>
  </head>
  <body>
    <main class="page">
      <p class="eyebrow"><a href="/#journal">Community Journal</a></p>
      <article id="entry" data-entry-id="${escapeHtml(entry.id)}" data-reaction-set="${escapeHtml(reactionSet(entry))}">
        <time datetime="${escapeHtml(String(entry.entry_date).slice(0, 10))}">${escapeHtml(formatDate(entry.entry_date))}</time>
        <h1>${escapeHtml(entry.title)}</h1>
        ${bylineHtml(entry)}
        <div class="prose">${cleanBody(entry.body_html)}</div>
        <div id="entry-media" class="entry-media"></div>
        <div class="reactions" data-reactions></div>
        ${contextHtml}
      </article>
    </main>
    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
    <script src="/js/config.js"></script>
    <script src="/js/client.js"></script>
    <script src="/js/entry-media.js"></script>
    <script src="/js/reactions.js"></script>
  </body>
</html>
`;

const personalPage = (entry, url, journal, contextHtml = "") => {
  const people = {
    dev: ["Anis Ghebache", "/anis-ghebache/dev-journal/dev-journal.css", `${site}/anis-ghebache/dev-journal/`],
    anna: ["Anna Verdes", "/anna-verdes/journal/journal.css", `${site}/anna-verdes/journal/`],
    miki: ["Miki Takekawa", "/miki-takekawa/journal/journal.css", `${site}/miki-takekawa/journal/`],
  };
  const [author, css, authorUrl] = people[journal];
  return `<!DOCTYPE html>
<html lang="en-GB">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48" />
    <link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(entry.title)} | ${escapeHtml(author)}</title>
    <meta name="description" content="${escapeHtml(descriptionFrom(entry))}" />
    <meta name="author" content="${escapeHtml(author)}" />
    <meta name="theme-color" content="#100e0c" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escapeHtml(entry.title)} | ${escapeHtml(author)}" />
    <meta property="og:description" content="${escapeHtml(descriptionFrom(entry))}" />
    <meta property="og:url" content="${url}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Outfit:wght@400;500;600&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="${css}" />
    <script type="application/ld+json">
      ${JSON.stringify(withBreadcrumb({
        "@type": "BlogPosting",
        headline: entry.title,
        description: descriptionFrom(entry),
        datePublished: String(entry.entry_date).slice(0, 10),
        ...(entry.dev_category ? { articleSection: entry.dev_category } : {}),
        inLanguage: "en-GB",
        url,
        ...(articleImage(entry) ? { image: articleImage(entry) } : {}),
        author: { "@type": "Person", name: author, url: authorUrl },
        publisher,
        mainEntityOfPage: url,
      }, [
        { name: "Community Arts", item: `${site}/` },
        { name: author, item: authorUrl },
        { name: entry.title, item: url },
      ])).replace(/</g, "\\u003c")}
    </script>
  </head>
  <body>
    <a class="dj-skip" href="#content">Skip to content</a>
    <header class="dj-bar">
      <a class="dj-home" href="/">Community Arts</a>
      <a href="${journals[journal].archive}">Journal</a>
    </header>
    <main id="content" class="dj-main" tabindex="-1">
      <div class="dj-reading">
        <article class="dj-article" data-entry-id="${escapeHtml(entry.id)}">
          <header class="dj-article-header">
            <p class="dj-kicker">
              <span class="dj-category">${escapeHtml(entry.dev_category || "")}</span>
              <span aria-hidden="true">·</span>
              <time datetime="${escapeHtml(String(entry.entry_date).slice(0, 10))}">${escapeHtml(formatDate(entry.entry_date))}</time>
            </p>
            <h1>${escapeHtml(entry.title)}</h1>
            <p class="dj-byline">By <a rel="author" href="${journals[journal].archive}">${escapeHtml(author)}</a></p>
          </header>
          <div class="dj-prose">${cleanBody(entry.body_html)}</div>
          <div id="entry-media" class="entry-media"></div>
          ${contextHtml}
        </article>
      </div>
    </main>
    <footer class="dj-footer">
      <p><a href="/">Community Arts</a> · Elephant &amp; Castle, Southwark</p>
    </footer>
    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
    <script src="/js/config.js"></script>
    <script src="/js/client.js"></script>
    <script src="/js/entry-media.js"></script>
  </body>
</html>
`;
};

const tidyExcerpt = (value) => {
  let text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "";
  if (/[.!?…]$/.test(text) && text.length <= 160) return text;
  if (text.length > 140) text = text.slice(0, 140);
  text = text.replace(/[…\s]+$/u, "").trim();
  if (!/[.!?]$/.test(text)) {
    const cut = text.lastIndexOf(" ");
    if (cut > 24) text = text.slice(0, cut);
    text = text.replace(/[,:;–—-]+$/u, "");
    text = `${text}…`;
  }
  return text;
};

const bylineText = (entry) => {
  const name = String(entry.author_name || "").trim();
  const role = String(entry.author_role || "").trim();
  if (name && role) return `${name} · ${role}`;
  return name || role;
};

const bylineHtml = (entry) => {
  const text = bylineText(entry);
  return text ? `<p class="entry-byline">${escapeHtml(text)}</p>` : "";
};

const communityCard = (entry, href) => `<article class="journal-card" data-entry-id="${escapeHtml(entry.id)}" data-reaction-set="${escapeHtml(reactionSet(entry))}">
        <time datetime="${escapeHtml(String(entry.entry_date).slice(0, 10))}">${escapeHtml(formatDate(entry.entry_date))}</time>
        <h3><a href="${href}">${escapeHtml(entry.title)}</a></h3>
        ${bylineText(entry) ? `<p class="journal-byline">${escapeHtml(bylineText(entry))}</p>` : ""}
        <p>${escapeHtml(tidyExcerpt(entry.excerpt || ""))}</p>
        <div class="reactions" data-reactions></div>
      </article>`;

const personalCard = (entry, href) => `<article class="dj-entry" data-category="${escapeHtml(entry.dev_category || "")}">
          <p class="dj-meta">
            <time datetime="${escapeHtml(String(entry.entry_date).slice(0, 10))}">${escapeHtml(formatDate(entry.entry_date))}</time>
            <span aria-hidden="true">·</span>
            <span class="dj-category">${escapeHtml(entry.dev_category || "")}</span>
          </p>
          <h3><a href="${href}">${escapeHtml(entry.title)}</a></h3>
          <p>${escapeHtml(entry.excerpt || "")}</p>
        </article>`;

const loadEntries = async (journal) => {
  const { entries } = await callJournal({ action: "list", journal });
  const full = [];
  for (const item of entries || []) {
    const { entry } = await callJournal({ action: "get", id: item.id });
    if (entry?.journal === journal && (!entry.status || entry.status === "approved")) {
      full.push({ ...entry, dev_category: categoryLabel(entry.dev_category) });
    }
  }
  return full;
};

const previousPaths = async () => {
  try {
    const saved = JSON.parse(await readFile(manifestPath, "utf8"));
    return Array.isArray(saved.paths) ? saved.paths : [];
  } catch {
    return [];
  }
};

const uniqueSlug = (title, id, used) => {
  let slug = slugify(title);
  const reserved = new Set(["entry", "index", "redirects", "manifest"]);
  if (reserved.has(slug) || used.has(slug)) slug = `${slug}-${String(id).slice(0, 8)}`;
  used.add(slug);
  return slug;
};

const published = [];
const redirects = {};
const batches = [];

for (const [journal, config] of Object.entries(journals)) {
  batches.push({ journal, config, entries: await loadEntries(journal) });
}

const previous = await previousPaths();
const fetched = batches.reduce((count, batch) => count + batch.entries.length, 0);
if (fetched === 0 && previous.length > 0) {
  throw new Error("Refusing to remove published entries because the journal returned none.");
}

for (const oldPath of previous) {
  await rm(path.join(root, oldPath), { recursive: true, force: true });
}

for (const { journal, config, entries } of batches) {
  const cards = [];
  const used = new Set();
  const prepared = entries.map((entry) => {
    const slug = uniqueSlug(entry.title, entry.id, used);
    const relative = `${config.folder.replaceAll("\\", "/")}/${slug}`;
    const href = `/${relative}/`;
    return {
      entry,
      slug,
      relative,
      href,
      title: entry.title,
      text: `${entry.title}\n${entry.excerpt || ""}\n${cleanBody(entry.body_html)}`,
    };
  });
  const ordered = [...prepared].sort((a, b) => String(b.entry.entry_date).localeCompare(String(a.entry.entry_date)));
  for (const item of prepared) {
    const index = ordered.findIndex((candidate) => candidate.entry.id === item.entry.id);
    const contextHtml = contextForEntry({ journal, slug: item.slug, text: item.text, ordered, index });
    const url = `${site}${item.href}`;
    const html = journal === "community"
      ? communityPage(item.entry, url, contextHtml)
      : personalPage(item.entry, url, journal, contextHtml);
    const directory = path.join(root, config.folder, item.slug);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "index.html"), html);
    published.push({ relative: item.relative, date: String(item.entry.entry_date).slice(0, 10) });
    redirects[item.entry.id] = item.href;
    cards.push(config.card === "community" ? communityCard(item.entry, item.href) : personalCard(item.entry, item.href));
  }
  const list = await readFile(config.listFile, "utf8");
  const empty = config.card === "community"
    ? "<p class='status'>No journal entries have been published yet.</p>"
    : "<p class=\"dj-empty\">No journal entries have been published yet.</p>";
  const next = replaceBetween(config.listFile && list, config.listStart, config.listEnd, cards.join("\n") || empty);
  await writeFile(config.listFile, next);
}

await mkdir(path.join(root, "journal"), { recursive: true });
await writeFile(path.join(root, "journal", "redirects.json"), `${JSON.stringify(redirects, null, 2)}\n`);
await writeFile(manifestPath, `${JSON.stringify({ paths: published.map((item) => item.relative) }, null, 2)}\n`);

const sitemapPath = path.join(root, "sitemap.xml");
const sitemap = await readFile(sitemapPath, "utf8");
const urls = published
  .map((item) => `  <url>\n    <loc>${site}/${item.relative}/</loc>\n    <lastmod>${item.date}</lastmod>\n  </url>`)
  .join("\n");
await writeFile(
  sitemapPath,
  replaceBetween(sitemap, "<!-- journal-sitemap:start -->", "<!-- journal-sitemap:end -->", urls),
);

console.log(`Published ${published.length} journal entries.`);
