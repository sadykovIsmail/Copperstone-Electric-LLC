import { useState, useEffect, useRef } from "react";
import emailjs from "@emailjs/browser";
import { Phone, Mail, MapPin, Menu, X, Star, ArrowRight, CheckCircle, MessageSquare, MessageCircle, Clock, Check, Play } from "lucide-react";
import { HashRouter, Routes, Route } from "react-router-dom";
import Admin from "./pages/Admin.jsx";
import "./site.css";
import { JOB_TYPES, PROJECTS, SERVICE_AREAS, STEPS, VIDEOS } from "./content/siteContent";
import { PUBLISH_EVENT, readPublishedSiteContent } from "./lib/siteContentApi";
import { readPreviewCursorState, readPreviewSiteContentWithFallback, readStoredSiteContentWithFallback } from "./lib/siteContentStorage";
import { createDefaultSiteContent } from "./lib/siteContentData";
import { fetchFeaturedProjects } from "./lib/projects";

const BASE = import.meta.env.BASE_URL;
const asset = (path) => (path?.startsWith("http") ? path : BASE + path);

// Fade-in on scroll
function FadeIn({ children, delay = 0, className, style = {} }) {
  const ref = useRef(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVis(true); obs.disconnect(); } },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} style={{
      opacity: vis ? 1 : 0,
      transform: vis ? "none" : "translateY(28px)",
      transition: `opacity 0.7s ease ${delay}ms, transform 0.7s ease ${delay}ms`,
      ...style,
    }}>
      {children}
    </div>
  );
}

// Brand icons (lucide has no brand marks).
const SOCIAL_ICONS = {
  facebook: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>,
  instagram: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>,
  linkedin: <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.2 1.5-2.2 2.9V21H9z"/></svg>,
  youtube: <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.8 3.1z"/></svg>,
};
const SOCIAL_NAMES = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", youtube: "YouTube" };

function SocialIcons({ links, light }) {
  return (
    <div className={`cs-social${light ? " on-light" : ""}`}>
      {Object.keys(SOCIAL_ICONS).filter((k) => links?.[k]).map((k) => (
        <a key={k} href={links[k]} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_NAMES[k]}>{SOCIAL_ICONS[k]}</a>
      ))}
    </div>
  );
}

function renderTextWithCursor(text, fieldId, cursorState) {
  const value = text ?? "";

  return renderTextAtIndex(
    value,
    cursorState && cursorState.fieldPath === fieldId && typeof cursorState.position === "number"
      ? cursorState.position
      : null,
    fieldId,
  );
}

function notifyPreviewFieldSelection(fieldId) {
  if (typeof window === "undefined" || !fieldId) return;

  try {
    window.parent?.postMessage({ type: "copperstone-preview-field-click", fieldPath: fieldId }, window.location.origin);
  } catch {
    window.parent?.postMessage({ type: "copperstone-preview-field-click", fieldPath: fieldId }, "*");
  }
}

function renderTextAtIndex(text, cursorIndex, fieldId = null) {
  const value = text ?? "";
  const boundedIndex = cursorIndex === null ? null : Math.max(0, Math.min(cursorIndex, value.length));
  return (
    <span
      data-preview-field={fieldId ?? undefined}
      data-preview-cursor="true"
      role={fieldId ? "button" : undefined}
      tabIndex={fieldId ? 0 : undefined}
      onClick={(event) => {
        if (!fieldId || typeof window === "undefined") return;
        event.preventDefault();
        event.stopPropagation();
        notifyPreviewFieldSelection(fieldId);
      }}
      onKeyDown={(event) => {
        if (!fieldId || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        event.stopPropagation();
        notifyPreviewFieldSelection(fieldId);
      }}
      style={{ display: "inline-block", position: "relative", cursor: fieldId ? "pointer" : "inherit" }}
    >
      {boundedIndex === null ? (
        value
      ) : (
        <>
          {value.slice(0, boundedIndex)}
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: 0,
              height: "1.15em",
              marginLeft: 2,
              marginRight: 2,
              borderLeft: "5px solid #c8742f",
              borderRadius: 999,
              transform: "translateY(0.1em)",
              animation: "cursorBlink 1s steps(2, start) infinite",
              verticalAlign: "text-bottom",
              boxShadow: `0 0 0 1px rgba(255,255,255,0.35)`,
            }}
          />
          {value.slice(boundedIndex)}
        </>
      )}
    </span>
  );
}

