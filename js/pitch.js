(() => {
  const form = document.getElementById("pitch-form");
  const statusEl = document.getElementById("pitch-status");
  const kindInput = document.getElementById("pitch-kind");
  const pitchField = document.getElementById("pitch-field");
  const headlineField = document.getElementById("headline-field");
  const storyField = document.getElementById("story-field");
  const storyDraft = document.getElementById("story-draft");
  const storyCount = document.getElementById("story-count");
  const panel = document.getElementById("pitch-panel");
  if (!form || !statusEl) return;

  const wordCount = (value) => {
    const words = String(value || "").trim().match(/\S+/g);
    return words ? words.length : 0;
  };

  const setKind = (kind) => {
    const draft = kind === "draft";
    kindInput.value = draft ? "draft" : "pitch";
    pitchField.hidden = draft;
    headlineField.hidden = !draft;
    storyField.hidden = !draft;
    form.pitch.required = !draft;
    form.headline.required = draft;
    form.story.required = draft;
    document.querySelectorAll(".pitch-tab").forEach((tab) => {
      const selected = tab.dataset.kind === kindInput.value;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      if (selected) panel.setAttribute("aria-labelledby", tab.id);
    });
  };

  const updateCount = () => {
    const count = wordCount(storyDraft.value);
    const note = count && (count < 300 || count > 600) ? " · outside the usual 300–600 word range" : "";
    storyCount.textContent = `${count} word${count === 1 ? "" : "s"}${note}`;
  };

  document.querySelectorAll(".pitch-tab").forEach((tab) => {
    tab.addEventListener("click", () => setKind(tab.dataset.kind));
  });
  storyDraft.addEventListener("input", updateCount);
  setKind("pitch");
  updateCount();

  const payloadFrom = (data) => ({
    kind: data.get("kind") === "draft" ? "draft" : "pitch",
    name: String(data.get("name") || "").trim(),
    email: String(data.get("email") || "").trim(),
    background: String(data.get("background") || "").trim(),
    subject: String(data.get("subject") || "").trim(),
    byline_role: String(data.get("byline_role") || "").trim(),
    pitch: String(data.get("pitch") || "").trim(),
    headline: String(data.get("headline") || "").trim(),
    story: String(data.get("story") || "").trim(),
    consent: data.get("consent") === "on",
  });

  const mailBody = (entry, storyText = entry.story) => {
    const lines = [
      `Type: ${entry.kind === "draft" ? "Draft / full story" : "Pitch"}`,
      `Name: ${entry.name}`,
      `Email: ${entry.email}`,
      entry.background ? `Course or background: ${entry.background}` : "",
      `Garden, venue, or subject: ${entry.subject}`,
      `Proposed byline role: ${entry.byline_role}`,
      entry.kind === "pitch" ? `Pitch: ${entry.pitch}` : `Working headline: ${entry.headline}`,
      entry.kind === "draft" ? `Story draft:\n${storyText}` : "",
      "",
      "I confirm this work is accurate to the best of my knowledge, and that I have consent before naming residents or using identifiable photos.",
    ].filter(Boolean);
    return lines.join("\n");
  };

  const mailtoFor = (entry, body = mailBody(entry)) => {
    const subject = entry.kind === "draft" ? "Community Journalism draft" : "Community Journalism pitch";
    return `mailto:anis@communityarts.org.uk?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const storePitch = async (entry) => {
    const supabase = window.CAClient?.client?.();
    if (!supabase) throw new Error("Pitch storage is not connected.");
    const { error } = await supabase.from("journal_pitches").insert({
      kind: entry.kind,
      name: entry.name,
      email: entry.email,
      background: entry.background || null,
      subject: entry.subject,
      byline_role: entry.byline_role,
      pitch: entry.kind === "pitch" ? entry.pitch : null,
      headline: entry.kind === "draft" ? entry.headline : null,
      story: entry.kind === "draft" ? entry.story : null,
      consent: true,
    });
    if (error) throw error;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (String(data.get("company") || "")) return;
    const entry = payloadFrom(data);
    if (!entry.name || !entry.email || !entry.subject || !entry.byline_role) {
      statusEl.textContent = "Please add your name, email, subject, and proposed byline role.";
      return;
    }
    if (entry.kind === "pitch" && !entry.pitch) {
      statusEl.textContent = "Please add a short pitch of two or three sentences.";
      return;
    }
    if (entry.kind === "draft" && (!entry.headline || !entry.story)) {
      statusEl.textContent = "Please add a working headline and the story draft.";
      return;
    }
    if (!entry.consent) {
      statusEl.textContent = "Please confirm the consent and accuracy note before sending.";
      return;
    }

    statusEl.textContent = "Sending…";
    try {
      if (!window.CAClient?.configured?.()) throw new Error("Pitch storage is not connected.");
      await storePitch(entry);
      form.reset();
      setKind(entry.kind);
      updateCount();
      statusEl.textContent = "Received. We will read it and reply by email.";
    } catch {
      const fullBody = mailBody(entry);
      let href = mailtoFor(entry, fullBody);
      const fallback = document.getElementById("pitch-fallback");
      const fallbackText = document.getElementById("pitch-fallback-text");
      if (href.length > 1800) {
        if (fallback && fallbackText) {
          fallback.hidden = false;
          fallbackText.value = fullBody;
        }
        href = mailtoFor(entry, mailBody(entry, "[The full draft is shown on the pitch page. Please paste it into this email.]"));
      } else if (fallback) {
        fallback.hidden = true;
      }
      statusEl.replaceChildren();
      statusEl.append("The pitch store is not available just now, so an email draft has been opened. Send that email to complete the submission. ");
      const retry = document.createElement("a");
      retry.href = href;
      retry.textContent = "Open the email draft again";
      statusEl.append(retry, ".");
      const link = document.createElement("a");
      link.href = href;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  });
})();
