const form = document.getElementById("submit-form");
const statusEl = document.getElementById("status");
const bodyEl = document.getElementById("body");
document.getElementById("started").value = String(Date.now());

document.querySelectorAll(".toolbar [data-cmd]").forEach((button) => {
  button.addEventListener("click", () => {
    document.execCommand(button.dataset.cmd, false);
    bodyEl.focus();
  });
});

const categoryField = document.getElementById("dev-category-field");
const categorySelect = form.querySelector('select[name="dev_category"]');
const journalChoice = categoryField && categorySelect && window.CAJournalChoice
  ? window.CAJournalChoice.bind({
      form,
      field: categoryField,
      select: categorySelect,
    })
  : null;
journalChoice?.sync();

const reactionField = document.getElementById("reaction-allocate") || form.querySelector("[data-reaction-allocate]");
const reactionCounts = form.querySelector("[data-reaction-counts]");
const syncReactions = () => {
  const journal = form.querySelector('input[name="journal"]:checked')?.value
    || form.querySelector('input[name="journal"]')?.value
    || "community";
  if (reactionField) reactionField.hidden = journal !== "community";
  if (reactionCounts) reactionCounts.hidden = journal !== "community";
};
form.querySelectorAll('input[name="journal"]').forEach((input) => {
  input.addEventListener("change", syncReactions);
});
syncReactions();
window.CAReactions?.bindAllocate(reactionField);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!window.CAClient.configured()) {
    statusEl.textContent = "Submissions are not connected yet. Add Supabase keys to js/config.js.";
    return;
  }

  const data = new FormData(form);
  data.set("body_html", bodyEl.innerHTML.trim());
  if (!data.get("body_html") || data.get("body_html") === "<br>") {
    statusEl.textContent = "Please add some writing before submitting.";
    return;
  }

  const journal = String(data.get("journal") || "community");
  data.delete("reaction_emojis");
  if (journal === "community") {
    const chosen = window.CAReactions?.readAllocate(form) || ["love", "inspired", "growth", "together"];
    chosen.forEach((name) => data.append("reaction_emojis", name));
  }

  statusEl.textContent = "Sending for review…";
  try {
    const response = await fetch(window.CAClient.functionsUrl("submit-journal"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${window.CA.supabaseAnonKey}`,
        apikey: window.CA.supabaseAnonKey,
      },
      body: data,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Submission failed.");
    form.reset();
    bodyEl.innerHTML = "";
    journalChoice?.sync();
    window.CAReactions?.writeAllocate(form, window.CAReactions.defaults);
    window.CAReactions?.writeCounts(form, {});
    syncReactions();
    statusEl.textContent = "Received. It will stay private until it is approved.";
  } catch (error) {
    statusEl.textContent = error.message;
  }
});
