(() => {
  const root = document.getElementById("journal-list");
  if (!root) return;

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[char]);

  const categoryFor = (card) => {
    const explicit = card.getAttribute("data-category");
    if (explicit) return explicit;
    const text = `${card.querySelector("h3")?.textContent || ""} ${card.querySelector("p")?.textContent || ""}`.toLowerCase();
    if (text.includes("horniman") || text.includes("r-urban")) return "Field Visits";
    if (/\b(dye|walnut|cabbage|blueberry|print)/.test(text)) return "Botanical Ink & R&D";
    return "Workshops";
  };

  let current = "All";

  const applyFilter = (name) => {
    current = name || "All";
    root.querySelectorAll(".journal-card").forEach((card) => {
      card.hidden = current !== "All" && card.dataset.category !== current;
    });
    document.querySelectorAll("[data-journal-filter]").forEach((control) => {
      if (control.tagName !== "BUTTON") return;
      control.setAttribute("aria-pressed", control.dataset.journalFilter === current ? "true" : "false");
    });
  };

  const enhance = () => {
    const cards = [...root.querySelectorAll(".journal-card")];
    cards.forEach((card) => {
      const category = categoryFor(card);
      card.dataset.category = category;
      let tag = card.querySelector(".journal-tag");
      if (!tag) {
        tag = document.createElement("span");
        tag.className = "journal-tag";
        const time = card.querySelector("time");
        if (time) time.insertAdjacentElement("afterend", tag);
        else card.prepend(tag);
      }
      tag.textContent = category;
      const link = card.querySelector("a");
      if (link) {
        const hidden = link.querySelector(".visually-hidden")?.textContent || "";
        link.replaceChildren(document.createTextNode("Read entry →"));
        if (hidden) {
          const span = document.createElement("span");
          span.className = "visually-hidden";
          span.textContent = hidden.startsWith(":") ? hidden : `: ${hidden}`;
          link.append(span);
        }
      }
      card.classList.toggle("has-image", Boolean(card.querySelector("img")));
    });
    const count = document.getElementById("journal-count");
    if (count) {
      const total = cards.length;
      count.textContent = `${total} Documented Session${total === 1 ? "" : "s"}`;
    }
  };

  const sizeArchive = () => {
    const scroll = document.querySelector(".journal-scroll");
    const head = document.querySelector(".journal-archive-head");
    const card = scroll?.querySelector(".journal-card:not([hidden])");
    if (!scroll || !head || !card) return;
    const gap = parseFloat(getComputedStyle(scroll.querySelector(".journal-list")).rowGap) || 0;
    const height = head.getBoundingClientRect().height + card.getBoundingClientRect().height * 3.5 + gap * 3;
    scroll.style.maxHeight = `${Math.ceil(height)}px`;
  };

  const finish = () => {
    enhance();
    window.CAReactions?.mountAll();
    applyFilter(current);
    requestAnimationFrame(sizeArchive);
  };

  window.addEventListener("resize", sizeArchive);

  document.querySelectorAll("[data-journal-filter]").forEach((control) => {
    control.addEventListener("click", (event) => {
      applyFilter(control.dataset.journalFilter);
      if (control.tagName !== "A") return;
      event.preventDefault();
      document.getElementById("journal")?.scrollIntoView({ block: "start" });
    });
  });

  const keepStatic = () => {
    if (root.querySelector("a")) {
      finish();
      return true;
    }
    return false;
  };

  if (!window.CAClient?.configured()) {
    if (!keepStatic()) {
      root.innerHTML =
        "<p class='status'>Journal entries will appear here once the site is connected to Supabase and an entry is approved.</p>";
    }
    return;
  }

  window.CAClient.callFunction("public-journal", {
    action: "list",
    journal: "community",
  })
    .then(async ({ entries: published }) => {
      const entries = (published || []).filter((entry) => entry.journal !== "dev" && entry.journal !== "anna" && entry.journal !== "miki");
      if (!entries.length) {
        if (!keepStatic()) root.innerHTML = "<p class='status'>No journal entries have been published yet.</p>";
        return;
      }
      const cards = await Promise.all(
        entries.map(async (entry) => {
          const title = escapeHtml(entry.title);
          const image = entry.featured_path
            ? `<img src="${escapeHtml(entry.featured_path)}" alt="${title || "Journal photograph"}" loading="lazy" decoding="async" />`
            : "";
          const href = await window.CAJournalUrl(entry.id, `entry.html?id=${encodeURIComponent(entry.id)}`);
          const category = entry.category ? ` data-category="${escapeHtml(entry.category)}"` : "";
          return `<article class="journal-card" data-entry-id="${escapeHtml(entry.id)}"${category}>
        ${image}
        <time datetime="${escapeHtml(entry.entry_date)}">${window.CAClient.formatDate(entry.entry_date)}</time>
        <h3>${title}</h3>
        <p>${escapeHtml(entry.excerpt || "")}</p>
        <a href="${escapeHtml(href)}">Read the full entry<span class="visually-hidden">: ${title}</span></a>
        <div class="reactions" data-reactions></div>
      </article>`;
        }),
      );
      root.innerHTML = cards.join("");
      finish();
    })
    .catch(() => {
      if (!root.querySelector("a")) {
        root.innerHTML = "<p class='status'>The journal could not be loaded just now.</p>";
      } else {
        finish();
      }
    });
})();
