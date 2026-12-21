(() => {
  const form = document.getElementById("pitch-form");
  const statusEl = document.getElementById("pitch-status");
  if (!form || !statusEl) return;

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

    statusEl.textContent = "Sending…";
    try {
      if (!window.CAClient?.configured?.()) throw new Error("Pitch storage is not connected.");
      await storePitch(entry);
      form.reset();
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
