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

  const enhance = () => {
    root.querySelectorAll(".journal-card").forEach((card) => {
      card.querySelector(".journal-tag")?.remove();
      const paragraph = card.querySelector("p");
      if (paragraph) paragraph.textContent = tidyExcerpt(paragraph.textContent);
      const heading = card.querySelector("h3");
      const stray = [...card.querySelectorAll("a")].find((link) => !heading?.contains(link));
      stray?.remove();
    });
  };

  let fitJournal = () => {};

  let finish = () => {
    enhance();
    window.CAReactions?.mountAll();
    fitJournal();
  };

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
  } else window.CAClient.callFunction("public-journal", {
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
          return `<article class="journal-card" data-entry-id="${escapeHtml(entry.id)}">
        ${image}
        <time datetime="${escapeHtml(entry.entry_date)}">${window.CAClient.formatDate(entry.entry_date)}</time>
        <h3><a href="${escapeHtml(href)}">${title}</a></h3>
        <p>${escapeHtml(tidyExcerpt(entry.excerpt || ""))}</p>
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

  const scroller = document.querySelector(".journal-scroll");
  if (scroller) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let target = scroller.scrollTop;
    let glideFrame = 0;
    let glideStamp = 0;

    const maxScroll = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const intended = () => (glideFrame ? target : scroller.scrollTop);

    const glideTo = (next) => {
      target = Math.min(maxScroll(), Math.max(0, next));
      if (reducedMotion.matches) {
        scroller.scrollTop = target;
        glideFrame = 0;
        return;
      }
      if (glideFrame) return;
      glideStamp = performance.now();
      const step = (now) => {
        const elapsed = Math.min(34, now - glideStamp);
        glideStamp = now;
        const diff = target - scroller.scrollTop;
        if (Math.abs(diff) < 0.4) {
          scroller.scrollTop = target;
          glideFrame = 0;
          return;
        }
        scroller.scrollTop += diff * (1 - Math.exp(-elapsed / 85));
        glideFrame = requestAnimationFrame(step);
      };
      glideFrame = requestAnimationFrame(step);
    };

    fitJournal = () => {
      const cards = [...scroller.querySelectorAll(".journal-card")].filter((card) => !card.hidden);
      const latest = cards[0];
      if (!latest) return;
      const following = cards[1];
      const box = getComputedStyle(scroller);
      const list = scroller.querySelector(".journal-list");
      const listStyle = list ? getComputedStyle(list) : null;
      const padding = (parseFloat(box.paddingTop) || 0) + (parseFloat(box.paddingBottom) || 0);
      const margin = listStyle ? parseFloat(listStyle.marginTop) || 0 : 0;
      const gap = listStyle ? parseFloat(listStyle.rowGap) || 0 : 0;
      const peek = following ? following.offsetHeight / 3 : 0;
      const height = Math.ceil(padding + margin + latest.offsetHeight + (following ? gap : 0) + peek);
      scroller.style.height = `${height}px`;
      scroller.style.maxHeight = `${height}px`;
    };

    const watched = new ResizeObserver(() => fitJournal());
    const watchCards = () => {
      watched.disconnect();
      scroller.querySelectorAll(".journal-card").forEach((card, index) => {
        if (index < 2) watched.observe(card);
      });
      fitJournal();
    };
    watchCards();
    scroller.addEventListener("load", watchCards, true);
    window.addEventListener("resize", fitJournal);
    const originalFinish = finish;
    finish = () => {
      originalFinish();
      watchCards();
    };

    const wheelPixels = (event) => {
      if (event.deltaMode === 1) return event.deltaY * 16;
      if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
      return event.deltaY;
    };
    const pageAtBottom = () =>
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;

    window.addEventListener(
      "wheel",
      (event) => {
        const delta = wheelPixels(event);
        if (!delta || event.ctrlKey) return;
        const over = event.target instanceof Element && Boolean(event.target.closest(".journal-scroll"));
        if (delta > 0) {
          if (!pageAtBottom()) {
            if (!over) return;
            event.preventDefault();
            window.scrollBy(0, delta);
            return;
          }
          const current = intended();
          if (current >= maxScroll() - 1) return;
          event.preventDefault();
          glideTo(current + delta);
          return;
        }
        if (!over) return;
        const current = intended();
        if (current <= 1) return;
        event.preventDefault();
        const next = current + delta;
        glideTo(Math.max(0, next));
        if (next < 0) window.scrollBy(0, next);
      },
      { passive: false },
    );
  }
})();