function getListCursorLocation(items, fieldId, cursorState) {
  if (!cursorState || cursorState.fieldPath !== fieldId) return null;

  const joinedLength = items.reduce((total, item) => total + item.length, 0) + Math.max(0, items.length - 1);
  const cursorIndex = Math.max(0, Math.min(typeof cursorState.position === "number" ? cursorState.position : 0, joinedLength));

  let offset = 0;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index] ?? "";
    const end = offset + item.length;
    if (cursorIndex <= end || index === items.length - 1) {
      return { itemIndex: index, localIndex: Math.max(0, Math.min(cursorIndex - offset, item.length)) };
    }
    offset = end + 1;
  }

  return null;
}

function VideoTile({ src, poster, title, tag }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="cs-video">
      <video ref={ref} src={asset(src)} poster={asset(poster)} preload="none" playsInline controls={playing}
        onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} />
      {!playing && (
        <>
          <button className="cs-video-play" aria-label={`Play video: ${title}`} onClick={() => ref.current?.play()}><Play size={26} fill="#fff" /></button>
          <div className="cs-video-cap"><span>{tag}</span><b>{title}</b></div>
        </>
      )}
    </div>
  );
}

function Stars({ size = 16 }) {
  return <div className="cs-stars">{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={size} fill="currentColor" strokeWidth={0} />)}</div>;
}

// shortcut: the old developer seeded these fake projects into Supabase; drop this once they are unpublished in /admin.
const PLACEHOLDER_PROJECTS = ["Commercial Panel Upgrade", "Tenant Build-Out Wiring", "Full Facility Rewire"];

const EMPTY_FORM = { jobType: JOB_TYPES[0], name: "", phone: "", email: "", zip: "", service: "", message: "", contactBy: "Call" };

