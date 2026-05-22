import { supabase, hasSupabaseConfig } from "./supabase";
import { SITE_CONTENT_PAGE_ID, createDefaultSiteContent, normalizeSiteContent } from "./siteContentData";

const PUBLISH_EVENT = "copperstone-site-content-published";

export async function readPublishedSiteContent() {
  if (!hasSupabaseConfig || !supabase) return createDefaultSiteContent();

  const defaults = createDefaultSiteContent();
  const { data, error } = await supabase
    .from("site_content")
    .select("content")
    .eq("id", SITE_CONTENT_PAGE_ID)
    .maybeSingle();

  if (error || !data?.content) {
    return defaults;
  }

  return normalizeSiteContent(defaults, data.content);
}

export async function savePublishedSiteContent(content) {
  if (!hasSupabaseConfig || !supabase) {
    throw new Error("Supabase is not configured.");
  }

  const defaults = createDefaultSiteContent();
  const normalized = normalizeSiteContent(defaults, content);

  // Read current published content so we can snapshot it into versions
  const { data: currentRow, error: readErr } = await supabase
    .from("site_content")
    .select("content")
    .eq("id", SITE_CONTENT_PAGE_ID)
    .maybeSingle();

  if (readErr) {
    throw readErr;
  }

  // Try to record a version of the current published content
  if (currentRow?.content) {
    // Attempt to discover the current user id; supabase v2 provides auth.getUser(), v1 had auth.user()
    let userId = null;
    try {
      if (supabase.auth && typeof supabase.auth.getUser === "function") {
        const res = await supabase.auth.getUser();
        userId = res?.data?.user?.id ?? null;
      } else if (supabase.auth && typeof supabase.auth.user === "function") {
        const u = supabase.auth.user();
        userId = u?.id ?? null;
      }
    } catch (e) {
      // ignore; userId will remain null
    }

    await supabase.from("site_content_versions").insert({
      homepage_id: SITE_CONTENT_PAGE_ID,
      content: currentRow.content,
      created_by: userId,
      note: "snapshot before publish",
    });
  }

  const { error } = await supabase.from("site_content").upsert({
    id: SITE_CONTENT_PAGE_ID,
    content: normalized,
  });

  if (error) {
    throw error;
  }

  window.dispatchEvent(new Event(PUBLISH_EVENT));
  return normalized;
}

export { PUBLISH_EVENT };