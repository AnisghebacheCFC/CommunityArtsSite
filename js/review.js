(() => {
  const ADMIN_EMAIL = "anis@communityarts.org.uk";
  const statusEl = document.getElementById("status");
  const loginForm = document.getElementById("login-form");
  const dashboard = document.getElementById("dashboard");
  const listEl = document.getElementById("list");
  const editor = document.getElementById("editor");
  const media = document.getElementById("entry-media");
  const bodyEl = document.getElementById("entry-body");

  let current = null;
  let supabase = null;
  try {
    supabase = window.CAClient?.client?.() || null;
  } catch {
    supabase = null;
  }

  const authErrorMessage = (error) => {
    const text = String(error?.message || "").toLowerCase();
    if (text.includes("invalid login") || text.includes("invalid_credentials")) {
      return "That password was not accepted.";
    }
    if (text.includes("email not confirmed")) {
      return "This administrator account is not confirmed yet.";
    }
    if (text.includes("too many") || text.includes("rate")) {
      return "Too many attempts. Wait a moment and try again.";
    }
    return "Login failed. Check the password and try again.";
  };

  const sessionToken = async () => {
    if (!supabase) return "";
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || "";
  };

  const callAdmin = async (payload, files) => {
    const accessToken = await sessionToken();
    if (!accessToken) throw new Error("Sign in first.");
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      apikey: window.CA.supabaseAnonKey,
    };
    let bodyPayload;
    if (files) {
      bodyPayload = files;
      if (!bodyPayload.has("action")) bodyPayload.set("action", payload.action);
      if (payload.id) bodyPayload.set("id", payload.id);
    } else {
      headers["Content-Type"] = "application/json";
      bodyPayload = JSON.stringify(payload);
    }
    const response = await fetch(window.CAClient.functionsUrl("moderate-journal"), {
      method: "POST",
      headers,
      body: bodyPayload,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Request failed.");
    return result;
  };

  const showLogin = () => {
    loginForm.hidden = false;
    dashboard.hidden = true;
    editor.hidden = true;
  };

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[char]);

  const entryPlace = (entry) => {
    const label = window.CAJournalChoice.placeLabel(entry);
    const category = window.CAJournalChoice.categoryLabel(entry.dev_category);
    return category ? `${label} · ${category}` : label;
  };

  const journalChoice = window.CAJournalChoice.bind({
    form: editor,
    field: document.getElementById("entry-category-field"),
    select: document.getElementById("entry-category"),
  });
  journalChoice.sync();
  const reactionField = document.getElementById("entry-reactions");
  const reactionCounts = document.getElementById("entry-reaction-counts");
  const syncReactions = () => {
    const community = journalChoice.selectedJournal() === "community";
    if (reactionField) reactionField.hidden = !community;
    if (reactionCounts) reactionCounts.hidden = !community;
  };
  editor.querySelectorAll('input[name="journal"]').forEach((input) => {
    input.addEventListener("change", syncReactions);
  });
  syncReactions();
  window.CAReactions?.bindAllocate(reactionField);

  let featuredHasImage = false;
  let featuredEntryId = "";

  const londonStamp = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const day = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date);
    return `${day}, ${time}`;
  };

  const fillEntryChoices = (entries) => {
    const select = document.getElementById("featured-entry");
    const current = select.value;
    select.innerHTML = `<option value="">None</option>${entries
      .map((entry) => `<option value="${escapeHtml(entry.id)}">${escapeHtml(entry.title || "Untitled")}</option>`)
      .join("")}`;
    if (featuredEntryId) select.value = featuredEntryId;
  };

  const loadFeatured = async () => {
    const preview = document.getElementById("featured-preview");
    const uploaded = document.getElementById("featured-uploaded");
    if (!preview || !window.CAClient?.configured()) return;
    try {
      const response = await fetch(window.CAClient.functionsUrl("featured-artwork"), {
        headers: {
          apikey: window.CA.supabaseAnonKey,
          Authorization: `Bearer ${window.CA.supabaseAnonKey}`,
        },
      });
      const record = await response.json();
      featuredHasImage = Boolean(record.image_url);
      featuredEntryId = record.journal_entry_id || "";
      preview.innerHTML = record.image_url
        ? `<img src="${escapeHtml(record.image_url)}" alt="${escapeHtml(record.alt || "Current featured artwork")}" />`
        : "<p class='status'>No featured artwork yet.</p>";
      uploaded.textContent = record.uploaded_at ? `Uploaded ${londonStamp(record.uploaded_at)}` : "";
      document.getElementById("featured-title").value = record.title || "";
      document.getElementById("featured-artist").value = record.artist || "";
      document.getElementById("featured-alt").value = record.alt || "";
      document.getElementById("featured-entry").value = record.journal_entry_id || "";
      document.getElementById("featured-show-title").checked = record.show_title !== false;
      document.getElementById("featured-show-credit").checked = record.show_credit !== false;
      document.getElementById("featured-show-date").checked = record.show_date !== false;
      document.getElementById("featured-show-time").checked = record.show_time !== false;
    } catch {
      preview.innerHTML = "<p class='status'>The current artwork could not be loaded.</p>";
    }
  };

  const showDashboard = async () => {
    loginForm.hidden = true;
    dashboard.hidden = false;
    await loadFeatured();
    const result = await callAdmin({ action: "list" });
    fillEntryChoices(result.entries || []);
    listEl.innerHTML = (result.entries || [])
      .map(
        (entry) => `<article class="journal-card">
        <time datetime="${escapeHtml(window.CAClient.dateInputValue(entry.entry_date))}">${escapeHtml(window.CAClient.formatDate(entry.entry_date))}</time>
        <h3>${escapeHtml(entry.title)}</h3>
        <p class="status">${escapeHtml(entry.status)} · ${escapeHtml(entryPlace(entry))}</p>
        <a href="#${escapeHtml(entry.id)}" data-id="${escapeHtml(entry.id)}">Edit</a>
      </article>`,
      )
      .join("") || "<p class='status'>No entries yet.</p>";
  };

  window.CA_handleLogin = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!supabase) {
      statusEl.textContent = window.supabase
        ? "Supabase is not configured."
        : "The sign-in library failed to load. Refresh and try again.";
      return false;
    }
    const password = new FormData(loginForm).get("password");
    if (!password) {
      statusEl.textContent = "Enter the administrator password.";
      return false;
    }
    statusEl.textContent = "Signing in…";
    const { error } = await supabase.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password,
    });
    if (error) {
      statusEl.textContent = authErrorMessage(error);
      return false;
    }
    loginForm.reset();
    statusEl.textContent = "";
    try {
      await showDashboard();
    } catch (err) {
      statusEl.textContent = err.message;
      showLogin();
    }
    return false;
  };

  loginForm.addEventListener("submit", (event) => {
    void window.CA_handleLogin(event);
  });

  const renderMedia = (entry) => {
    const images = (entry.image_urls || [])
      .map((src, i) => `<label><img src="${src}" alt="" /><input type="checkbox" name="remove_image" value="${entry.image_paths[i] || ""}" /> Remove image</label>`)
      .join("");
    const videos = (entry.video_urls || [])
      .map((src, i) => `<label><video controls src="${src}"></video><input type="checkbox" name="remove_video" value="${entry.video_paths[i] || ""}" /> Remove video</label>`)
      .join("");
    media.innerHTML = images + videos;
  };

  const openEntry = async (id) => {
    const result = await callAdmin({ action: "preview", id });
    current = result.entry;
    document.getElementById("entry-id").value = current.id;
    document.getElementById("entry-title").value = current.title;
    document.getElementById("entry-date").value = window.CAClient.dateInputValue(current.entry_date);
    bodyEl.innerHTML = current.body_html || "";
    document.getElementById("entry-embeds").value = (current.video_embeds || []).join("\n");
    const journal = current.journal === "dev" || current.journal === "anna" || current.journal === "miki" ? current.journal : "community";
    const journalInput = editor.querySelector(`input[name="journal"][value="${journal}"]`);
    if (journalInput) journalInput.checked = true;
    journalChoice.sync(current.dev_category || "");
    const reactionField = document.getElementById("entry-reactions");
    const reactionCounts = document.getElementById("entry-reaction-counts");
    if (reactionField) reactionField.hidden = journal !== "community";
    if (reactionCounts) reactionCounts.hidden = journal !== "community";
    window.CAReactions?.writeAllocate(editor, current.reaction_emojis);
    window.CAReactions?.writeCounts(editor, current.reaction_counts);
    renderMedia(current);
    editor.hidden = false;
    editor.scrollIntoView({ behavior: "smooth" });
  };

  document.querySelectorAll(".toolbar [data-cmd]").forEach((button) => {
    button.addEventListener("click", () => {
      document.execCommand(button.dataset.cmd, false);
      bodyEl.focus();
    });
  });

  document.getElementById("featured-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!data.get("image")?.size && !featuredHasImage) {
      statusEl.textContent = "Choose an image.";
      return;
    }
    statusEl.textContent = "Updating the featured artwork…";
    try {
      const result = await callAdmin({ action: "featured" }, data);
      statusEl.textContent = result.message || "Featured artwork updated.";
      event.currentTarget.querySelector("[name=image]").value = "";
      await loadFeatured();
    } catch (err) {
      statusEl.textContent = err.message;
    }
  });

  document.getElementById("feature-entry").addEventListener("click", () => {
    if (!current?.id) return;
    document.getElementById("featured-entry").value = current.id;
    document.getElementById("featured-title").value = document.getElementById("entry-title").value;
    document.getElementById("featured-form").scrollIntoView({ behavior: "smooth", block: "start" });
    statusEl.textContent = "Choose the artwork image, then set it as the featured artwork.";
  });

  document.getElementById("logout").addEventListener("click", async () => {
    if (supabase) await supabase.auth.signOut();
    current = null;
    showLogin();
    statusEl.textContent = "Signed out.";
  });

  listEl.addEventListener("click", (event) => {
    const link = event.target.closest("[data-id]");
    if (!link) return;
    event.preventDefault();
    openEntry(link.dataset.id).catch((err) => {
      statusEl.textContent = err.message;
    });
  });

  const saveEditor = async () => {
    const data = new FormData(editor);
    data.set("action", "update");
    data.set("body_html", bodyEl.innerHTML.trim());
    data.delete("reaction_emojis");
    if ((data.get("journal") || "community") === "community") {
      const chosen = window.CAReactions?.readAllocate(editor) || ["love", "inspired", "growth", "together"];
      chosen.forEach((name) => data.append("reaction_emojis", name));
    }
    const result = await callAdmin({ action: "update", id: data.get("id") }, data);
    current = result.entry;
    renderMedia(current);
    window.CAReactions?.writeCounts(editor, current.reaction_counts);
    return result;
  };

  editor.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const result = await saveEditor();
      statusEl.textContent = result.message || "Saved.";
      await showDashboard();
    } catch (err) {
      statusEl.textContent = err.message;
    }
  });

  const runAction = async (action) => {
    if (!current) return;
    if (action === "delete" && !confirm("Delete this entry permanently?")) return;
    try {
      if (action === "approve" && !editor.hidden) await saveEditor();
      const result = await callAdmin({ action, id: current.id });
      statusEl.textContent = result.message;
      if (action === "delete") {
        editor.hidden = true;
        current = null;
      } else if (result.entry) {
        current = result.entry;
      }
      await showDashboard();
    } catch (err) {
      statusEl.textContent = err.message;
    }
  };

  document.getElementById("approve").addEventListener("click", () => runAction("approve"));
  document.getElementById("unpublish").addEventListener("click", () => runAction("unpublish"));
  document.getElementById("reject").addEventListener("click", () => runAction("reject"));
  document.getElementById("delete").addEventListener("click", () => runAction("delete"));

  (async () => {
    if (!supabase) return;
    const token = await sessionToken();
    if (!token) return;
    try {
      await showDashboard();
    } catch {
      await supabase.auth.signOut();
      showLogin();
    }
  })();
})();
