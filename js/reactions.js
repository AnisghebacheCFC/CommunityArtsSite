(() => {
  const CATALOG = {
    love: ["❤️", "Love", "/images/reactions/heart.webp"],
    applaud: ["👏", "Applaud", "/images/reactions/applause.webp"],
    inspired: ["💡", "Inspired", "/images/reactions/inspired.webp"],
    growth: ["🌱", "Growth", "/images/reactions/growth.webp"],
    together: ["🤝", "Together", "/images/reactions/together.webp"],
  };
  const ALLOWLIST = ["love", "applaud", "inspired", "growth", "together"];
  const DEFAULTS = ["love", "inspired", "growth", "together"];

  const cleanSet = (value) => {
    const raw = Array.isArray(value) ? value : String(value ?? "").split(/[\s,]+/);
    const seen = new Set();
    const names = [];
    raw.forEach((item) => {
      const name = String(item || "").trim().toLowerCase();
      if (!ALLOWLIST.includes(name) || seen.has(name)) return;
      seen.add(name);
      names.push(name);
    });
    return ALLOWLIST.filter((name) => names.includes(name));
  };

  const allocated = (value) => {
    const names = cleanSet(value);
    return names.length ? names : DEFAULTS.slice();
  };

  const reactionsFor = (root) => allocated(root?.dataset?.reactionSet).map((name) => [name, ...CATALOG[name]]);

  const clientId = () => {
    const key = "ca-journal-client";
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(key, id);
    }
    return id;
  };

  const paint = (bar, counts, mine) => {
    bar.querySelectorAll("button").forEach((button) => {
      const name = button.dataset.reaction;
      const count = bar.querySelector(`[data-count="${name}"]`);
      const chosen = mine.includes(name);
      const total = counts[name] || 0;
      if (count) count.textContent = String(total);
      const label = button.dataset.label || name;
      button.setAttribute("aria-label", total ? `${label}, ${total}` : label);
      button.setAttribute("aria-pressed", chosen ? "true" : "false");
      button.disabled = chosen;
    });
  };

  const play = (button, src) =>
    new Promise((resolve) => {
      if (!src) {
        resolve();
        return;
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const emoji = button.querySelector("[aria-hidden]");
      const img = document.createElement("img");
      img.className = "reaction-burst";
      img.alt = "";
      let settled = false;
      let started = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        img.remove();
        resolve();
      };
      const run = () => {
        if (started) return;
        started = true;
        const fade = img.animate(
          [
            { opacity: 0, transform: "translate(-50%, -50%) scale(0.9)" },
            { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
          ],
          { duration: reduce ? 160 : 380, easing: "ease-out", fill: "forwards" },
        );
        fade.finished
          .then(() => {
            window.setTimeout(() => {
              if (reduce || !emoji) {
                img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" }).finished.then(finish);
                return;
              }
              const target = emoji.getBoundingClientRect();
              const current = img.getBoundingClientRect();
              const dx = target.left + target.width / 2 - (current.left + current.width / 2);
              const dy = target.top + target.height / 2 - (current.top + current.height / 2);
              const scale = Math.max(0.08, target.width / Math.max(current.width, 1));
              img
                .animate(
                  [
                    { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
                    {
                      opacity: 1,
                      transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${scale})`,
                    },
                  ],
                  { duration: 320, easing: "cubic-bezier(0.45, 0, 1, 1)", fill: "forwards" },
                )
                .finished.then(() =>
                  img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" }).finished,
                )
                .then(finish);
            }, reduce ? 200 : 1000);
          })
          .catch(finish);
      };
      document.body.appendChild(img);
      img.addEventListener("error", finish, { once: true });
      img.addEventListener("load", run, { once: true });
      img.src = src;
      if (img.complete && img.naturalWidth) run();
    });

  const thank = (button) => {
    const note = document.createElement("span");
    note.className = "reaction-thanks";
    note.textContent = "Thank you!";
    let surface = button.parentElement;
    while (surface) {
      const color = getComputedStyle(surface).backgroundColor;
      if (color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)") break;
      surface = surface.parentElement;
    }
    note.style.background = surface ? getComputedStyle(surface).backgroundColor : "var(--paper)";
    button.appendChild(note);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    note
      .animate(
        [
          { opacity: 0, transform: "translate(-50%, -50%)" },
          { opacity: 1, offset: 0.35, transform: "translate(-50%, calc(-50% - 1.75rem))" },
          { opacity: 0, transform: "translate(-50%, calc(-50% - 3rem))" },
        ],
        { duration: reduce ? 500 : 1100, easing: "ease-out", fill: "forwards" },
      )
      .finished.then(() => note.remove())
      .catch(() => note.remove());
  };

  const rememberSet = async (root) => {
    if (root.dataset.reactionSet || !root.dataset.entryId || !window.CAClient?.configured()) return;
    if (document.getElementById("journal-list") && root.closest("#journal-list")) return;
    try {
      const { entry } = await window.CAClient.callFunction("public-journal", {
        action: "get",
        id: root.dataset.entryId,
      });
      const names = cleanSet(entry?.reaction_emojis);
      if (names.length) root.dataset.reactionSet = names.join(" ");
    } catch {
      /* Keep the default set when the saved allocation is unavailable. */
    }
  };

  const mount = async (article) => {
    const root = article || document.querySelector("[data-entry-id]");
    const bar = root?.querySelector("[data-reactions]");
    const entryId = root?.dataset.entryId;
    if (!root || !bar || !entryId || bar.dataset.ready === "true" || !window.CAClient?.configured()) return;
    bar.dataset.ready = "true";
    await rememberSet(root);
    const reactions = reactionsFor(root);
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Reactions");
    bar.innerHTML = reactions
      .map(
        ([name, emoji, label]) =>
          `<button type="button" data-reaction="${name}" data-label="${label}" aria-label="${label}" aria-pressed="false"><span aria-hidden="true">${emoji}</span><span class="reactions-count" data-count="${name}">0</span></button>`,
      )
      .join("");

    const id = clientId();
    const load = (action, reaction) =>
      window.CAClient.callFunction("journal-reactions", {
        action,
        entry_id: entryId,
        client_id: id,
        reaction,
      });

    let holdPaint = false;
    load("list")
      .then(({ counts, mine }) => {
        if (!holdPaint) paint(bar, counts || {}, mine || []);
      })
      .catch(() => {});

    bar.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button || button.disabled || button.getAttribute("aria-pressed") === "true") return;
      const name = button.dataset.reaction;
      if (!reactions.some(([reaction]) => reaction === name)) return;
      const art = CATALOG[name]?.[2];
      button.disabled = true;
      holdPaint = true;
      const saved = load("add", name)
        .then((result) => ({ ok: true, result }))
        .catch(() => ({ ok: false }));
      play(button, art).then(() => saved).then((outcome) => {
        holdPaint = false;
        if (!outcome.ok) {
          button.disabled = false;
          return;
        }
        const previous = Number(button.querySelector("[data-count]")?.textContent) || 0;
        paint(bar, outcome.result.counts || {}, outcome.result.mine || []);
        const next = Number(button.querySelector("[data-count]")?.textContent) || 0;
        if (next > previous) thank(button);
      });
    });
  };

  const mountAll = () => {
    document.querySelectorAll("[data-entry-id]").forEach((article) => {
      void mount(article);
    });
  };

  const bindAllocate = (root) => {
    if (!root) return;
    const boxes = [...root.querySelectorAll('input[name="reaction_emojis"]')];
    if (!boxes.length) return;
    const sync = () => {
      const chosen = boxes.filter((box) => box.checked).map((box) => box.value);
      if (!chosen.length) {
        boxes.forEach((box) => {
          box.checked = DEFAULTS.includes(box.value);
        });
      }
    };
    boxes.forEach((box) => box.addEventListener("change", sync));
    sync();
  };

  const readAllocate = (form) => allocated(new FormData(form).getAll("reaction_emojis"));

  const writeAllocate = (form, value) => {
    const names = allocated(value);
    form?.querySelectorAll('input[name="reaction_emojis"]').forEach((box) => {
      box.checked = names.includes(box.value);
    });
  };

  const readCounts = (form) => {
    const counts = {};
    ALLOWLIST.forEach((name) => {
      const next = Number(form?.querySelector(`[name="reaction_count_${name}"]`)?.value);
      counts[name] = Number.isFinite(next) && next > 0 ? Math.trunc(next) : 0;
    });
    return counts;
  };

  const writeCounts = (form, value) => {
    const source = value && typeof value === "object" ? value : {};
    ALLOWLIST.forEach((name) => {
      const input = form?.querySelector(`[name="reaction_count_${name}"]`);
      if (!input) return;
      const next = Number(source[name]);
      input.value = String(Number.isFinite(next) && next > 0 ? Math.trunc(next) : 0);
    });
  };

  window.CAReactions = {
    mount,
    mountAll,
    allowlist: ALLOWLIST,
    defaults: DEFAULTS,
    catalog: CATALOG,
    cleanSet,
    allocated,
    bindAllocate,
    readAllocate,
    writeAllocate,
    readCounts,
    writeCounts,
  };
  if (!document.getElementById("journal-list")) mountAll();
  document.querySelectorAll("[data-reaction-allocate]").forEach((root) => bindAllocate(root));

  const tip = document.createElement("p");
  tip.className = "reaction-tip";
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  document.body.appendChild(tip);

  const reactionButton = (target) => target instanceof Element && target.closest(".reactions button");

  const showTip = (button) => {
    const label = button?.dataset.label;
    if (!label) {
      tip.hidden = true;
      return;
    }
    tip.textContent = label;
    tip.hidden = false;
    const buttonBox = button.getBoundingClientRect();
    const tipBox = tip.getBoundingClientRect();
    const left = Math.min(
      window.innerWidth - tipBox.width - 8,
      Math.max(8, buttonBox.left + buttonBox.width / 2 - tipBox.width / 2),
    );
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(8, buttonBox.top - tipBox.height - 8)}px`;
  };

  document.addEventListener("pointerover", (event) => {
    const button = reactionButton(event.target);
    if (button) showTip(button);
  });
  document.addEventListener("pointerout", (event) => {
    const button = reactionButton(event.target);
    if (!button) return;
    if (reactionButton(event.relatedTarget) === button) return;
    tip.hidden = true;
  });
  document.addEventListener("focusin", (event) => {
    const button = reactionButton(event.target);
    if (button) showTip(button);
  });
  document.addEventListener("focusout", (event) => {
    if (reactionButton(event.target)) tip.hidden = true;
  });
  window.addEventListener("scroll", () => {
    tip.hidden = true;
  }, true);
})();
