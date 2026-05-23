import { normalizeSiteContent } from "./siteContentData";

const STORAGE_KEY = "copperstone-site-content-draft";
const PREVIEW_STORAGE_KEY = "copperstone-site-content-preview";
const PREVIEW_CURSOR_STORAGE_KEY = "copperstone-site-content-preview-cursor";
const CHANGE_EVENT = "copperstone-site-content-change";

export function readStoredSiteContent() {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function readStoredSiteContentWithFallback(defaultDraft) {
  return normalizeSiteContent(defaultDraft, readStoredSiteContent()) ?? defaultDraft;
}

export function readPreviewSiteContent() {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function readPreviewSiteContentWithFallback(defaultDraft) {
  return normalizeSiteContent(defaultDraft, readPreviewSiteContent()) ?? defaultDraft;
}

export function saveStoredSiteContent(nextContent) {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextContent));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function savePreviewSiteContent(nextContent) {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(nextContent));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearStoredSiteContent() {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearPreviewSiteContent() {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(PREVIEW_STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function readPreviewCursorState() {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(PREVIEW_CURSOR_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function savePreviewCursorState(nextCursor) {
  if (typeof window === "undefined") return;

  if (!nextCursor) {
    window.localStorage.removeItem(PREVIEW_CURSOR_STORAGE_KEY);
  } else {
    window.localStorage.setItem(PREVIEW_CURSOR_STORAGE_KEY, JSON.stringify(nextCursor));
  }

  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearPreviewCursorState() {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(PREVIEW_CURSOR_STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export { STORAGE_KEY, PREVIEW_STORAGE_KEY, PREVIEW_CURSOR_STORAGE_KEY, CHANGE_EVENT };