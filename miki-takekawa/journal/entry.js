const params = new URLSearchParams(location.search);
const id = params.get("id");
const root = document.getElementById("entry");

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const categoryLabel = (value) => (value === "Art Practise" ? "Art Practice" : value || "");

const setMeta = (selector, attribute, value) => {
  const node = document.head.querySelector(selector);
  if (node) node.setAttribute(attribute, value);
};

const renderMedia = (entry) => {
  const images = (entry.image_urls || [])
    .map(
      (src, index, all) => {
        const alt = all.length > 1 ? `${entry.title} (${index + 1})` : entry.title || "Journal photograph";
        return `<figure class="dj-figure"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" /></figure>`;
      },
    )
    .join("");
  const videos = (entry.video_urls || [])
    .map((src) => `<figure class="dj-video"><video controls playsinline preload="metadata" src="${escapeHtml(src)}"></video></figure>`)
    .join("");
  const embeds = (entry.video_embeds || [])
    .map(
      (src) => `<figure class="dj-video"><div class="dj-embed"><iframe src="${escapeHtml(src)}" title="Embedded video" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></figure>`,
    )
    .join("");
  return `${images}${videos}${embeds}`;
};

(async () => {
  if (!id || !window.CAClient?.configured()) {
    root.innerHTML = "<p class='dj-empty'>This entry is not available.</p>";
    return;
  }

  const permanent = await window.CAJournalUrl(id, "");
  if (permanent) {
    location.replace(permanent);
    return;
  }

  try {
    const { entry } = await window.CAClient.callFunction("public-journal", { action: "get", id });
    if (entry.journal === "dev") {
      location.replace(`/anis-ghebache/dev-journal/entry.html?id=${encodeURIComponent(id)}`);
      return;
    }
    if (entry.journal === "anna") {
      location.replace(`/anna-verdes/journal/entry.html?id=${encodeURIComponent(id)}`);
      return;
    }
    if (entry.journal && entry.journal !== "miki") {
      location.replace(`/entry.html?id=${encodeURIComponent(id)}`);
      return;
    }

    const title = `${entry.title} | Miki Takekawa`;
    const description = entry.excerpt || "A note from Miki Takekawa's Journal.";
    const canonical = `https://communityarts.org.uk/miki-takekawa/journal/entry.html?id=${encodeURIComponent(id)}`;
    document.title = title;
    setMeta('meta[name="description"]', "content", description);
    setMeta("#canonical", "href", canonical);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", canonical);
    setMeta('meta[property="article:section"]', "content", categoryLabel(entry.dev_category));
    document.getElementById("breadcrumb-current").textContent = entry.title;

    const images = (entry.image_urls || []).filter(
      (src) => src && !String(src).includes("token=") && !String(src).includes("/object/sign/"),
    );
    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          headline: entry.title,
          description,
          datePublished: String(entry.entry_date).slice(0, 10),
          ...(categoryLabel(entry.dev_category) ? { articleSection: categoryLabel(entry.dev_category) } : {}),
          inLanguage: "en-GB",
          url: canonical,
          ...(images.length ? { image: images } : {}),
          author: {
            "@type": "Person",
            name: "Miki Takekawa",
            url: "https://communityarts.org.uk/miki-takekawa/journal/",
          },
          publisher: {
            "@type": "Organization",
            name: "Community Arts",
            url: "https://communityarts.org.uk/",
            logo: {
              "@type": "ImageObject",
              url: "https://communityarts.org.uk/favicon-192.png",
              width: 192,
              height: 192,
            },
          },
          mainEntityOfPage: canonical,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Community Arts", item: "https://communityarts.org.uk/" },
            { "@type": "ListItem", position: 2, name: "Miki Takekawa", item: "https://communityarts.org.uk/miki-takekawa/journal/" },
            { "@type": "ListItem", position: 3, name: entry.title, item: canonical },
          ],
        },
      ],
    };
    const schemaNode = document.getElementById("entry-schema");
    if (schemaNode) schemaNode.textContent = JSON.stringify(schema);

    const date = window.CAClient.formatDate(entry.entry_date);
    root.innerHTML = `
      <header class="dj-article-header">
        <p class="dj-kicker">
          <span class="dj-category">${escapeHtml(categoryLabel(entry.dev_category))}</span>
          <span aria-hidden="true">·</span>
          <time datetime="${escapeHtml(window.CAClient.dateInputValue(entry.entry_date))}">${escapeHtml(date)}</time>
        </p>
        <h1 id="entry-title">${escapeHtml(entry.title)}</h1>
        <p class="dj-byline">By <a rel="author" href="/miki-takekawa/journal/">Miki Takekawa</a></p>
      </header>
      <div class="dj-prose">${entry.body_html || ""}</div>
      ${renderMedia(entry)}
    `;
    root.setAttribute("aria-labelledby", "entry-title");
  } catch {
    root.innerHTML = "<p class='dj-empty'>This entry is not published.</p>";
  }
})();
