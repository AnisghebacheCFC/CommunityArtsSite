export const DEV_CATEGORIES = [
  "AI",
  "Filmmaking",
  "Animation",
  "Creative Technology",
  "Artistic Practice",
  "Fitness",
] as const;

export const ANNA_CATEGORIES = [
  "Child Development",
  "Activities",
  "Critical Engagement",
] as const;

export const MIKI_CATEGORIES = ["Workshops", "Exhibitions", "Art Practise"] as const;

const PERSONAL = {
  dev: { label: "Anis Ghebache · Journal", categories: DEV_CATEGORIES },
  anna: { label: "Anna Verdes · Journal", categories: ANNA_CATEGORIES },
  miki: { label: "Miki Takekawa · Journal", categories: MIKI_CATEGORIES },
} as const;

export const journalLabel = (journal: string, category?: string | null) => {
  if (journal === "community" || !journal) return "Community Journal";
  const place = PERSONAL[journal as keyof typeof PERSONAL];
  if (!place) return "Journal";
  return category ? `${place.label} · ${category}` : place.label;
};

export const REACTION_ALLOWLIST = ["love", "applaud", "inspired", "growth", "together"] as const;
export const REACTION_DEFAULTS = ["love", "inspired", "growth", "together"];

export const reactionSet = (value: unknown) => {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(/[\s,]+/);
  const seen = new Set<string>();
  for (const item of raw) {
    const name = String(item || "").trim().toLowerCase();
    if ((REACTION_ALLOWLIST as readonly string[]).includes(name)) seen.add(name);
  }
  const names = REACTION_ALLOWLIST.filter((name) => seen.has(name));
  return names.length ? names : [...REACTION_DEFAULTS];
};

const asCountMap = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

export const emptyReactionCounts = () =>
  Object.fromEntries(REACTION_ALLOWLIST.map((name) => [name, 0])) as Record<string, number>;

export const reactionOffsets = (value: unknown) => {
  const source = asCountMap(value);
  const counts = emptyReactionCounts();
  for (const name of REACTION_ALLOWLIST) {
    const next = Number(source[name]);
    counts[name] = Number.isFinite(next) ? Math.trunc(next) : 0;
  }
  return counts;
};

export const reactionCountsFromForm = (form: FormData) => {
  const counts = emptyReactionCounts();
  for (const name of REACTION_ALLOWLIST) {
    const next = Number(form.get(`reaction_count_${name}`));
    counts[name] = Number.isFinite(next) && next > 0 ? Math.trunc(next) : 0;
  }
  return counts;
};

export const displayedReactionCounts = (
  visitor: Record<string, number>,
  offsets: Record<string, number>,
) => {
  const counts = emptyReactionCounts();
  for (const name of REACTION_ALLOWLIST) {
    counts[name] = Math.max(0, (visitor[name] || 0) + (offsets[name] || 0));
  }
  return counts;
};

export const offsetsFromDisplayed = (
  displayed: Record<string, number>,
  visitor: Record<string, number>,
) => {
  const counts = emptyReactionCounts();
  for (const name of REACTION_ALLOWLIST) {
    counts[name] = (displayed[name] || 0) - (visitor[name] || 0);
  }
  return counts;
};

export const journalFields = (journalRaw: string, categoryRaw: string) => {
  const journal = journalRaw === "dev" || journalRaw === "anna" || journalRaw === "miki" || journalRaw === "community" ? journalRaw : "";
  if (!journal) return { error: "Choose a journal." };
  if (journal === "community") return { journal, dev_category: null };
  const place = PERSONAL[journal];
  const category = categoryRaw.trim();
  if (!place.categories.includes(category as never)) {
    return { error: "Choose a category." };
  }
  return { journal, dev_category: category };
};
