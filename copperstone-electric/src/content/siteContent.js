import { Mail, MapPin } from "lucide-react";

// Bump when the default copy changes in a way old published copy must not override.
export const CONTENT_VERSION = 2;

export const NAV_LINKS = ["Services", "Reviews", "About", "Contact"];

export const SOCIAL_LINKS = {
  facebook: "https://www.facebook.com/share/1AefHaHG1Y/",
  instagram: "https://www.instagram.com/copperstone.electric/",
  linkedin: "",
  youtube: "https://www.youtube.com/@copperstoneelectric",
};

export const BUSINESS_INFO = {
  companyName: "Copperstone Electric LLC",
  brandPrimary: "COPPERSTONE",
  brandSecondary: "ELECTRIC",
  // Number from the Google Business Profile (1 Dec 2026). Confirm with Zafar before launch.
  phoneDisplay: "(628) 777-4883",
  phoneHref: "tel:+16287774883",
  smsHref: "sms:+16287774883",
  whatsappHref: "https://wa.me/16287774883",
  email: "info@copperstoneelectric.com",
  licenseNumber: "",
  hours: "Mon to Fri, 8 AM to 5 PM",
  googleReviewsUrl: "https://maps.app.goo.gl/x9PHG3vyja81RwLg9",
  serviceArea: "Greater Houston",
  serviceAreaSubtext: "Based in Sugar Land, TX",
  responseTime: "We reply within 1 business day",
  availabilityLabel: "Call or text",
  footerTagline: "Licensed Texas electrical contractor. Fully insured.",
  copyright: "© 2026 Copperstone Electric LLC",
  headerCtaLabel: "Get a quote",
};

export const HERO_CONTENT = {
  eyebrow: "Greater Houston · Commercial & residential",
  titleLineOne: "Electrical work done right,",
  titleAccent: "on time and to code.",
  body: "Lighting, panels, repairs and new circuits for businesses and homes. You deal with Zafar, the licensed electrician who owns the company, from the first call to the final check.",
  primaryCta: "Get a free quote",
  secondaryCta: "Call now",
};

export const BENEFITS = [
  { title: "Licensed in Texas", desc: "Texas electrical contractor, fully insured." },
  { title: "5.0 on Google", desc: "Every review so far is five stars." },
  { title: "Owner on every job", desc: "Zafar diagnoses and signs off the work himself." },
  { title: "Clean, tested, done", desc: "We test everything and leave the site clean." },
];

export const SERVICES_HEADER = {
  eyebrow: "Services",
  heading: "What I can do for you",
  learnMoreLabel: "Ask about this",
};

export const SERVICES = [
  {
    title: "Commercial lighting",
    tag: "Offices · retail · warehouses",
    image: "img/svc-commercial-lighting.jpg",
    desc: "LED upgrades, fixture replacement and repairs for offices, shops and warehouses, done around your opening hours.",
    items: ["LED retrofits", "Ballast and driver replacement", "Fixture repair"],
  },
  {
    title: "Exit and emergency lights",
    tag: "Schools · offices · public buildings",
    image: "img/svc-exit-emergency.jpg",
    desc: "Install, test and replace exit signs and emergency lights so they work when the power goes out.",
    items: ["Exit sign install", "Battery and lamp checks", "Emergency light testing"],
  },
  {
    title: "Parking lot and pole lights",
    tag: "Lots · yards · exteriors",
    image: "img/svc-pole-lights.jpg",
    desc: "Repair and replace pole lights, wall packs and exterior lighting, with our own lift.",
    items: ["Pole light repair", "Wall packs", "Photocells and timers"],
  },
  {
    title: "Panels and breakers",
    tag: "Homes · businesses",
    image: "img/svc-panels.jpg",
    desc: "Breaker replacement, panel repairs and upgrades when your panel can't keep up.",
    items: ["Breaker replacement", "Panel repair", "Panel upgrades"],
  },
  {
    title: "Outlets and new circuits",
    tag: "Homes · offices · computer rooms",
    image: "img/svc-outlets.jpg",
    desc: "New outlets and dedicated circuits for computers, appliances and equipment.",
    items: ["New outlets", "Dedicated circuits", "Switch and outlet replacement"],
  },
  {
    title: "Troubleshooting and repair",
    tag: "Something stopped working",
    image: "img/svc-troubleshooting.jpg",
    desc: "Lights out, breaker tripping, dead outlets. We find the cause and fix it properly.",
    items: ["Full system diagnostic", "Tripping breakers", "Dead switches and outlets"],
  },
];

// Placeholder projects removed. Real projects come from the admin panel (Supabase).
export const PROJECTS = [];

export const PROJECTS_HEADER = {
  eyebrow: "Projects",
  heading: "Recent projects",
  subheading: "Real jobs from the last few months.",
  ctaLabel: "Start your project",
};

