import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Eye, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import {
  ABOUT_CONTENT,
  BENEFITS,
  BUSINESS_INFO,
  CONTACT_CONTENT,
  CONTACT_METHODS,
  HERO_CONTENT,
  NAV_LINKS,
  PROJECTS_NOTE,
  SERVICE_OPTIONS,
  SERVICES,
  SOCIAL_LINKS,
  TESTIMONIALS,
} from "../content/siteContent";
import { deleteSiteContentVersion, listSiteContentVersions, restoreSiteContentVersion, readPublishedSiteContent, savePublishedSiteContent, saveSiteContentVersionSnapshot } from "../lib/siteContentApi";
import { clearPreviewSiteContent, clearStoredSiteContent, readStoredSiteContent, readStoredSiteContentWithFallback, savePreviewCursorState, savePreviewSiteContent, saveStoredSiteContent } from "../lib/siteContentStorage";
import { createDefaultSiteContent } from "../lib/siteContentData";

const C = "#C87533";
const DARK = "#070605";
const GRAY = "#5F564D";
const BORDER = "#E2D1B6";
const COMPACT_BREAKPOINT = 1100;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getSectionFromFieldPath(fieldPath) {
  if (!fieldPath || typeof fieldPath !== "string") return null;

  if (fieldPath.startsWith("hero:")) return "hero";
  if (fieldPath.startsWith("business:")) return "business";
  if (fieldPath.startsWith("benefits[")) return "benefits";
  if (fieldPath.startsWith("services[")) return "services";
  if (fieldPath.startsWith("servicesHeader:")) return "services";
  if (fieldPath.startsWith("projectsHeader:")) return "projects";
  if (fieldPath.startsWith("about:")) return "about";
  if (fieldPath.startsWith("testimonials[")) return "testimonials";
  if (fieldPath.startsWith("testimonialsHeader:")) return "testimonials";
  if (fieldPath.startsWith("contact:")) return "contact";
  if (fieldPath.startsWith("contactMethods[")) return "contact";
  if (fieldPath.startsWith("lists.")) return "lists";

  return null;
}

const LABELED_FIELD_MAP = {
  hero: {
    "Eyebrow": "eyebrow",
    "Title line one": "titleLineOne",
    "Title accent": "titleAccent",
    "Hero body": "body",
    "Primary CTA": "primaryCta",
    "Secondary CTA": "secondaryCta",
  },
  business: {
    "Brand primary": "brandPrimary",
    "Brand secondary": "brandSecondary",
    "Phone display": "phoneDisplay",
    "Availability label": "availabilityLabel",
    "Footer tagline": "footerTagline",
  },
  about: {
    "Eyebrow": "eyebrow",
    "Title line one": "titleLineOne",
    "Title accent": "titleAccent",
    "About body": "body",
    "Emphasis": "emphasis",
    "CTA label": "cta",
    "Bullets": "bullets",
  },
  contact: {
    "Eyebrow": "eyebrow",
    "Title line one": "titleLineOne",
    "Title accent": "titleAccent",
    "Contact body": "body",
  },
};

const SECTION_DRAFT_KEY = {
  hero: "hero",
  business: "businessInfo",
  about: "about",
  contact: "contact",
};

const MULTILINE_LABELED_KEYS = new Set(["body", "emphasis", "bullets"]);
const MULTILINE_INDEXED_SUBKEYS = new Set(["desc", "items", "quote"]);

function parseFieldPath(fieldPath) {
  if (!fieldPath || typeof fieldPath !== "string") return null;
  if (fieldPath.includes(":")) {
    const [section, ...labelParts] = fieldPath.split(":");
    return { type: "labeled", section, label: labelParts.join(":") };
  }
  const indexMatch = fieldPath.match(/^([a-zA-Z]+)\[(\d+)\]\.(.+)$/);
  if (indexMatch) {
    return { type: "indexed", section: indexMatch[1], index: parseInt(indexMatch[2], 10), subkey: indexMatch[3] };
  }
  if (fieldPath.startsWith("lists.")) {
    return { type: "list", section: fieldPath.slice("lists.".length) };
  }
  return null;
}

function getDraftValueByPath(draft, fieldPath) {
  const parsed = parseFieldPath(fieldPath);
  if (!parsed || !draft) return "";
  if (parsed.type === "labeled") {
    const sectionKey = SECTION_DRAFT_KEY[parsed.section];
    const fieldKey = LABELED_FIELD_MAP[parsed.section]?.[parsed.label];
    if (!sectionKey || !fieldKey) return "";
    const value = draft[sectionKey]?.[fieldKey];
    if (Array.isArray(value)) return value.join("\n");
    return value ?? "";
  }
  if (parsed.type === "indexed") {
    const item = draft[parsed.section]?.[parsed.index];
    if (!item) return "";
    const value = item[parsed.subkey];
    if (Array.isArray(value)) return value.join("\n");
    return value ?? "";
  }
  if (parsed.type === "list") {
    const value = draft[parsed.section];
    if (Array.isArray(value)) return value.join("\n");
    return value ?? "";
  }
  return "";
}

function isMultilineFieldPath(fieldPath) {
  const parsed = parseFieldPath(fieldPath);
  if (!parsed) return false;
  if (parsed.type === "labeled") {
    const fieldKey = LABELED_FIELD_MAP[parsed.section]?.[parsed.label];
    return MULTILINE_LABELED_KEYS.has(fieldKey);
  }
  if (parsed.type === "indexed") {
    return MULTILINE_INDEXED_SUBKEYS.has(parsed.subkey);
  }
  if (parsed.type === "list") {
    return true;
  }
  return false;
}

function setDraftValueByPath(setDraft, fieldPath, value) {
  const parsed = parseFieldPath(fieldPath);
  if (!parsed) return;
  setDraft((current) => {
    let next = current;
    if (parsed.type === "labeled") {
      const sectionKey = SECTION_DRAFT_KEY[parsed.section];
      const fieldKey = LABELED_FIELD_MAP[parsed.section]?.[parsed.label];
      if (!sectionKey || !fieldKey) return current;
      const currentValue = current[sectionKey]?.[fieldKey];
      const newValue = Array.isArray(currentValue)
        ? value.split("\n").map((entry) => entry.trim()).filter(Boolean)
        : value;
      next = { ...current, [sectionKey]: { ...current[sectionKey], [fieldKey]: newValue } };
    } else if (parsed.type === "indexed") {
      const list = current[parsed.section];
      if (!Array.isArray(list)) return current;
      const item = list[parsed.index];
      if (!item) return current;
      const currentSubvalue = item[parsed.subkey];
      const newSubvalue = Array.isArray(currentSubvalue)
        ? value.split("\n").map((entry) => entry.trim()).filter(Boolean)
        : value;
      const newList = [...list];
      newList[parsed.index] = { ...item, [parsed.subkey]: newSubvalue };
      next = { ...current, [parsed.section]: newList };
    } else if (parsed.type === "list") {
      const newList = value.split("\n").map((entry) => entry.trim()).filter(Boolean);
      next = { ...current, [parsed.section]: newList };
    } else {
      return current;
    }
    saveStoredSiteContent(next);
    return next;
  });
}

class SectionEditorErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    if (typeof console !== "undefined") {
      console.error("[SiteContentManager] render error:", error, info);
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ background: "#fff", border: `2px solid ${C}`, borderRadius: 14, padding: 18, color: DARK }}>
          <div style={{ color: C, fontWeight: 900, marginBottom: 6 }}>Section editor crashed</div>
          <div style={{ fontSize: 13, color: GRAY, marginBottom: 10 }}>
            Open DevTools (F12) → Console for the full stack. Quick reset: click below.
          </div>
          <pre style={{ background: "#faf7f1", border: `1px solid ${BORDER}`, borderRadius: 8, padding: 10, fontSize: 12, overflowX: "auto", maxHeight: 200 }}>
            {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
          </pre>
          <button
            type="button"
            onClick={() => {
              try { window.localStorage.removeItem("copperstone-site-content-draft"); } catch {}
              try { window.localStorage.removeItem("copperstone-site-content-preview"); } catch {}
              try { window.localStorage.removeItem("copperstone-site-content-preview-cursor"); } catch {}
              window.location.reload();
            }}
            style={{ marginTop: 10, background: C, color: "#fff", border: "none", borderRadius: 8, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}
          >
            Clear cached draft & reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function useViewportWidth() {
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 1440 : window.innerWidth));

  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return width;
}

function updateSection(setDraft, section, key, value) {
  setDraft((current) => {
    const nextDraft = {
      ...current,
      [section]: {
        ...current[section],
        [key]: value,
      },
    };
    saveStoredSiteContent(nextDraft);
    return nextDraft;
  });
}

function updateListItem(setDraft, section, index, updater) {
  setDraft((current) => {
    const nextList = [...current[section]];
    nextList[index] = updater(nextList[index]);
    const nextDraft = { ...current, [section]: nextList };
    saveStoredSiteContent(nextDraft);
    return nextDraft;
  });
}

function addListItem(setDraft, section, item) {
  setDraft((current) => {
    const nextDraft = {
      ...current,
      [section]: [...current[section], item],
    };
    saveStoredSiteContent(nextDraft);
    return nextDraft;
  });
}

function removeListItem(setDraft, section, index) {
  setDraft((current) => {
    const nextDraft = {
      ...current,
      [section]: current[section].filter((_, listIndex) => listIndex !== index),
    };
    saveStoredSiteContent(nextDraft);
    return nextDraft;
  });
}

