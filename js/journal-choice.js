window.CAJournalChoice = (() => {
  const CATEGORIES = {
    community: [],
    dev: ["AI", "Filmmaking", "Animation", "Creative Technology", "Artistic Practice", "Fitness"],
    anna: ["Child Development", "Activities", "Critical Engagement"],
    miki: ["Workshops", "Exhibitions", "Art Practice"],
  };

  const LABELS = {
    community: "Community Journal",
    dev: "Anis Ghebache · Journal",
    anna: "Anna Verdes · Journal",
    miki: "Miki Takekawa · Journal",
  };

  const selectedJournal = (root) => root.querySelector('input[name="journal"]:checked')?.value || "community";

  const categoryLabel = (value) => (value === "Art Practise" ? "Art Practice" : value || "");

  const fillCategories = (select, journal, current) => {
    const categories = CATEGORIES[journal] || [];
    const canonical = categoryLabel(current);
    const keep = canonical && categories.includes(canonical) ? canonical : "";
    select.innerHTML =
      `<option value="">Choose a category</option>` +
      categories.map((name) => `<option>${name}</option>`).join("");
    select.value = keep;
  };

  const bind = ({ form, field, select }) => {
    const sync = (current) => {
      const journal = selectedJournal(form);
      const personal = journal === "dev" || journal === "anna" || journal === "miki";
      field.hidden = !personal;
      select.required = personal;
      fillCategories(select, journal, personal ? current || select.value : "");
      if (!personal) select.value = "";
    };
    form.querySelectorAll('input[name="journal"]').forEach((input) => {
      input.addEventListener("change", () => sync());
    });
    return { sync, selectedJournal: () => selectedJournal(form) };
  };

  const placeLabel = (entry) => LABELS[entry.journal] || LABELS.community;

  return { CATEGORIES, LABELS, bind, placeLabel, categoryLabel };
})();
