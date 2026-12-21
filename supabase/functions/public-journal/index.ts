import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { signMedia } from "../_shared/media.ts";
import { reactionSet } from "../_shared/journal.ts";

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const presentApproved = async (
  supabase: ReturnType<typeof createClient>,
  entry: Record<string, unknown>,
) => {
  const imageUrls = await signMedia(supabase, (entry.image_paths as string[]) || []);
  const videoUrls = await signMedia(supabase, (entry.video_paths as string[]) || []);
  return {
    id: entry.id,
    title: entry.title,
    entry_date: entry.entry_date,
    excerpt: entry.excerpt,
    body_html: entry.body_html,
    journal: entry.journal || "community",
    dev_category: entry.dev_category || null,
    video_embeds: entry.video_embeds || [],
    image_urls: imageUrls,
    video_urls: videoUrls,
    featured_path: imageUrls[0] || null,
    author_name: entry.author_name || null,
    author_role: entry.author_role || null,
    reaction_emojis: reactionSet(entry.reaction_emojis),
  };
};

const ENTRY_COLUMNS =
  "id, title, entry_date, excerpt, body_html, image_paths, video_paths, video_embeds, journal, dev_category, status";
const LIST_COLUMNS =
  "id, title, entry_date, excerpt, image_paths, video_paths, video_embeds, journal, dev_category, status";

const selectWithFallback = async (
  supabase: ReturnType<typeof createClient>,
  columns: string,
  apply: (selection: string) => PromiseLike<{ data: unknown; error: unknown }>,
) => {
  const attempts = [
    `${columns}, reaction_emojis, author_name, author_role`,
    `${columns}, reaction_emojis`,
    columns,
  ];
  let last = { data: null as unknown, error: null as unknown };
  for (const selection of attempts) {
    last = await apply(selection);
    if (!last.error) return last;
  }
  return last;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const payload = await req.json().catch(() => ({ action: "list" }));
  const { action, id } = payload;
  const journal =
    payload.journal === "dev" || payload.journal === "anna" || payload.journal === "miki" || payload.journal === "community"
      ? payload.journal
      : "community";

  if (action === "get") {
    if (!id) return json(400, { error: "Missing entry id." });
    const { data, error } = await selectWithFallback(supabase, ENTRY_COLUMNS, (selection) =>
      supabase
        .from("journal_entries")
        .select(selection)
        .eq("id", id)
        .eq("status", "approved")
        .maybeSingle(),
    );
    if (error) return json(500, { error: "Could not load the entry." });
    if (!data) return json(404, { error: "This entry is not published." });
    return json(200, { entry: await presentApproved(supabase, data as Record<string, unknown>) });
  }

  const { data, error } = await selectWithFallback(supabase, LIST_COLUMNS, (selection) =>
    supabase
      .from("journal_entries")
      .select(selection)
      .eq("status", "approved")
      .eq("journal", journal)
      .order("entry_date", { ascending: false }),
  );
  if (error) return json(500, { error: "Could not load the journal." });
  const entries = await Promise.all(((data as Record<string, unknown>[]) || []).map((entry) => presentApproved(supabase, entry)));
  return json(200, { entries });
});