function SectionCard({ title, subtitle, isOpen, onToggle, children, onResetSection, onAdd, cardRef, recentlyOpened }) {
  return (
    <div ref={cardRef} className={recentlyOpened ? "section-card-pulse" : undefined} style={{ background: "#fff", border: `1px solid ${recentlyOpened ? C : BORDER}`, borderRadius: 14, overflow: "hidden", transition: "border-color 0.3s ease" }}>
      <button
        type="button"
        onClick={onToggle}
        style={{
          width: "100%",
          padding: "16px 18px",
          border: "none",
          background: "#fff",
          cursor: "pointer",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          textAlign: "left",
        }}
      >
        <div>
          <div style={{ color: C, fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>{title}</div>
          <div style={{ color: GRAY, fontSize: 13, marginTop: 4 }}>{subtitle}</div>
        </div>
        {isOpen ? <ChevronUp size={18} color={C} /> : <ChevronDown size={18} color={C} />}
      </button>
      {isOpen && (
        <div style={{ borderTop: `1px solid ${BORDER}`, padding: 18 }}>
          {children}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
            {onAdd}
            {onResetSection}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SiteContentManager() {
  const viewportWidth = useViewportWidth();
  const isCompact = viewportWidth < COMPACT_BREAKPOINT;
  const [draft, setDraft] = useState(() => readStoredSiteContentWithFallback(createDefaultSiteContent()));
  const [activeSection, setActiveSection] = useState("hero");
  const [previewSection, setPreviewSection] = useState("hero");
  const [status, setStatus] = useState("Edit a section, preview the live site, then publish when it looks right.");
  const [lastSaved, setLastSaved] = useState("");
  const [versions, setVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const previewPanelRef = useRef(null);
  const [activeFieldLabel, setActiveFieldLabel] = useState("Hero · Eyebrow");
  const [activeFieldPath, setActiveFieldPath] = useState("hero:Eyebrow");
  const [compactPreviewReservedHeight, setCompactPreviewReservedHeight] = useState(320);
  const [recentlyOpenedSection, setRecentlyOpenedSection] = useState(null);
  const sectionCardRefs = useRef({});
  const editorPanelRef = useRef(null);

  useEffect(() => {
    if (!isCompact) return;
    const previewNode = previewPanelRef.current;
    if (!previewNode || typeof ResizeObserver === "undefined") return;

    const measure = () => {
      const measured = Math.ceil(previewNode.getBoundingClientRect().height) + 24;
      setCompactPreviewReservedHeight((current) => (current === measured ? current : measured));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(previewNode);
    return () => observer.disconnect();
  }, [isCompact]);

  const sectionCount = useMemo(() => Object.keys(createDefaultSiteContent()).length, []);
  const gridCols = (columns) => (isCompact ? "1fr" : columns);
  const previewSectionMap = {
    hero: "hero",
    business: "hero",
    benefits: "benefits",
    services: "services",
    projects: "projects",
    about: "about",
    testimonials: "testimonials",
    contact: "contact",
    lists: "contact",
  };
  const sectionLabelMap = {
    hero: "Hero",
    business: "Business Info",
    benefits: "Benefits",
    services: "Services",
    projects: "Projects",
    about: "About",
    testimonials: "Testimonials",
    contact: "Contact",
    lists: "Lists",
    history: "Version history",
  };
  const activeSectionLabel = sectionLabelMap[activeSection] ?? "Hero";
  const openEditorSection = (section) => {
    setActiveSection(section);
    setPreviewSection(previewSectionMap[section] ?? "hero");
    if (section === "history") {
      loadVersions();
    }
  };
  const layoutStyle = {
    display: isCompact ? "block" : "grid",
    gridTemplateColumns: isCompact ? undefined : "minmax(420px, 0.78fr) minmax(720px, 1.22fr)",
    gap: isCompact ? 0 : 18,
    width: "100%",
    minHeight: "100vh",
    overflow: "hidden",
    position: "relative",
  };

  const loadVersions = async () => {
    try {
      setVersionsLoading(true);
      setStatus("Loading versions...");
      const rows = await listSiteContentVersions();
      setVersions(rows);
      setStatus(`Loaded ${rows.length} version${rows.length === 1 ? "" : "s"}`);
    } catch (error) {
      setStatus(`Failed to load versions: ${error.message}`);
      alert(`Failed to load versions: ${error.message}`);
    } finally {
      setVersionsLoading(false);
    }
  };

  const focusPreviewPanel = (message) => {
    setStatus(message);
  };

  const describeFocusedField = (target) => {
    const fieldName = target?.dataset?.previewField || target?.placeholder || target?.getAttribute?.("aria-label") || target?.name || target?.type || "field";
    return {
      label: `${activeSectionLabel} · ${fieldName}`,
      path: target?.dataset?.previewField || `${activeSection}:${fieldName}`,
    };
  };

  const handleEditorFocusCapture = (event) => {
    const { label, path } = describeFocusedField(event.target);
    const selectionStart = typeof event.target.selectionStart === "number" ? event.target.selectionStart : 0;
    const selectionEnd = typeof event.target.selectionEnd === "number" ? event.target.selectionEnd : selectionStart;
    setActiveFieldLabel(label);
    setActiveFieldPath(path);
    savePreviewCursorState({ fieldPath: path, position: selectionStart, selectionEnd });
    setStatus(`Editing ${label}. The preview follows the live cursor.`);
  };

  const handleEditorCursorCapture = (event) => {
    const target = event.target;
    if (!target || typeof target.selectionStart !== "number") return;

    const fieldName = target.dataset?.previewField || target.placeholder || target.getAttribute?.("aria-label") || target.name || target.type || "field";
    const fieldPath = target.dataset?.previewField || `${activeSection}:${fieldName}`;
    const selectionStart = target.selectionStart;
    const selectionEnd = typeof target.selectionEnd === "number" ? target.selectionEnd : selectionStart;

    setActiveFieldLabel(`${activeSectionLabel} · ${fieldName}`);
    setActiveFieldPath(fieldPath);
    savePreviewCursorState({ fieldPath, position: selectionStart, selectionEnd });
  };

  useEffect(() => {
    const node = sectionCardRefs.current?.[activeSection];
    const container = editorPanelRef.current;
    if (!node || !container || isCompact) return;

    const animationFrame = window.requestAnimationFrame(() => {
      const top = Math.max(0, node.offsetTop - 16);
      if (typeof container.scrollTo === "function") {
        container.scrollTo({ top, behavior: "auto" });
      }
    });

    return () => window.cancelAnimationFrame(animationFrame);
  }, [activeSection, isCompact]);

  useEffect(() => {
    const handlePreviewFieldClick = (event) => {
      if (event?.data?.type !== "copperstone-preview-field-click") return;

      const fieldPath = event?.data?.fieldPath;
      const nextSection = getSectionFromFieldPath(fieldPath);
      if (!nextSection) return;

      setActiveSection(nextSection);
      setRecentlyOpenedSection(nextSection);
      window.setTimeout(() => {
        setRecentlyOpenedSection((current) => (current === nextSection ? null : current));
      }, 1600);

      const labelPart = fieldPath.includes(":")
        ? fieldPath.split(":").slice(1).join(":")
        : fieldPath.replace(/^[a-zA-Z]+\[\d+\]\./, "").replace(/^lists\./, "");
      const nextLabel = `${sectionLabelMap[nextSection] ?? nextSection} · ${labelPart}`;
      setActiveFieldLabel(nextLabel);
      setActiveFieldPath(fieldPath);
      setStatus(`Opened ${sectionLabelMap[nextSection] ?? nextSection} editor from the preview — type to edit.`);

      const escapedPath = fieldPath.replace(/"/g, '\\"');
      const focusMatchingInput = (attempt) => {
        const target = document.querySelector(`[data-preview-field="${escapedPath}"]`);
        if (!target) {
          if (attempt < 12) {
            window.requestAnimationFrame(() => focusMatchingInput(attempt + 1));
          }
          return;
        }
        if (typeof target.focus === "function") {
          target.focus({ preventScroll: true });
          const valueLength = typeof target.value === "string" ? target.value.length : 0;
          if (typeof target.setSelectionRange === "function" && valueLength > 0) {
            try {
              target.setSelectionRange(valueLength, valueLength);
            } catch {
              // ignore selection failures on inputs that don't support it
            }
          }
        }
        if (typeof target.scrollIntoView === "function") {
          target.scrollIntoView({ block: "nearest", behavior: "instant" });
        }
        target.classList.add("preview-link-pulse");
        window.setTimeout(() => target.classList.remove("preview-link-pulse"), 1400);
      };
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => focusMatchingInput(0));
      });
    };

    window.addEventListener("message", handlePreviewFieldClick);
    return () => window.removeEventListener("message", handlePreviewFieldClick);
  }, []);

  const handleRestoreVersion = async (versionId) => {
    if (!confirm("Restore this version to the published homepage and admin draft?")) return;

    try {
      await saveSiteContentVersionSnapshot(draft, "snapshot before restore");
      const normalized = await restoreSiteContentVersion(versionId);
      setDraft(normalized);
      saveStoredSiteContent(normalized);
      clearPreviewSiteContent();
      setStatus("Version restored and applied to draft and published site.");
      setLastSaved(new Date().toLocaleString());
      await loadVersions();
    } catch (error) {
      setStatus(`Restore failed: ${error.message}`);
      alert(`Restore failed: ${error.message}`);
    }
  };

  const handlePreviewVersion = (versionContent) => {
    savePreviewSiteContent(versionContent);
    focusPreviewPanel(`Preview updated to the selected version. You are now viewing ${activeSectionLabel}.`);
  };
  const handlePreviewCurrentDraft = () => {
    clearPreviewSiteContent();
    focusPreviewPanel(`Preview updated to the current draft. You are now viewing ${activeSectionLabel}.`);
  };

  const handleDeleteVersion = async (versionId) => {
    if (!confirm("Delete this saved version? This cannot be undone.")) return;

    try {
      await deleteSiteContentVersion(versionId);
      setStatus("Version deleted.");
      clearPreviewSiteContent();
      await loadVersions();
    } catch (error) {
      setStatus(`Delete failed: ${error.message}`);
      alert(`Delete failed: ${error.message}`);
    }
  };

  useEffect(() => {
    if (!isCompact) {
      const node = sectionCardRefs.current?.[activeSection];
      if (node) {
        node.scrollIntoView({ block: "start", behavior: "auto" });
      }
    }
  }, [isCompact]);

  useEffect(() => {
    if (readStoredSiteContent()) return;

    let ignore = false;
    const loadPublished = async () => {
      const publishedContent = await readPublishedSiteContent();
      if (!ignore) {
        setDraft(publishedContent);
      }
    };

    loadPublished();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    const run = async () => {
      try {
        const rows = await listSiteContentVersions();
        if (!ignore) {
          setVersions(rows);
        }
      } catch {
        if (!ignore) {
          setVersions([]);
        }
      }
    };

    run();

    return () => {
      ignore = true;
    };
  }, []);

  const handlePublish = () => {
    saveStoredSiteContent(draft);
    savePublishedSiteContent(draft)
      .then((normalized) => {
        setDraft(normalized);
        saveStoredSiteContent(normalized);
        setStatus("Draft published to Supabase. The public site will use the saved version.");
        setLastSaved(new Date().toLocaleString());
        window.location.reload();
      })
      .catch((error) => {
        alert(`Failed to publish site copy: ${error.message}`);
        setStatus("Publish failed. The draft is still saved locally.");
      });
  };

  const handleResetAll = () => {
    const defaults = createDefaultSiteContent();
    setDraft(defaults);
    clearStoredSiteContent();
    setStatus("Reset to the default Copperstone site copy.");
    setLastSaved("");
  };

  const fieldStyle = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: `1px solid ${BORDER}`,
    boxSizing: "border-box",
    fontFamily: "inherit",
    fontSize: 14,
    color: DARK,
    background: "#fff",
  };

  const textareaStyle = {
    ...fieldStyle,
    minHeight: 92,
    resize: "vertical",
  };

  const sectionButtonStyle = (sectionName) => ({
    padding: "10px 14px",
    borderRadius: 999,
    border: "1px solid transparent",
    background: activeSection === sectionName ? C : "#fff",
    color: activeSection === sectionName ? "#fff" : DARK,
    cursor: "pointer",
    fontWeight: 800,
  });

  return (
    <div style={layoutStyle}>
      <div
        ref={editorPanelRef}
        style={{
          position: isCompact ? "relative" : "sticky",
          top: 0,
          minWidth: 0,
          height: isCompact ? "auto" : "100vh",
          background: "#f8f1e8",
          zIndex: 2,
          overflowY: "auto",
          boxShadow: isCompact ? "none" : "2px 0 12px rgba(0,0,0,0.08)",
        }}
      >
        <div
          onFocusCapture={handleEditorFocusCapture}
          onClickCapture={handleEditorCursorCapture}
          onKeyUpCapture={handleEditorCursorCapture}
          onSelectCapture={handleEditorCursorCapture}
          onInputCapture={handleEditorCursorCapture}
          style={{ display: "flex", flexDirection: "column", gap: 14, padding: 20, minHeight: "100%", scrollPaddingTop: 20 }}
        >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 12, marginBottom: 10 }}>
          <div>
            <div style={{ color: C, fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>Editing</div>
            <h3 style={{ margin: "4px 0 0", color: DARK }}>{activeSectionLabel}</h3>
          </div>
        </div>

        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ color: C, fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase" }}>Site Content</div>
              <h3 style={{ margin: "4px 0 0", color: DARK }}>Section editor</h3>
            </div>
            <div style={{ color: GRAY, fontSize: 13 }}>{lastSaved ? `Last published: ${lastSaved}` : `${sectionCount} editable sections ready`}</div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
            <button type="button" onClick={() => openEditorSection("hero")} style={sectionButtonStyle("hero")}>Hero</button>
            <button type="button" onClick={() => openEditorSection("business")} style={sectionButtonStyle("business")}>Business Info</button>
            <button type="button" onClick={() => openEditorSection("benefits")} style={sectionButtonStyle("benefits")}>Benefits</button>
            <button type="button" onClick={() => openEditorSection("services")} style={sectionButtonStyle("services")}>Services</button>
            <button type="button" onClick={() => openEditorSection("projects")} style={sectionButtonStyle("projects")}>Projects</button>
            <button type="button" onClick={() => openEditorSection("about")} style={sectionButtonStyle("about")}>About</button>
            <button type="button" onClick={() => openEditorSection("testimonials")} style={sectionButtonStyle("testimonials")}>Testimonials</button>
            <button type="button" onClick={() => openEditorSection("contact")} style={sectionButtonStyle("contact")}>Contact</button>
            <button type="button" onClick={() => { setActiveSection("history"); setPreviewSection("hero"); }} style={sectionButtonStyle("history")}>History</button>
          </div>
        </div>

        <SectionEditorErrorBoundary>
          <>
        <SectionCard
          title="Hero"
          subtitle="Edit the homepage top section copy"
          isOpen={activeSection === "hero"}
          onToggle={() => setActiveSection(activeSection === "hero" ? "" : "hero")}
          cardRef={(node) => { sectionCardRefs.current.hero = node; }}
          recentlyOpened={recentlyOpenedSection === "hero"}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <input data-preview-field="hero:Eyebrow" value={draft.hero.eyebrow} onChange={(e) => updateSection(setDraft, "hero", "eyebrow", e.target.value)} style={fieldStyle} placeholder="Eyebrow" />
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="hero:Title line one" value={draft.hero.titleLineOne} onChange={(e) => updateSection(setDraft, "hero", "titleLineOne", e.target.value)} style={fieldStyle} placeholder="Title line one" />
              <input data-preview-field="hero:Title accent" value={draft.hero.titleAccent} onChange={(e) => updateSection(setDraft, "hero", "titleAccent", e.target.value)} style={fieldStyle} placeholder="Title accent" />
            </div>
            <textarea data-preview-field="hero:Hero body" value={draft.hero.body} onChange={(e) => updateSection(setDraft, "hero", "body", e.target.value)} style={textareaStyle} placeholder="Hero body" />
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="hero:Primary CTA" value={draft.hero.primaryCta} onChange={(e) => updateSection(setDraft, "hero", "primaryCta", e.target.value)} style={fieldStyle} placeholder="Primary CTA" />
              <input data-preview-field="hero:Secondary CTA" value={draft.hero.secondaryCta} onChange={(e) => updateSection(setDraft, "hero", "secondaryCta", e.target.value)} style={fieldStyle} placeholder="Secondary CTA" />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Business Info"
          subtitle="Phone, email, footer, and brand labels"
          isOpen={activeSection === "business"}
          onToggle={() => setActiveSection(activeSection === "business" ? "" : "business")}
          cardRef={(node) => { sectionCardRefs.current.business = node; }}
          recentlyOpened={recentlyOpenedSection === "business"}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="business:Brand primary" value={draft.businessInfo.brandPrimary} onChange={(e) => updateSection(setDraft, "businessInfo", "brandPrimary", e.target.value)} style={fieldStyle} placeholder="Brand primary" />
              <input data-preview-field="business:Brand secondary" value={draft.businessInfo.brandSecondary} onChange={(e) => updateSection(setDraft, "businessInfo", "brandSecondary", e.target.value)} style={fieldStyle} placeholder="Brand secondary" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="business:Phone display" value={draft.businessInfo.phoneDisplay} onChange={(e) => updateSection(setDraft, "businessInfo", "phoneDisplay", e.target.value)} style={fieldStyle} placeholder="Phone display" />
              <input value={draft.businessInfo.phoneHref} onChange={(e) => updateSection(setDraft, "businessInfo", "phoneHref", e.target.value)} style={fieldStyle} placeholder="Phone href" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input value={draft.businessInfo.email} onChange={(e) => updateSection(setDraft, "businessInfo", "email", e.target.value)} style={fieldStyle} placeholder="Email" />
              <input value={draft.businessInfo.serviceArea} onChange={(e) => updateSection(setDraft, "businessInfo", "serviceArea", e.target.value)} style={fieldStyle} placeholder="Service area" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input value={draft.businessInfo.serviceAreaSubtext} onChange={(e) => updateSection(setDraft, "businessInfo", "serviceAreaSubtext", e.target.value)} style={fieldStyle} placeholder="Service area subtext" />
              <input value={draft.businessInfo.responseTime} onChange={(e) => updateSection(setDraft, "businessInfo", "responseTime", e.target.value)} style={fieldStyle} placeholder="Response time" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="business:Availability label" value={draft.businessInfo.availabilityLabel} onChange={(e) => updateSection(setDraft, "businessInfo", "availabilityLabel", e.target.value)} style={fieldStyle} placeholder="Availability label" />
              <input data-preview-field="business:Footer tagline" value={draft.businessInfo.footerTagline} onChange={(e) => updateSection(setDraft, "businessInfo", "footerTagline", e.target.value)} style={fieldStyle} placeholder="Footer tagline" />
            </div>
            <input data-preview-field="business:Header CTA label" value={draft.businessInfo.headerCtaLabel ?? ""} onChange={(e) => updateSection(setDraft, "businessInfo", "headerCtaLabel", e.target.value)} style={fieldStyle} placeholder='Header CTA label (e.g. "Get a Quote")' />
            <textarea data-preview-field="business:Copyright" value={draft.businessInfo.copyright} onChange={(e) => updateSection(setDraft, "businessInfo", "copyright", e.target.value)} style={textareaStyle} placeholder="Copyright" />
          </div>
        </SectionCard>

        <SectionCard
          title="Benefits"
          subtitle="Add, edit, or remove homepage benefit cards"
          isOpen={activeSection === "benefits"}
          onToggle={() => setActiveSection(activeSection === "benefits" ? "" : "benefits")}
          cardRef={(node) => { sectionCardRefs.current.benefits = node; }}
          recentlyOpened={recentlyOpenedSection === "benefits"}
          onAdd={(
            <button type="button" onClick={() => addListItem(setDraft, "benefits", { title: "New benefit", desc: "Describe the benefit here." })} style={{ background: C, color: "#fff", border: "none", borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Plus size={15} /> Add benefit
            </button>
          )}
          onResetSection={(
            <button type="button" onClick={() => setDraft((current) => { const nextDraft = { ...current, benefits: clone(BENEFITS) }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Reset benefits
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 12 }}>
            {draft.benefits.map((benefit, index) => (
              <div key={`${benefit.title}-${index}`} style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#faf7f1" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", marginBottom: 10 }}>
                  <strong style={{ color: DARK }}>Benefit {index + 1}</strong>
                  <button type="button" onClick={() => removeListItem(setDraft, "benefits", index)} style={{ border: "none", background: "transparent", color: C, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800 }}>
                    <Trash2 size={15} /> Delete
                  </button>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  <input data-preview-field={`benefits[${index}].title`} value={benefit.title} onChange={(e) => updateListItem(setDraft, "benefits", index, (item) => ({ ...item, title: e.target.value }))} style={fieldStyle} placeholder="Title" />
                  <textarea data-preview-field={`benefits[${index}].desc`} value={benefit.desc} onChange={(e) => updateListItem(setDraft, "benefits", index, (item) => ({ ...item, desc: e.target.value }))} style={textareaStyle} placeholder="Description" />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Services"
          subtitle="Update service cards and their bullet items"
          isOpen={activeSection === "services"}
          onToggle={() => setActiveSection(activeSection === "services" ? "" : "services")}
          cardRef={(node) => { sectionCardRefs.current.services = node; }}
          recentlyOpened={recentlyOpenedSection === "services"}
          onAdd={(
            <button type="button" onClick={() => addListItem(setDraft, "services", { title: "New service", tag: "New", desc: "Describe the service.", items: ["Item one", "Item two"] })} style={{ background: C, color: "#fff", border: "none", borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Plus size={15} /> Add service
            </button>
          )}
          onResetSection={(
            <button type="button" onClick={() => setDraft((current) => { const nextDraft = { ...current, services: clone(SERVICES) }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Reset services
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#fff" }}>
              <strong style={{ color: DARK, display: "block", marginBottom: 10 }}>Section header</strong>
              <div style={{ display: "grid", gap: 10 }}>
                <input data-preview-field="servicesHeader:Eyebrow" value={draft.servicesHeader?.eyebrow ?? ""} onChange={(e) => updateSection(setDraft, "servicesHeader", "eyebrow", e.target.value)} style={fieldStyle} placeholder="Eyebrow (e.g. What We Do)" />
                <input data-preview-field="servicesHeader:Heading" value={draft.servicesHeader?.heading ?? ""} onChange={(e) => updateSection(setDraft, "servicesHeader", "heading", e.target.value)} style={fieldStyle} placeholder="Heading (e.g. Our Specialized Services)" />
                <input data-preview-field="servicesHeader:Learn more label" value={draft.servicesHeader?.learnMoreLabel ?? ""} onChange={(e) => updateSection(setDraft, "servicesHeader", "learnMoreLabel", e.target.value)} style={fieldStyle} placeholder="Learn-more button label" />
              </div>
            </div>
            {draft.services.map((service, index) => (
              <div key={`${service.title}-${index}`} style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#faf7f1" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", marginBottom: 10 }}>
                  <strong style={{ color: DARK }}>Service {index + 1}</strong>
                  <button type="button" onClick={() => removeListItem(setDraft, "services", index)} style={{ border: "none", background: "transparent", color: C, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800 }}>
                    <Trash2 size={15} /> Delete
                  </button>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 0.6fr"), gap: 10 }}>
                    <input data-preview-field={`services[${index}].title`} value={service.title} onChange={(e) => updateListItem(setDraft, "services", index, (item) => ({ ...item, title: e.target.value }))} style={fieldStyle} placeholder="Title" />
                    <input data-preview-field={`services[${index}].tag`} value={service.tag} onChange={(e) => updateListItem(setDraft, "services", index, (item) => ({ ...item, tag: e.target.value }))} style={fieldStyle} placeholder="Tag" />
                  </div>
                  <textarea data-preview-field={`services[${index}].desc`} value={service.desc} onChange={(e) => updateListItem(setDraft, "services", index, (item) => ({ ...item, desc: e.target.value }))} style={textareaStyle} placeholder="Description" />
                  <textarea
                    data-preview-field={`services[${index}].items`}
                    value={service.items.join("\n")}
                    onChange={(e) => updateListItem(setDraft, "services", index, (item) => ({ ...item, items: e.target.value.split("\n").map((entry) => entry.trim()).filter(Boolean) }))}
                    style={{ ...textareaStyle, minHeight: 110 }}
                    placeholder="One item per line"
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Projects"
          subtitle="Section header and projects note"
          isOpen={activeSection === "projects"}
          onToggle={() => setActiveSection(activeSection === "projects" ? "" : "projects")}
          cardRef={(node) => { sectionCardRefs.current.projects = node; }}
          recentlyOpened={recentlyOpenedSection === "projects"}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <input data-preview-field="projectsHeader:Eyebrow" value={draft.projectsHeader?.eyebrow ?? ""} onChange={(e) => updateSection(setDraft, "projectsHeader", "eyebrow", e.target.value)} style={fieldStyle} placeholder="Eyebrow (e.g. Our Work)" />
            <input data-preview-field="projectsHeader:Heading" value={draft.projectsHeader?.heading ?? ""} onChange={(e) => updateSection(setDraft, "projectsHeader", "heading", e.target.value)} style={fieldStyle} placeholder="Heading (e.g. Recent Projects)" />
            <textarea data-preview-field="projectsHeader:Subheading" value={draft.projectsHeader?.subheading ?? ""} onChange={(e) => updateSection(setDraft, "projectsHeader", "subheading", e.target.value)} style={textareaStyle} placeholder="Subheading" />
            <input data-preview-field="projectsHeader:CTA label" value={draft.projectsHeader?.ctaLabel ?? ""} onChange={(e) => updateSection(setDraft, "projectsHeader", "ctaLabel", e.target.value)} style={fieldStyle} placeholder="CTA label (e.g. Start Your Project)" />
            <textarea data-preview-field="projectsHeader:Projects note" value={draft.projectsNote ?? ""} onChange={(e) => setDraft((current) => { const nextDraft = { ...current, projectsNote: e.target.value }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={textareaStyle} placeholder="Projects note (small text below project grid)" />
          </div>
        </SectionCard>

        <SectionCard
          title="About"
          subtitle="Edit the about copy and bullet list"
          isOpen={activeSection === "about"}
          onToggle={() => setActiveSection(activeSection === "about" ? "" : "about")}
          cardRef={(node) => { sectionCardRefs.current.about = node; }}
          recentlyOpened={recentlyOpenedSection === "about"}
          onResetSection={(
            <button type="button" onClick={() => setDraft((current) => { const nextDraft = { ...current, about: { ...ABOUT_CONTENT, bullets: [...ABOUT_CONTENT.bullets] } }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Reset about
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <input data-preview-field="about:Eyebrow" value={draft.about.eyebrow} onChange={(e) => updateSection(setDraft, "about", "eyebrow", e.target.value)} style={fieldStyle} placeholder="Eyebrow" />
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="about:Title line one" value={draft.about.titleLineOne} onChange={(e) => updateSection(setDraft, "about", "titleLineOne", e.target.value)} style={fieldStyle} placeholder="Title line one" />
              <input data-preview-field="about:Title accent" value={draft.about.titleAccent} onChange={(e) => updateSection(setDraft, "about", "titleAccent", e.target.value)} style={fieldStyle} placeholder="Title accent" />
            </div>
            <textarea data-preview-field="about:About body" value={draft.about.body} onChange={(e) => updateSection(setDraft, "about", "body", e.target.value)} style={textareaStyle} placeholder="About body" />
            <textarea data-preview-field="about:Emphasis" value={draft.about.emphasis} onChange={(e) => updateSection(setDraft, "about", "emphasis", e.target.value)} style={textareaStyle} placeholder="Emphasis" />
            <input data-preview-field="about:CTA label" value={draft.about.cta} onChange={(e) => updateSection(setDraft, "about", "cta", e.target.value)} style={fieldStyle} placeholder="CTA label" />
            <textarea
              data-preview-field="about:Bullets"
              value={draft.about.bullets.join("\n")}
              onChange={(e) => setDraft((current) => { const nextDraft = { ...current, about: { ...current.about, bullets: e.target.value.split("\n").map((entry) => entry.trim()).filter(Boolean) } }; saveStoredSiteContent(nextDraft); return nextDraft; })}
              style={{ ...textareaStyle, minHeight: 140 }}
              placeholder="One bullet per line"
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Testimonials"
          subtitle="Add, edit, or remove testimonial cards"
          isOpen={activeSection === "testimonials"}
          onToggle={() => setActiveSection(activeSection === "testimonials" ? "" : "testimonials")}
          cardRef={(node) => { sectionCardRefs.current.testimonials = node; }}
          recentlyOpened={recentlyOpenedSection === "testimonials"}
          onAdd={(
            <button type="button" onClick={() => addListItem(setDraft, "testimonials", { name: "New client", role: "Role", quote: "Add a testimonial quote." })} style={{ background: C, color: "#fff", border: "none", borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Plus size={15} /> Add testimonial
            </button>
          )}
          onResetSection={(
            <button type="button" onClick={() => setDraft((current) => { const nextDraft = { ...current, testimonials: clone(TESTIMONIALS) }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Reset testimonials
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#fff" }}>
              <strong style={{ color: DARK, display: "block", marginBottom: 10 }}>Section header</strong>
              <div style={{ display: "grid", gap: 10 }}>
                <input data-preview-field="testimonialsHeader:Eyebrow" value={draft.testimonialsHeader?.eyebrow ?? ""} onChange={(e) => updateSection(setDraft, "testimonialsHeader", "eyebrow", e.target.value)} style={fieldStyle} placeholder="Eyebrow" />
                <input data-preview-field="testimonialsHeader:Heading" value={draft.testimonialsHeader?.heading ?? ""} onChange={(e) => updateSection(setDraft, "testimonialsHeader", "heading", e.target.value)} style={fieldStyle} placeholder="Heading" />
                <input data-preview-field="testimonialsHeader:Rating label" value={draft.testimonialsHeader?.ratingLabel ?? ""} onChange={(e) => updateSection(setDraft, "testimonialsHeader", "ratingLabel", e.target.value)} style={fieldStyle} placeholder="Rating label (e.g. 5.0 - 80+ Google Reviews)" />
              </div>
            </div>
            {draft.testimonials.map((testimonial, index) => (
              <div key={`${testimonial.name}-${index}`} style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#faf7f1" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center", marginBottom: 10 }}>
                  <strong style={{ color: DARK }}>Testimonial {index + 1}</strong>
                  <button type="button" onClick={() => removeListItem(setDraft, "testimonials", index)} style={{ border: "none", background: "transparent", color: C, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800 }}>
                    <Trash2 size={15} /> Delete
                  </button>
                </div>
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 10 }}>
                    <input data-preview-field={`testimonials[${index}].name`} value={testimonial.name} onChange={(e) => updateListItem(setDraft, "testimonials", index, (item) => ({ ...item, name: e.target.value }))} style={fieldStyle} placeholder="Name" />
                    <input data-preview-field={`testimonials[${index}].role`} value={testimonial.role} onChange={(e) => updateListItem(setDraft, "testimonials", index, (item) => ({ ...item, role: e.target.value }))} style={fieldStyle} placeholder="Role" />
                  </div>
                  <textarea data-preview-field={`testimonials[${index}].quote`} value={testimonial.quote} onChange={(e) => updateListItem(setDraft, "testimonials", index, (item) => ({ ...item, quote: e.target.value }))} style={textareaStyle} placeholder="Quote" />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Contact"
          subtitle="Update the contact section and form labels"
          isOpen={activeSection === "contact"}
          onToggle={() => setActiveSection(activeSection === "contact" ? "" : "contact")}
          cardRef={(node) => { sectionCardRefs.current.contact = node; }}
          recentlyOpened={recentlyOpenedSection === "contact"}
          onResetSection={(
            <button type="button" onClick={() => setDraft((current) => { const nextDraft = { ...current, contact: { ...CONTACT_CONTENT } }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Reset contact
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <input data-preview-field="contact:Eyebrow" value={draft.contact.eyebrow} onChange={(e) => updateSection(setDraft, "contact", "eyebrow", e.target.value)} style={fieldStyle} placeholder="Eyebrow" />
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input data-preview-field="contact:Title line one" value={draft.contact.titleLineOne} onChange={(e) => updateSection(setDraft, "contact", "titleLineOne", e.target.value)} style={fieldStyle} placeholder="Title line one" />
              <input data-preview-field="contact:Title accent" value={draft.contact.titleAccent} onChange={(e) => updateSection(setDraft, "contact", "titleAccent", e.target.value)} style={fieldStyle} placeholder="Title accent" />
            </div>
            <textarea data-preview-field="contact:Contact body" value={draft.contact.body} onChange={(e) => updateSection(setDraft, "contact", "body", e.target.value)} style={textareaStyle} placeholder="Contact body" />
            <input data-preview-field="contact:Follow us label" value={draft.contact.followUsLabel ?? ""} onChange={(e) => updateSection(setDraft, "contact", "followUsLabel", e.target.value)} style={fieldStyle} placeholder='Follow-us label (e.g. "Follow us:")' />
            {Array.isArray(draft.contactMethods) && draft.contactMethods.length > 0 && (
              <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#faf7f1" }}>
                <strong style={{ color: DARK, display: "block", marginBottom: 10 }}>Contact methods</strong>
                <div style={{ display: "grid", gap: 10 }}>
                  {draft.contactMethods.map((method, index) => (
                    <div key={`contact-method-${index}`} style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 10 }}>
                      <input data-preview-field={`contactMethods[${index}].value`} value={method.value ?? ""} onChange={(e) => updateListItem(setDraft, "contactMethods", index, (item) => ({ ...item, value: e.target.value }))} style={fieldStyle} placeholder="Value (email / address)" />
                      <input data-preview-field={`contactMethods[${index}].sub`} value={method.sub ?? ""} onChange={(e) => updateListItem(setDraft, "contactMethods", index, (item) => ({ ...item, sub: e.target.value }))} style={fieldStyle} placeholder="Subtext (e.g. 2-hour response time)" />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: "#faf7f1" }}>
              <strong style={{ color: DARK, display: "block", marginBottom: 10 }}>Form labels & placeholders</strong>
              <div style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 10 }}>
                  <input data-preview-field="contact:Name label" value={draft.contact.nameLabel ?? ""} onChange={(e) => updateSection(setDraft, "contact", "nameLabel", e.target.value)} style={fieldStyle} placeholder="Name label" />
                  <input data-preview-field="contact:Name placeholder" value={draft.contact.namePlaceholder ?? ""} onChange={(e) => updateSection(setDraft, "contact", "namePlaceholder", e.target.value)} style={fieldStyle} placeholder="Name placeholder" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 10 }}>
                  <input data-preview-field="contact:Email label" value={draft.contact.emailLabel ?? ""} onChange={(e) => updateSection(setDraft, "contact", "emailLabel", e.target.value)} style={fieldStyle} placeholder="Email label" />
                  <input data-preview-field="contact:Email placeholder" value={draft.contact.emailPlaceholder ?? ""} onChange={(e) => updateSection(setDraft, "contact", "emailPlaceholder", e.target.value)} style={fieldStyle} placeholder="Email placeholder" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 10 }}>
                  <input data-preview-field="contact:Phone label" value={draft.contact.phoneLabel ?? ""} onChange={(e) => updateSection(setDraft, "contact", "phoneLabel", e.target.value)} style={fieldStyle} placeholder="Phone label" />
                  <input data-preview-field="contact:Phone placeholder" value={draft.contact.phonePlaceholder ?? ""} onChange={(e) => updateSection(setDraft, "contact", "phonePlaceholder", e.target.value)} style={fieldStyle} placeholder="Phone placeholder" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 10 }}>
                  <input data-preview-field="contact:Service label" value={draft.contact.serviceLabel ?? ""} onChange={(e) => updateSection(setDraft, "contact", "serviceLabel", e.target.value)} style={fieldStyle} placeholder="Service label" />
                  <input data-preview-field="contact:Service placeholder" value={draft.contact.servicePlaceholder ?? ""} onChange={(e) => updateSection(setDraft, "contact", "servicePlaceholder", e.target.value)} style={fieldStyle} placeholder="Service placeholder" />
                </div>
                <input data-preview-field="contact:Message label" value={draft.contact.messageLabel ?? ""} onChange={(e) => updateSection(setDraft, "contact", "messageLabel", e.target.value)} style={fieldStyle} placeholder="Message label" />
                <textarea data-preview-field="contact:Message placeholder" value={draft.contact.messagePlaceholder ?? ""} onChange={(e) => updateSection(setDraft, "contact", "messagePlaceholder", e.target.value)} style={textareaStyle} placeholder="Message placeholder" />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input value={draft.contact.formTitle} onChange={(e) => updateSection(setDraft, "contact", "formTitle", e.target.value)} style={fieldStyle} placeholder="Form title" />
              <input value={draft.contact.successTitle} onChange={(e) => updateSection(setDraft, "contact", "successTitle", e.target.value)} style={fieldStyle} placeholder="Success title" />
            </div>
            <textarea value={draft.contact.successBody} onChange={(e) => updateSection(setDraft, "contact", "successBody", e.target.value)} style={textareaStyle} placeholder="Success body" />
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr 1fr"), gap: 12 }}>
              <input value={draft.contact.resendLabel} onChange={(e) => updateSection(setDraft, "contact", "resendLabel", e.target.value)} style={fieldStyle} placeholder="Resend label" />
              <input value={draft.contact.submitLabel} onChange={(e) => updateSection(setDraft, "contact", "submitLabel", e.target.value)} style={fieldStyle} placeholder="Submit label" />
              <input value={draft.contact.sendingLabel} onChange={(e) => updateSection(setDraft, "contact", "sendingLabel", e.target.value)} style={fieldStyle} placeholder="Sending label" />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Navigation, social, and service options"
          subtitle="These are text-only lists for the public site"
          isOpen={activeSection === "lists"}
          onToggle={() => setActiveSection(activeSection === "lists" ? "" : "lists")}
          cardRef={(node) => { sectionCardRefs.current.lists = node; }}
          recentlyOpened={recentlyOpenedSection === "lists"}
          onResetSection={(
            <button type="button" onClick={() => setDraft((current) => { const nextDraft = { ...current, navLinks: [...NAV_LINKS], socialLinks: { ...SOCIAL_LINKS }, serviceOptions: [...SERVICE_OPTIONS] }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Reset lists
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: GRAY, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1.5 }}>Navigation links, one per line</label>
              <textarea data-preview-field="lists.navLinks" aria-label="Navigation links" value={draft.navLinks.join("\n")} onChange={(e) => setDraft((current) => { const nextDraft = { ...current, navLinks: e.target.value.split("\n").map((entry) => entry.trim()).filter(Boolean) }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ ...textareaStyle, minHeight: 110 }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: gridCols("1fr 1fr"), gap: 12 }}>
              <input value={draft.socialLinks.facebook} onChange={(e) => updateSection(setDraft, "socialLinks", "facebook", e.target.value)} style={fieldStyle} placeholder="Facebook URL" />
              <input value={draft.socialLinks.instagram} onChange={(e) => updateSection(setDraft, "socialLinks", "instagram", e.target.value)} style={fieldStyle} placeholder="Instagram URL" />
              <input value={draft.socialLinks.linkedin ?? ""} onChange={(e) => updateSection(setDraft, "socialLinks", "linkedin", e.target.value)} style={fieldStyle} placeholder="LinkedIn URL" />
              <input value={draft.socialLinks.youtube ?? ""} onChange={(e) => updateSection(setDraft, "socialLinks", "youtube", e.target.value)} style={fieldStyle} placeholder="YouTube URL" />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: GRAY, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1.5 }}>Service options, one per line</label>
              <textarea data-preview-field="lists.serviceOptions" aria-label="Service options" value={draft.serviceOptions.join("\n")} onChange={(e) => setDraft((current) => { const nextDraft = { ...current, serviceOptions: e.target.value.split("\n").map((entry) => entry.trim()).filter(Boolean) }; saveStoredSiteContent(nextDraft); return nextDraft; })} style={{ ...textareaStyle, minHeight: 150 }} />
            </div>
          </div>
        </SectionCard>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" onClick={handlePublish} style={{ background: C, color: "white", border: "none", borderRadius: 999, padding: "12px 18px", fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <Save size={16} /> Publish changes
          </button>
          <button type="button" onClick={handleResetAll} style={{ background: "white", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "12px 18px", fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <RotateCcw size={16} /> Reset all
          </button>
          <button type="button" onClick={handlePreviewCurrentDraft} style={{ background: "white", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "12px 18px", fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            Preview current draft
          </button>
          <div style={{ color: GRAY, fontSize: 13 }}>{status}</div>
        </div>
        <SectionCard
          title="Version history"
          subtitle="Browse past published snapshots and restore"
          isOpen={activeSection === "history"}
          onToggle={() => setActiveSection(activeSection === "history" ? "" : "history")}
          onAdd={(
            <button type="button" onClick={loadVersions} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 999, padding: "10px 14px", cursor: "pointer", fontWeight: 800 }}>
              Refresh
            </button>
          )}
        >
          <div style={{ display: "grid", gap: 10 }}>
            {versionsLoading ? (
              <div style={{ color: GRAY }}>Loading version history...</div>
            ) : versions.length === 0 ? (
              <div style={{ color: GRAY }}>No versions loaded yet. Publish a change, or click Refresh to load recent snapshots.</div>
            ) : (
              versions.map((version, index) => (
                <div key={version.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: 12, border: `1px solid ${BORDER}`, borderRadius: 10, background: "#faf7f1", flexWrap: "wrap" }}>
                  <div style={{ color: DARK, minWidth: 0 }}>
                    <div style={{ fontWeight: 800 }}>Version {index + 1}</div>
                    <div style={{ color: GRAY, fontSize: 12 }}>Saved ID {version.id}</div>
                    <div style={{ color: GRAY, fontSize: 12 }}>{version.note ?? "snapshot"} — {new Date(version.created_at).toLocaleString()}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => handlePreviewVersion(version.content)} style={{ background: "#fff", color: DARK, border: `1px solid ${BORDER}`, borderRadius: 8, padding: "8px 12px", cursor: "pointer", fontWeight: 800 }}>
                      Preview
                    </button>
                    <button type="button" onClick={() => handleRestoreVersion(version.id)} style={{ background: C, color: "#fff", border: "none", borderRadius: 8, padding: "8px 12px", cursor: "pointer", fontWeight: 800 }}>
                      Restore
                    </button>
                    <button type="button" onClick={() => handleDeleteVersion(version.id)} style={{ background: "#fff", color: C, border: `1px solid ${C}`, borderRadius: 8, padding: "8px 12px", cursor: "pointer", fontWeight: 800 }}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>
          </>
        </SectionEditorErrorBoundary>
        </div>
      </div>

      <div ref={previewPanelRef} style={{ position: isCompact ? "relative" : "sticky", top: 0, minWidth: 0, zIndex: 1, display: "flex", flexDirection: "column", gap: 14, overflow: "auto", padding: 20, height: isCompact ? "auto" : "100vh" }}>
        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, color: C, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1.5, fontSize: 12 }}>
            <Eye size={15} /> Live preview
          </div>
          <div style={{ marginBottom: 10, padding: "10px 12px", borderRadius: 10, background: "#f8f1e8", border: `1px solid ${BORDER}`, color: DARK, fontSize: 13, fontWeight: 700, lineHeight: 1.5 }}>
            {status.includes("Preview updated") ? status : "Press Preview on a version to update this live preview and jump here."}
          </div>
          <iframe
            title="Copperstone homepage preview"
            src={`/?previewDraft=1&previewSection=${previewSection}`}
            style={{ width: "100%", height: "calc(100vh - 150px)", minHeight: 780, border: "1px solid #ddd", borderRadius: 10, background: "#fff" }}
          />
        </div>
        <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 14, padding: 14, color: GRAY, fontSize: 13, lineHeight: 1.7 }}>
          The preview is the real homepage, so it uses the same styles and structure as the public site. Publish changes to see the draft apply.
        </div>
      </div>
      <style>{`
        @keyframes copperstonePreviewLinkPulse {
          0%   { box-shadow: 0 0 0 0 rgba(200, 117, 51, 0.55); }
          60%  { box-shadow: 0 0 0 6px rgba(200, 117, 51, 0.0); }
          100% { box-shadow: 0 0 0 0 rgba(200, 117, 51, 0.0); }
        }
        .preview-link-pulse {
          animation: copperstonePreviewLinkPulse 1.2s ease-out;
          border-color: ${C} !important;
        }
        @keyframes copperstoneSectionPulse {
          0%   { box-shadow: 0 0 0 0 rgba(200, 117, 51, 0.6); }
          50%  { box-shadow: 0 0 0 10px rgba(200, 117, 51, 0.05); }
          100% { box-shadow: 0 0 0 0 rgba(200, 117, 51, 0.0); }
        }
        .section-card-pulse {
          animation: copperstoneSectionPulse 1.4s ease-out;
        }
        @keyframes copperstoneToastIn {
          0%   { opacity: 0; transform: translate(-50%, -12px); }
          100% { opacity: 1; transform: translate(-50%, 0); }
        }
        @keyframes copperstoneOverlayIn {
          0%   { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes copperstoneModalIn {
          0%   { opacity: 0; transform: scale(0.92); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}