export const PROJECTS_NOTE = "";

// Real job reels (compressed copies of the social posts). Need Zafar's OK per clip.
export const VIDEOS = [
  { src: "video/jobfile01.mp4", poster: "video/jobfile01.jpg", title: "The parts for these lights aren't made anymore", tag: "Lighting repair" },
  { src: "video/fixed01.mp4", poster: "video/fixed01.jpg", title: "Fixed, tested and cleaned up", tag: "Emergency lighting" },
  { src: "video/part01.mp4", poster: "video/part01.jpg", title: "The broken part I found and changed", tag: "Lighting repair" },
  { src: "video/start01.mp4", poster: "video/start01.jpg", title: "I started Copperstone from my garage", tag: "Meet Zafar" },
];

export const ABOUT_CONTENT = {
  eyebrow: "About",
  titleLineOne: "I'm Zafar.",
  titleAccent: "I run Copperstone Electric.",
  body: "I started Copperstone from my garage and grew it one job at a time across Greater Houston. When you call, you get me. I come out, find the real problem, explain it in plain words and give you a written price before any work starts.",
  emphasis: "No surprise charges, no half-finished jobs, no mess left behind.",
  bullets: ["Licensed in Texas", "Fully insured", "Commercial & residential", "Own lift for exterior work", "Written quotes", "Based in Sugar Land"],
  cta: "Talk to Zafar",
};

export const TESTIMONIALS_HEADER = {
  eyebrow: "Reviews",
  heading: "What customers say, and the work behind it",
  ratingLabel: "5.0 on Google · 5 reviews",
};

// Real Google reviews, copied 1 Dec 2026. Keep wording as written; trim only.
export const TESTIMONIALS = [
  {
    name: "Islam S.",
    role: "Breaker troubleshooting and replacement",
    quote: "Mr. Zafar quickly diagnosed the issue with my breaker and replaced it professionally. He was knowledgeable, efficient, and made sure everything was working properly. Highly recommend his services to anyone looking for a reliable electrician!",
  },
  {
    name: "Nursultan",
    role: "New outlets for a business",
    quote: "Copperstone Electric did a good job at our computer club. We needed more outlets for our computer setups, and we're happy with how everything turned out. Thanks for the help!",
  },
  {
    name: "Shokhan B.",
    role: "Patio lights and system diagnostic",
    quote: "They fixed the broken switch controlling the patio lights and cameras, and also did a full system diagnostic to identify what else needed attention. Professional, knowledgeable, and easy to work with. Highly recommend!",
  },
];

export const STEPS = [
  { title: "Tell us the job", desc: "Call, text, WhatsApp or send the form. Photos help." },
  { title: "Visit and written quote", desc: "Zafar looks at it and gives you a clear price before work starts." },
  { title: "Done, tested, cleaned up", desc: "We finish the work, test it and leave the site clean." },
];

export const SERVICE_AREAS = ["Houston", "Sugar Land", "Missouri City", "Stafford", "Richmond", "Rosenberg", "Katy", "Pearland", "Bellaire", "Cypress", "Spring", "The Woodlands"];

export const CONTACT_METHODS = [
  { icon: Mail, value: BUSINESS_INFO.email, sub: BUSINESS_INFO.responseTime },
  { icon: MapPin, value: BUSINESS_INFO.serviceArea, sub: BUSINESS_INFO.serviceAreaSubtext },
];

export const CONTACT_CONTENT = {
  eyebrow: "Contact",
  titleLineOne: "Get a free quote.",
  titleAccent: "Pick whatever is easiest.",
  body: "Call, text or WhatsApp for anything urgent. For a quote, send the form and Zafar gets back to you.",
  formTitle: "Request a quote",
  successTitle: "Request received.",
  successBody: "Thanks. Zafar will contact you within 1 business day.",
  resendLabel: "Send another request",
  submitLabel: "Send my request",
  sendingLabel: "Sending...",
  followUsLabel: "Follow the work",
  nameLabel: "Name",
  emailLabel: "Email",
  phoneLabel: "Phone",
  serviceLabel: "What do you need?",
  messageLabel: "Tell us about the job",
  namePlaceholder: "Your name",
  emailPlaceholder: "you@example.com (optional)",
  phonePlaceholder: "(713) 555-0000",
  servicePlaceholder: "Select a service...",
  messagePlaceholder: "What's going on, and where? (optional)",
};

export const JOB_TYPES = ["Commercial project", "Home electrical", "Something stopped working"];

export const SERVICE_OPTIONS = [
  "Commercial lighting",
  "Exit and emergency lights",
  "Parking lot and pole lights",
  "Panels and breakers",
  "Outlets and new circuits",
  "Troubleshooting and repair",
  "Other",
];
