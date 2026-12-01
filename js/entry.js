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

const renderMedia = (entry) => {
  const images = (entry.image_urls || [])
    .map((src, index, all) => {
      const alt = all.length > 1 ? `${entry.title} (${index + 1})` : entry.title || "Journal photograph";
      return `<img src="${src}" alt="${escapeHtml(alt)}" />`;
    })
    .join("");
  const videos = (entry.video_urls || [])
    .map((src) => `<video controls src="${src}"></video>`)
    .join("");
  const embeds = (entry.video_embeds || [])
    .map((src) => `<iframe src="${src}" allowfullscreen loading="lazy" height="360"></iframe>`)
    .join("");
  return `<div class="entry-media">${images}${videos}${embeds}</div>`;
};

(async () => {
  if (!id || !window.CAClient.configured()) {
    root.innerHTML = "<p class='status'>This entry is not available.</p>";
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
    if (entry.journal === "miki") {
      location.replace(`/miki-takekawa/journal/entry.html?id=${encodeURIComponent(id)}`);
      return;
    }
    document.title = `${entry.title} · Community Arts`;
    root.dataset.entryId = entry.id;
    root.innerHTML = `
    <time datetime="${entry.entry_date}">${window.CAClient.formatDate(entry.entry_date)}</time>
    <h1>${entry.title}</h1>
    <div class="prose">${entry.body_html}</div>
    ${renderMedia(entry)}
    <div class="reactions" data-reactions></div>
  `;
    window.CAReactions?.mount(root);
  } catch {
    root.innerHTML = "<p class='status'>This entry is not published.</p>";
  }
})();
