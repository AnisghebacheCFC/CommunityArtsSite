(async () => {
  const root = document.getElementById("journal-list");
  if (!root) return;

  const staticLinks = () => root.querySelector("a");
  const keepStatic = () => {
    if (staticLinks()) {
      window.CAReactions?.mountAll();
      return true;
    }
    return false;
  };

  if (!window.CAClient.configured()) {
    if (!keepStatic()) {
      root.innerHTML =
        "<p class='status'>Journal entries will appear here once the site is connected to Supabase and an entry is approved.</p>";
    }
    return;
  }

  try {
    const { entries: published } = await window.CAClient.callFunction("public-journal", {
      action: "list",
      journal: "community",
    });
    const entries = (published || []).filter((entry) => entry.journal !== "dev" && entry.journal !== "anna" && entry.journal !== "miki");
    if (!entries.length) {
      if (!keepStatic()) root.innerHTML = "<p class='status'>No journal entries have been published yet.</p>";
      return;
    }

    const cards = await Promise.all(
      entries.map(async (entry) => {
        const title = String(entry.title ?? "").replace(/[&<>"']/g, (char) => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char]);
        const image = entry.featured_path
          ? `<img src="${entry.featured_path}" alt="${title || "Journal photograph"}" loading="lazy" decoding="async" />`
          : "";
        const href = await window.CAJournalUrl(entry.id, `entry.html?id=${encodeURIComponent(entry.id)}`);
        return `<article class="journal-card" data-entry-id="${entry.id}">
        ${image}
        <time datetime="${entry.entry_date}">${window.CAClient.formatDate(entry.entry_date)}</time>
        <h3>${entry.title}</h3>
        <p>${entry.excerpt || ""}</p>
        <a href="${href}">Read the full entry<span class="visually-hidden">: ${title}</span></a>
        <div class="reactions" data-reactions></div>
      </article>`;
      }),
    );
    root.innerHTML = cards.join("");
    window.CAReactions?.mountAll();
  } catch {
    if (!root.querySelector("a")) {
      root.innerHTML = "<p class='status'>The journal could not be loaded just now.</p>";
    } else {
      window.CAReactions?.mountAll();
    }
  }
})();
