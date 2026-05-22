import { supabase, hasSupabaseConfig } from "./supabase";
import { SITE_CONTENT_PAGE_ID, createDefaultSiteContent, normalizeSiteContent } from "./siteContentData";

const PUBLISH_EVENT = "copperstone-site-content-published";

async function getCurrentUserId() {
  if (!supabase?.auth) return null;

  try {
    if (typeof supabase.auth.getUser === "function") {
      const res = await supabase.auth.getUser();
      return res?.data?.user?.id ?? null;
    }

    if (typeof supabase.auth.user === "function") {
      const user = supabase.auth.user();
      return user?.id ?? null;
    }
  } catch {
    return null;
  }

  return null;
}

async function pruneSiteContentVersions(maxVersions = 10) {
  if (!hasSupabaseConfig || !supabase) return;

  const { data, error } = await supabase
    .from("site_content_versions")
    .select("id")
    .eq("homepage_id", SITE_CONTENT_PAGE_ID)
    .order("id", { ascending: false })
    .range(0, maxVersions);

  if (error) {
    throw error;
  }

  if (!data || data.length <= maxVersions) {
    return;
  }

  const idsToDelete = data.slice(maxVersions).map((row) => row.id);
  if (idsToDelete.length === 0) {
    return;
  }

  const { error: deleteError } = await supabase
    .from("site_content_versions")
    .delete()
    .in("id", idsToDelete);

  if (deleteError) {
    throw deleteError;
  }
}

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
    const userId = await getCurrentUserId();

    await supabase.from("site_content_versions").insert({
      homepage_id: SITE_CONTENT_PAGE_ID,
      content: currentRow.content,
      created_by: userId,
      note: "snapshot before publish",
    });

    await pruneSiteContentVersions(10);
  }

  const { error } = await supabase.from("site_content").upsert({
    id: SITE_CONTENT_PAGE_ID,
    content: normalized,
  });

  if (error) {
    throw error;
  }

  await pruneSiteContentVersions(10);

  window.dispatchEvent(new Event(PUBLISH_EVENT));
  return normalized;
}

export { PUBLISH_EVENT };

export async function listSiteContentVersions() {
  if (!hasSupabaseConfig || !supabase) return [];

  const { data, error } = await supabase
    .from("site_content_versions")
    .select("id, content, created_at, created_by, note")
    .order("id", { ascending: false })
    .limit(50);

  if (error) {
    throw error;
  }

  return data || [];
}

export async function restoreSiteContentVersion(versionId) {
  if (!hasSupabaseConfig || !supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data: versionRow, error: readErr } = await supabase
    .from("site_content_versions")
    .select("content")
    .eq("id", versionId)
    .maybeSingle();

  if (readErr) {
    throw readErr;
  }

  if (!versionRow?.content) {
    throw new Error("Version not found");
  }

  const defaults = createDefaultSiteContent();
  const normalized = normalizeSiteContent(defaults, versionRow.content);

  const { error: upsertErr } = await supabase.from("site_content").upsert({
    id: SITE_CONTENT_PAGE_ID,
    content: normalized,
  });

  if (upsertErr) {
    throw upsertErr;
  }

  await pruneSiteContentVersions(10);

  return normalized;
}

export async function saveSiteContentVersionSnapshot(content, note = "snapshot") {
  if (!hasSupabaseConfig || !supabase) {
    throw new Error("Supabase is not configured.");
  }

  const defaults = createDefaultSiteContent();
  const normalized = normalizeSiteContent(defaults, content);
  const createdBy = await getCurrentUserId();

  const { error } = await supabase.from("site_content_versions").insert({
    homepage_id: SITE_CONTENT_PAGE_ID,
    content: normalized,
    created_by: createdBy,
    note,
  });

  if (error) {
    throw error;
  }

  await pruneSiteContentVersions(10);

  return normalized;
}

export async function deleteSiteContentVersion(versionId) {
  if (!hasSupabaseConfig || !supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase.from("site_content_versions").delete().eq("id", versionId);

  if (error) {
    throw error;
  }

  await pruneSiteContentVersions(10);
}