function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [projects, setProjects] = useState(PROJECTS);
  const previewDraftMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("previewDraft") === "1";
  const previewSection = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("previewSection") : null;
  const [siteDraft, setSiteDraft] = useState(() => createDefaultSiteContent());
  const [previewCursor, setPreviewCursor] = useState(() => (previewDraftMode ? readPreviewCursorState() : null));
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);

  const { hero, about, contact, navLinks, socialLinks, businessInfo: biz, benefits, services, servicesHeader, projectsHeader, testimonials, testimonialsHeader, serviceOptions } = siteDraft;
  const T = (text, id) => renderTextWithCursor(text, id, previewCursor);

  useEffect(() => {
    let ignore = false;
    fetchFeaturedProjects()
      .then((remote) => { if (!ignore) setProjects(remote.filter((p) => !PLACEHOLDER_PROJECTS.includes(p.title))); })
      .catch((error) => console.error("Failed to load projects from Supabase.", error));
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      if (previewDraftMode) {
        setSiteDraft(readPreviewSiteContentWithFallback(readStoredSiteContentWithFallback(createDefaultSiteContent())));
        setPreviewCursor(readPreviewCursorState());
        return;
      }
      const published = await readPublishedSiteContent();
      if (!ignore) { setSiteDraft(published); setPreviewCursor(null); }
    };
    load();
    return () => { ignore = true; };
  }, [previewDraftMode]);

  useEffect(() => {
    const syncPreviewDraft = () => setSiteDraft(readPreviewSiteContentWithFallback(readStoredSiteContentWithFallback(createDefaultSiteContent())));
    const syncPreviewCursor = () => setPreviewCursor(readPreviewCursorState());
    const syncPublished = async () => setSiteDraft(await readPublishedSiteContent());
    if (previewDraftMode) {
      window.addEventListener("storage", syncPreviewDraft);
      window.addEventListener("storage", syncPreviewCursor);
      window.addEventListener("copperstone-site-content-change", syncPreviewDraft);
      window.addEventListener("copperstone-site-content-change", syncPreviewCursor);
    } else {
      window.addEventListener(PUBLISH_EVENT, syncPublished);
    }
    return () => {
      window.removeEventListener("storage", syncPreviewDraft);
      window.removeEventListener("storage", syncPreviewCursor);
      window.removeEventListener("copperstone-site-content-change", syncPreviewDraft);
      window.removeEventListener("copperstone-site-content-change", syncPreviewCursor);
      window.removeEventListener(PUBLISH_EVENT, syncPublished);
    };
  }, [previewDraftMode]);

  useEffect(() => {
    if (!previewDraftMode || !previewSection) return;
    const frame = window.requestAnimationFrame(() => document.getElementById(previewSection)?.scrollIntoView({ block: "start", behavior: "auto" }));
    return () => window.cancelAnimationFrame(frame);
  }, [previewDraftMode, previewSection]);

  useEffect(() => {
    if (!previewDraftMode) return;
    const frame = window.requestAnimationFrame(() => {
      const fieldPath = previewCursor?.fieldPath;
      if (!fieldPath) return;
      document.querySelector(`[data-preview-field="${fieldPath.replace(/"/g, '\\"')}"]`)?.scrollIntoView({ block: "center", behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [previewDraftMode, previewCursor?.fieldPath, previewCursor?.position]);

  const formatPhone = (val) => {
    const d = val.replace(/\D/g, "").slice(0, 10);
    if (d.length <= 3) return d.length ? `(${d}` : "";
    if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  };
  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setErrors((e) => ({ ...e, [key]: "" })); };

  const handleSubmit = (event) => {
    event.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = "Please enter your name";
    if (form.phone.replace(/\D/g, "").length !== 10) errs.phone = "Enter a 10-digit phone number";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Enter a valid email or leave it empty";
    if (!/^\d{5}$/.test(form.zip)) errs.zip = "Enter a 5-digit ZIP code";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setSending(true);
    // The EmailJS template only has these variables, so the extra fields go into the message body.
    const message = [
      `Job type: ${form.jobType}`,
      `ZIP code: ${form.zip}`,
      `Preferred contact: ${form.contactBy}`,
      "",
      form.message.trim() || "(no details given)",
    ].join("\n");
    emailjs.send(
      "service_w8bxjr8",
      "template_bm294tt",
      {
        from_name: form.name,
        from_email: form.email || "-",
        phone: form.phone,
        service: form.service || form.jobType,
        message,
        to_email: biz.email,
      },
      "P8MyjbzxmohKKCxDe"
    ).then(() => {
      setSending(false);
      setSubmitted(true);
    }).catch(() => {
      setSending(false);
      setErrors({ submit: `Sorry, that didn't send. Please call or text ${biz.phoneDisplay}.` });
    });
  };

  const navCursor = getListCursorLocation(navLinks, "lists.navLinks", previewCursor);
  const navLabel = (l, i) => renderTextAtIndex(l, navCursor?.itemIndex === i ? navCursor.localIndex : null, "lists.navLinks");
  const reviewItems = [];
  testimonials.forEach((t, i) => {
    reviewItems.push({ kind: "review", t, i });
    if (VIDEOS[i] && i < 3) reviewItems.push({ kind: "video", v: VIDEOS[i] });
  });
  const storyVideo = VIDEOS[3];

  return (
    <div className="cs">
      {/* Top bar */}
      <div className="cs-topbar">
        <div className="cs-wrap">
          <a href={biz.phoneHref}><Phone size={13} style={{ display: "inline", verticalAlign: -2, marginRight: 6 }} />{T(biz.phoneDisplay, "business:Phone display")}</a>
          <span className="cs-topbar-hide">{biz.licenseNumber ? `TECL ${biz.licenseNumber} · ` : ""}{T(biz.footerTagline, "business:Footer tagline")}</span>
          <span className="cs-topbar-spacer" />
          <SocialIcons links={socialLinks} />
        </div>
      </div>

      {/* Nav */}
      <nav className="cs-nav">
        <div className="cs-wrap">
          <a href="#" className="cs-logo" aria-label="Copperstone Electric home">
            <span className="cs-logo-mark">CS</span>
            <span className="cs-logo-text">{T(biz.brandPrimary, "business:Brand primary")}<small>{T(biz.brandSecondary, "business:Brand secondary")}</small></span>
          </a>
          <div className="cs-nav-links">
            {navLinks.map((l, i) => <a key={l} href={`#${l.toLowerCase()}`}>{navLabel(l, i)}</a>)}
          </div>
          <a href="#contact" className="cs-btn cs-btn-copper" style={{ padding: "11px 20px" }}>{T(biz.headerCtaLabel ?? "Get a quote", "business:Header CTA label")}</a>
          <button className="cs-menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">{menuOpen ? <X size={26} /> : <Menu size={26} />}</button>
        </div>
        {menuOpen && (
          <div className="cs-mobile-menu">
            {navLinks.map((l, i) => <a key={l} href={`#${l.toLowerCase()}`} onClick={() => setMenuOpen(false)}>{navLabel(l, i)}</a>)}
            <a href="#contact" className="cs-btn cs-btn-copper" onClick={() => setMenuOpen(false)}>{biz.headerCtaLabel ?? "Get a quote"}</a>
          </div>
        )}
      </nav>

      {/* Hero */}
      <section id="hero" className="cs-hero">
        <img className="cs-hero-img" src={asset("img/hero-zafar.jpg")} alt="Zafar, owner of Copperstone Electric, servicing a parking lot light from a lift" />
        <div className="cs-wrap">
          <FadeIn delay={80}><span className="cs-eyebrow">{T(hero.eyebrow, "hero:Eyebrow")}</span></FadeIn>
          <FadeIn delay={180}>
            <h1 className="cs-display">{T(hero.titleLineOne, "hero:Title line one")}<span className="cs-accent">{T(hero.titleAccent, "hero:Title accent")}</span></h1>
          </FadeIn>
          <FadeIn delay={260}><p>{T(hero.body, "hero:Hero body")}</p></FadeIn>
          <FadeIn delay={320}>
            <div className="cs-hero-ctas">
              <a href="#contact" className="cs-btn cs-btn-copper">{T(hero.primaryCta, "hero:Primary CTA")} <ArrowRight size={16} /></a>
              <a href={biz.phoneHref} className="cs-btn cs-btn-ghost"><Phone size={16} /> {T(hero.secondaryCta, "hero:Secondary CTA")}</a>
            </div>
            <div className="cs-hero-alt">
              {biz.smsHref && <a href={biz.smsHref}>Text us</a>}
              {biz.whatsappHref && <a href={biz.whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
              <span>{biz.phoneDisplay}</span>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Trust strip */}
      <section className="cs-trust" aria-label="Why Copperstone">
        <div className="cs-wrap">
          {benefits.map(({ title, desc }, i) => (
            <div className="cs-trust-item" key={title}>
              <b>{T(title, `benefits[${i}].title`)}</b>
              <span>{T(desc, `benefits[${i}].desc`)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Services */}
      <section id="services" className="cs-section cs-stone">
        <div className="cs-wrap">
          <FadeIn className="cs-section-head">
            <div>
              <span className="cs-eyebrow">{T(servicesHeader.eyebrow, "servicesHeader:Eyebrow")}</span>
              <h2 className="cs-display cs-h2">{T(servicesHeader.heading, "servicesHeader:Heading")}</h2>
            </div>
            <a href="#contact" className="cs-btn cs-btn-line">Not sure? Ask Zafar <ArrowRight size={15} /></a>
          </FadeIn>
          <div className="cs-services">
            {services.map((s, i) => (
              <FadeIn key={s.title} delay={(i % 3) * 90} style={{ height: "100%" }}>
                <ServiceCard {...s} index={i} T={T} previewCursor={previewCursor} learnMoreLabel={servicesHeader.learnMoreLabel} />
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* How it works + service area */}
      <section className="cs-section cs-dark">
        <div className="cs-wrap">
          <FadeIn>
            <span className="cs-eyebrow">How it works</span>
            <h2 className="cs-display cs-h2">Three steps. No runaround.</h2>
          </FadeIn>
          <div className="cs-steps">
            {STEPS.map((s, i) => (
              <FadeIn key={s.title} delay={i * 100} className="cs-step">
                <div className="cs-step-num">0{i + 1}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </FadeIn>
            ))}
          </div>
          <FadeIn style={{ marginTop: 64 }}>
            <span className="cs-eyebrow">Service area</span>
            <h2 className="cs-display cs-h2" style={{ fontSize: "clamp(1.8rem,3.4vw,2.6rem)" }}>Greater Houston, based in Sugar Land</h2>
            <div className="cs-areas">{SERVICE_AREAS.map((a) => <span key={a}>{a}</span>)}</div>
          </FadeIn>
        </div>
      </section>

      {/* Projects from the admin panel (hidden until real ones are added) */}
      {projects.length > 0 && (
        <section id="projects" className="cs-section">
          <div className="cs-wrap">
            <FadeIn className="cs-section-head">
              <div>
                <span className="cs-eyebrow">{T(projectsHeader.eyebrow, "projectsHeader:Eyebrow")}</span>
                <h2 className="cs-display cs-h2">{T(projectsHeader.heading, "projectsHeader:Heading")}</h2>
                <p style={{ color: "var(--muted)", margin: "10px 0 0" }}>{T(projectsHeader.subheading, "projectsHeader:Subheading")}</p>
              </div>
            </FadeIn>
            <div className="cs-projects">
              {projects.map((p, i) => (
                <FadeIn key={p.slug} delay={(i % 3) * 80} className="cs-project">
                  <img src={asset(p.imagePath)} alt={p.imageAlt} loading="lazy" />
                  <div>
                    <span className="cs-svc-tag" style={{ color: "var(--copper-2)" }}>{p.projectType} · {p.location}</span>
                    <h3 className="cs-display" style={{ fontSize: 24, margin: "6px 0 0" }}>{p.title}</h3>
                  </div>
                </FadeIn>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Reviews mixed with job videos */}
      <section id="reviews" className="cs-section">
        <div className="cs-wrap">
          <FadeIn className="cs-section-head">
            <div>
              <span className="cs-eyebrow">{T(testimonialsHeader.eyebrow, "testimonialsHeader:Eyebrow")}</span>
              <h2 className="cs-display cs-h2">{T(testimonialsHeader.heading, "testimonialsHeader:Heading")}</h2>
            </div>
          </FadeIn>
          <div className="cs-rev-grid">
            <FadeIn className="cs-rating">
              <span className="cs-g">GOOGLE REVIEWS</span>
              <div className="cs-rating-score">5.0</div>
              <Stars size={20} />
              <span style={{ color: "#cfc7bb" }}>{T(testimonialsHeader.ratingLabel, "testimonialsHeader:Rating label")}</span>
              {biz.googleReviewsUrl && <a className="cs-btn cs-btn-copper" style={{ marginTop: 8 }} href={biz.googleReviewsUrl} target="_blank" rel="noopener noreferrer">Read them on Google</a>}
              {biz.googleReviewsUrl && <a className="cs-btn cs-btn-ghost" href={biz.googleReviewsUrl} target="_blank" rel="noopener noreferrer">Leave a review</a>}
            </FadeIn>
            {reviewItems.map((item, k) => (
              <FadeIn key={k} delay={(k % 4) * 80}>
                {item.kind === "video" ? <VideoTile {...item.v} /> : <ReviewCard {...item.t} index={item.i} T={T} />}
              </FadeIn>
            ))}
          </div>
          <div className="cs-follow">
            <b>{T(contact.followUsLabel ?? "Follow the work", "contact:Follow us label")}:</b>
            {Object.keys(SOCIAL_ICONS).filter((k) => socialLinks?.[k]).map((k) => (
              <a key={k} href={socialLinks[k]} target="_blank" rel="noopener noreferrer">{SOCIAL_ICONS[k]} {SOCIAL_NAMES[k]}</a>
            ))}
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="cs-section cs-stone" style={{ overflow: "hidden" }}>
        <div className="cs-wrap cs-about">
          <FadeIn className="cs-about-photo">
            <img src={asset("img/about-zafar.jpg")} alt="Zafar, licensed electrician and owner of Copperstone Electric" loading="lazy" />
          </FadeIn>
          <FadeIn delay={120}>
            <span className="cs-eyebrow">{T(about.eyebrow, "about:Eyebrow")}</span>
            <h2 className="cs-display cs-h2">{T(about.titleLineOne, "about:Title line one")}<span className="cs-accent">{T(about.titleAccent, "about:Title accent")}</span></h2>
            <p style={{ marginTop: 22 }}>{T(about.body, "about:About body")}</p>
            <p className="cs-about-em">{T(about.emphasis, "about:Emphasis")}</p>
            <div className="cs-checks">
              {about.bullets.map((b) => <div key={b}><Check size={18} strokeWidth={3} />{b}</div>)}
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <a href="#contact" className="cs-btn cs-btn-dark">{T(about.cta, "about:CTA label")} <ArrowRight size={15} /></a>
            </div>
            {storyVideo && (
              <div style={{ maxWidth: 240, marginTop: 28 }}><VideoTile {...storyVideo} /></div>
            )}
          </FadeIn>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="cs-section">
        <div className="cs-wrap cs-contact">
          <FadeIn>
            <span className="cs-eyebrow">{T(contact.eyebrow, "contact:Eyebrow")}</span>
            <h2 className="cs-display cs-h2">{T(contact.titleLineOne, "contact:Title line one")}<span className="cs-accent">{T(contact.titleAccent, "contact:Title accent")}</span></h2>
            <p style={{ color: "var(--muted)", fontSize: 17, margin: "18px 0 22px" }}>{T(contact.body, "contact:Contact body")}</p>
            <div className="cs-reach">
              <a href={biz.phoneHref}><Phone size={20} /><span>Call<small>{biz.phoneDisplay}</small></span></a>
              {biz.smsHref && <a href={biz.smsHref}><MessageSquare size={20} /><span>Text<small>{biz.phoneDisplay}</small></span></a>}
              {biz.whatsappHref && <a href={biz.whatsappHref} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} /><span>WhatsApp<small>Message us</small></span></a>}
              <a href={`mailto:${biz.email}`}><Mail size={20} /><span>Email<small style={{ wordBreak: "break-all" }}>{biz.email}</small></span></a>
              {biz.hours && <div><Clock size={20} /><span>Hours<small>{biz.hours}</small></span></div>}
              <div><MapPin size={20} /><span>{biz.serviceArea}<small>{biz.serviceAreaSubtext}</small></span></div>
            </div>
            <div className="cs-contact-photo"><img src={asset("img/contact-zafar.jpg")} alt="Zafar on a job site" loading="lazy" /></div>
          </FadeIn>

          <FadeIn delay={120}>
            <form className="cs-form" onSubmit={handleSubmit} noValidate>
              {submitted ? (
                <div className="cs-success">
                  <CheckCircle size={52} color="var(--copper)" />
                  <h3>{contact.successTitle}</h3>
                  <p style={{ color: "var(--muted)", margin: 0 }}>{contact.successBody}</p>
                  <button type="button" className="cs-btn cs-btn-line" onClick={() => { setForm(EMPTY_FORM); setSubmitted(false); }}>{contact.resendLabel}</button>
                </div>
              ) : (
                <>
                  <h3>{contact.formTitle}</h3>
                  <p style={{ color: "var(--muted)", margin: 0, fontSize: 14 }}>{biz.responseTime}.</p>

                  <div className="cs-form-step">Step 1 of 2 · What do you need?</div>
                  <div className="cs-chips" role="radiogroup" aria-label="Job type">
                    {JOB_TYPES.map((j) => (
                      <button type="button" key={j} role="radio" aria-checked={form.jobType === j} className={`cs-chip${form.jobType === j ? " on" : ""}`} onClick={() => set("jobType", j)}>{j}</button>
                    ))}
                  </div>

                  <div className="cs-form-step">Step 2 of 2 · How do we reach you?</div>
                  <div className="cs-fields">
                    <Field label={`${contact.nameLabel ?? "Name"} *`} error={errors.name}>
                      <input autoComplete="name" placeholder={contact.namePlaceholder} value={form.name} maxLength={60} onChange={(e) => set("name", e.target.value)} />
                    </Field>
                    <Field label={`${contact.phoneLabel ?? "Phone"} *`} error={errors.phone}>
                      <input type="tel" autoComplete="tel" placeholder={contact.phonePlaceholder} value={form.phone} onChange={(e) => set("phone", formatPhone(e.target.value))} />
                    </Field>
                    <Field label={contact.emailLabel ?? "Email"} error={errors.email}>
                      <input type="email" autoComplete="email" placeholder={contact.emailPlaceholder} value={form.email} onChange={(e) => set("email", e.target.value)} />
                    </Field>
                    <Field label="ZIP code *" error={errors.zip}>
                      <input inputMode="numeric" autoComplete="postal-code" placeholder="77479" value={form.zip} onChange={(e) => set("zip", e.target.value.replace(/\D/g, "").slice(0, 5))} />
                    </Field>
                    <Field label={contact.serviceLabel ?? "Service"} className="cs-full">
                      <select value={form.service} onChange={(e) => set("service", e.target.value)}>
                        <option value="">{contact.servicePlaceholder}</option>
                        {serviceOptions.map((o) => <option key={o}>{o}</option>)}
                      </select>
                    </Field>
                    <Field label={contact.messageLabel ?? "Details"} className="cs-full">
                      <textarea rows={4} placeholder={contact.messagePlaceholder} value={form.message} maxLength={2000} onChange={(e) => set("message", e.target.value)} />
                    </Field>
                    <div className="cs-full">
                      <div className="cs-field"><label>Best way to reach you</label></div>
                      <div className="cs-chip-row" role="radiogroup" aria-label="Best way to reach you">
                        {["Call", "Text", "WhatsApp", "Email"].map((c) => (
                          <button type="button" key={c} role="radio" aria-checked={form.contactBy === c} className={`cs-chip${form.contactBy === c ? " on" : ""}`} onClick={() => set("contactBy", c)}>{c}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {errors.submit && <p className="cs-err" style={{ marginTop: 14 }}>{errors.submit}</p>}
                  <button type="submit" disabled={sending} className="cs-btn cs-btn-copper" style={{ width: "100%", marginTop: 22, padding: 17, fontSize: 16, opacity: sending ? 0.7 : 1 }}>
                    {sending ? contact.sendingLabel : contact.submitLabel} {!sending && <ArrowRight size={16} />}
                  </button>
                </>
              )}
            </form>
          </FadeIn>
        </div>
      </section>

      {/* Footer */}
      <footer className="cs-footer">
        <div className="cs-wrap">
          <div className="cs-footer-grid">
            <div>
              <div className="cs-logo" style={{ marginBottom: 16 }}>
                <span className="cs-logo-mark">CS</span>
                <span className="cs-logo-text">{biz.brandPrimary}<small>{biz.brandSecondary}</small></span>
              </div>
              <p style={{ margin: "0 0 16px", maxWidth: 300 }}>{biz.footerTagline}{biz.licenseNumber ? ` TECL ${biz.licenseNumber}.` : ""}</p>
              <SocialIcons links={socialLinks} />
            </div>
            <div>
              <h4>Services</h4>
              <ul>{services.map((s) => <li key={s.title}><a href="#services">{s.title}</a></li>)}</ul>
            </div>
            <div>
              <h4>Company</h4>
              <ul>{navLinks.map((l) => <li key={l}><a href={`#${l.toLowerCase()}`}>{l}</a></li>)}</ul>
            </div>
            <div>
              <h4>Contact</h4>
              <ul>
                <li><a href={biz.phoneHref}>{biz.phoneDisplay}</a></li>
                <li><a href={`mailto:${biz.email}`}>{biz.email}</a></li>
                <li>{biz.hours}</li>
                <li>{biz.serviceArea} · {biz.serviceAreaSubtext}</li>
              </ul>
            </div>
          </div>
          <div className="cs-footer-bottom">
            <span>{T(biz.copyright, "business:Copyright")}</span>
            <span>Some photos on this site are AI-generated illustrations. Job videos are real.</span>
          </div>
        </div>
      </footer>

      {/* Sticky mobile actions */}
      <div className="cs-mobilebar">
        <a href={biz.phoneHref}><Phone size={17} /> Call</a>
        <a href={biz.smsHref || biz.phoneHref}><MessageSquare size={17} /> Text</a>
        <a href="#contact">Get a quote</a>
      </div>

      <style>{`@keyframes cursorBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }`}</style>
    </div>
  );
}

function Field({ label, error, className = "", children }) {
  return (
    <div className={`cs-field ${error ? "err" : ""} ${className}`}>
      <label>{label}{children}</label>
      {error && <div className="cs-err">{error}</div>}
    </div>
  );
}

function ServiceCard({ title, tag, image, desc, items, index, T, previewCursor, learnMoreLabel }) {
  const itemCursor = getListCursorLocation(items, `services[${index}].items`, previewCursor);
  return (
    <article className="cs-svc" style={{ height: "100%" }}>
      {image && <div className="cs-svc-img"><img src={asset(image)} alt={title} loading="lazy" /></div>}
      <div className="cs-svc-body">
        <span className="cs-svc-tag">{T(tag, `services[${index}].tag`)}</span>
        <h3>{T(title, `services[${index}].title`)}</h3>
        <p>{T(desc, `services[${index}].desc`)}</p>
        <ul>
          {items.map((item, k) => (
            <li key={item}>{itemCursor?.itemIndex === k ? renderTextAtIndex(item, itemCursor.localIndex, `services[${index}].items`) : item}</li>
          ))}
        </ul>
        <a href="#contact" className="cs-svc-link">{T(learnMoreLabel ?? "Ask about this", "servicesHeader:Learn more label")} →</a>
      </div>
    </article>
  );
}

function ReviewCard({ name, role, quote, index, T }) {
  return (
    <figure className="cs-review" style={{ margin: 0 }}>
      <Stars />
      <q>{T(quote, `testimonials[${index}].quote`)}</q>
      <figcaption className="cs-review-who">
        <span className="cs-avatar">{name?.[0]}</span>
        <span><b>{T(name, `testimonials[${index}].name`)}</b><small>{T(role, `testimonials[${index}].role`)}</small></span>
      </figcaption>
      <span className="cs-g">Google review</span>
    </figure>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </HashRouter>
  );
}
