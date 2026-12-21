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

  const bylineText = (entry) => {
    const name = String(entry?.author_name ?? "").trim();
    const role = String(entry?.author_role ?? "").trim();
    if (name && role) return `${name} · ${role}`;
    return name || role;
  };

  const reactionSet = (entry) => {
    const names = window.CAReactions?.allocated?.(entry?.reaction_emojis) || [];
    return names.join(" ");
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

  const enhance = () => {
    root.querySelectorAll(".journal-card").forEach((card) => {
      card.querySelector(".journal-tag")?.remove();
      const paragraph = [...card.querySelectorAll("p")].find((node) => !node.classList.contains("journal-byline"));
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
          const byline = bylineText(entry);
          const reactions = reactionSet(entry);
          return `<article class="journal-card" data-entry-id="${escapeHtml(entry.id)}"${reactions ? ` data-reaction-set="${escapeHtml(reactions)}"` : ""}>
        ${image}
        <time datetime="${escapeHtml(entry.entry_date)}">${window.CAClient.formatDate(entry.entry_date)}</time>
        <h3><a href="${escapeHtml(href)}">${title}</a></h3>
        ${byline ? `<p class="journal-byline">${escapeHtml(byline)}</p>` : ""}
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

    const cancelGlide = () => {
      if (glideFrame) cancelAnimationFrame(glideFrame);
      glideFrame = 0;
      target = scroller.scrollTop;
    };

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

    const rail = document.querySelector(".journal-rail");
    const thumb = rail?.querySelector(".journal-rail-thumb");
    let railFrame = 0;

    const syncRail = () => {
      if (!rail || !thumb) return;
      const overflow = scroller.scrollHeight - scroller.clientHeight;
      if (overflow <= 1) {
        rail.hidden = true;
        return;
      }
      rail.hidden = false;
      const track = rail.clientHeight;
      const thumbHeight = Math.max(28, Math.round((scroller.clientHeight / scroller.scrollHeight) * track));
      const travel = Math.max(0, track - thumbHeight);
      const top = travel * (scroller.scrollTop / overflow);
      thumb.style.height = `${thumbHeight}px`;
      thumb.style.transform = `translateY(${top}px)`;
      rail.setAttribute("aria-valuenow", String(Math.round((scroller.scrollTop / overflow) * 100)));
    };

    const queueRail = () => {
      if (railFrame) return;
      railFrame = requestAnimationFrame(() => {
        railFrame = 0;
        syncRail();
      });
    };

    fitJournal = () => {
      const cards = [...scroller.querySelectorAll(".journal-card")].filter((card) => !card.hidden);
      const latest = cards[0];
      if (!latest) {
        syncRail();
        return;
      }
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
      syncRail();
    };

    scroller.addEventListener("scroll", queueRail, { passive: true });
    window.addEventListener("resize", queueRail);

    if (rail && thumb) {
      let dragOffset = 0;
      const scrollFromThumb = (clientY) => {
        const box = rail.getBoundingClientRect();
        const travel = Math.max(1, box.height - thumb.offsetHeight);
        const top = Math.min(travel, Math.max(0, clientY - box.top - dragOffset));
        scroller.scrollTop = (top / travel) * maxScroll();
        target = scroller.scrollTop;
      };
      rail.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        cancelGlide();
        rail.classList.add("is-dragging");
        rail.setPointerCapture(event.pointerId);
        if (event.target === thumb) {
          dragOffset = event.clientY - thumb.getBoundingClientRect().top;
        } else {
          dragOffset = thumb.offsetHeight / 2;
          scrollFromThumb(event.clientY);
        }
        event.preventDefault();
      });
      rail.addEventListener("pointermove", (event) => {
        if (!rail.classList.contains("is-dragging")) return;
        scrollFromThumb(event.clientY);
      });
      const stopDrag = () => rail.classList.remove("is-dragging");
      rail.addEventListener("pointerup", stopDrag);
      rail.addEventListener("pointercancel", stopDrag);
    }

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
        if (rail?.classList.contains("is-dragging")) {
          event.preventDefault();
          return;
        }
        const over = event.target instanceof Element && Boolean(event.target.closest(".journal-scroll, .journal-rail"));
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
