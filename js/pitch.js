(() => {
  const form = document.getElementById("pitch-form");
  const statusEl = document.getElementById("pitch-status");
  const bodyField = document.getElementById("pitch-body");
  const countEl = document.getElementById("pitch-count");
  const sendButton = document.getElementById("pitch-send");
  if (!form || !statusEl || !bodyField || !countEl || !sendButton) return;

  const wordCount = (value) => {
    const words = String(value || "").trim().match(/\S+/g);
    return words ? words.length : 0;
  };

  const updateCount = () => {
    const count = wordCount(bodyField.value);
    const show = count > 150;
    countEl.hidden = !show;
    countEl.textContent = show ? `${count} words` : "";
  };

  bodyField.addEventListener("input", updateCount);
  updateCount();

  const payloadFrom = (data) => ({
    name: String(data.get("name") || "").trim(),
    email: String(data.get("email") || "").trim(),
    body: String(data.get("body") || "").trim(),
  });

  const mailBody = (entry, bodyText = entry.body) =>
    [`Name: ${entry.name}`, `Email: ${entry.email}`, "", bodyText].join("\n");

  const mailtoFor = (entry, body = mailBody(entry)) =>
    `mailto:anis@communityarts.org.uk?subject=${encodeURIComponent("Community Journalism pitch")}&body=${encodeURIComponent(body)}`;

  const storePitch = async (entry) => {
    const supabase = window.CAClient?.client?.();
    if (!supabase) throw new Error("Pitch storage is not connected.");
    const { error } = await supabase.from("journal_pitches").insert({
      name: entry.name,
      email: entry.email,
      body: entry.body,
    });
    if (error) throw error;
  };

  const addJournalLink = () => {
    statusEl.append(" ");
    const back = document.createElement("a");
    back.href = "/#journal";
    back.textContent = "Read recent dispatches";
    statusEl.append(back, ".");
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    if (String(data.get("company") || "")) return;
    const entry = payloadFrom(data);
    if (!entry.name || !entry.email) {
      statusEl.textContent = "Please add your name and email.";
      return;
    }
    if (!entry.body) {
      statusEl.textContent = "Please add a pitch or draft.";
      return;
    }

    sendButton.disabled = true;
    statusEl.textContent = "Sending…";
    try {
      if (!window.CAClient?.configured?.()) throw new Error("Pitch storage is not connected.");
      await storePitch(entry);
      form.reset();
      updateCount();
      statusEl.replaceChildren();
      statusEl.append("Saved to the desk queue. We will read it and reply by email.");
      addJournalLink();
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
      statusEl.append("Opened as a draft email. Send that email to complete the submission. ");
      const retry = document.createElement("a");
      retry.href = href;
      retry.textContent = "Open the email draft again";
      statusEl.append(retry, ".");
      addJournalLink();
      const link = document.createElement("a");
      link.href = href;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      sendButton.disabled = false;
    }
  });
})();
