import { useEffect, useState } from "react";
import { SERVICES as FALLBACK_PAGES, NAV_SERVICES as FALLBACK_NAV } from "../data/Services";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

const COPY = {
  nails: {
    icon: "💅",
    short: "Manicures, pedicures and extensions",
    tagline: "Clean cuticles, even shape, a finish that lasts.",
    intro: "From a gel manicure to a full set of extensions, every visit starts with a short consultation so we shape and finish your nails the way you wear them day to day.",
    includes: ["Nail consultation", "Shaping and cuticle care", "Colour of your choice", "A finish sealed to last"],
    goodToKnow: [
      "Come with bare nails or tell us when you book if you are wearing gel or acrylic.",
      "Gel colour usually lasts 2 to 3 weeks.",
      "Bring a photo if you have a shape or colour in mind.",
    ],
    faqs: [
      { q: "How long does a gel manicure last?", a: "Most clients get two to three weeks of wear. Book a refresh around the three-week mark to keep nails healthy." },
      { q: "Can I add nail art?", a: "Yes. Simple art can be added on the day, or booked as its own set." },
    ],
  },
  lashes: {
    icon: "✨",
    short: "Classic, hybrid and lash lifts",
    tagline: "Soft, even lashes that still look like you.",
    intro: "Classic and hybrid sets are mapped to your eye shape. A lift and tint is there when you want your own lashes, just more awake.",
    includes: ["Lash consultation", "Patch-test advice if you need it", "Mapped lengths", "Aftercare notes"],
    goodToKnow: [
      "Arrive with clean lashes and no mascara or oil-based makeup.",
      "Avoid steam, swimming and rubbing for 24 hours after a set.",
      "Fills are usually due every 2 to 3 weeks.",
    ],
    faqs: [
      { q: "Will extensions damage my natural lashes?", a: "Not when they are applied and removed correctly. We match the weight of each extension to your natural lash." },
      { q: "How long does a lift last?", a: "A lift and tint usually lasts 6 to 8 weeks, until your natural lashes grow out." },
    ],
  },
  makeup: {
    icon: "💄",
    short: "Soft glam and bridal makeup",
    tagline: "Skin that looks like skin, with the finish you asked for.",
    intro: "Soft glam for evenings and events, and a longer bridal sitting when the day needs to last from morning photos to the last dance.",
    includes: ["Skin prep", "A look planned around your outfit and lighting", "Lashes if the look needs them"],
    goodToKnow: [
      "Come with a clean face, or tell us if you will arrive in other makeup.",
      "Bring the outfit or a photo of the neckline and jewellery.",
      "Bridal bookings should be made at least 3 weeks ahead.",
    ],
    faqs: [
      { q: "Do you offer a bridal trial?", a: "Yes. Book a trial before the wedding so we can lock the look, then repeat it on the day." },
      { q: "Can I book makeup with nails or lashes?", a: "Yes. Add those services in the same booking if the artists are free." },
    ],
  },
  brows: {
    icon: "🪞",
    short: "Shape, tint and brow care",
    tagline: "A tidy brow that still looks like yours.",
    intro: "We map the shape to your face, then tint if you want more definition. The appointment is short and easy to add to nails or lashes.",
    includes: ["Brow mapping", "Shape and tidy", "Tint if you booked it", "Aftercare advice"],
    goodToKnow: [
      "Avoid retinol and brow lamination for a few days before a tint.",
      "Tell us about sensitive skin or a recent wax.",
    ],
    faqs: [
      { q: "How long does a tint last?", a: "Most tints last 2 to 4 weeks, depending on your skin and aftercare." },
    ],
  },
};

const fmtTime = (mins) => {
  const n = Number(mins) || 0;
  const h = Math.floor(n / 60);
  const m = n % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
};

export function pageFromCategory(category) {
  const copy = COPY[category.slug] || {};
  const services = category.services || [];
  return {
    slug: category.slug,
    icon: category.icon || copy.icon || "💅",
    title: category.title,
    short: category.desc || copy.short || "",
    tagline: copy.tagline || category.desc || category.title,
    intro: copy.intro || category.desc || `Treatments in ${category.title}.`,
    options: services.map((s) => ({
      id: s.slug || s.id,
      name: s.name,
      desc: s.note || s.description || "",
      time: fmtTime(s.min || s.duration_minutes),
      price: Number(s.price) || 0,
    })),
    includes: copy.includes || ["Consultation", "The treatment you booked", "Aftercare advice"],
    goodToKnow: copy.goodToKnow || ["Please arrive a few minutes early.", "Tell us about allergies when you book."],
    faqs: copy.faqs || [],
  };
}

export function navFromPages(pages) {
  return pages.map((s) => ({
    icon: s.icon,
    title: s.title,
    desc: s.short,
    href: `/services/${s.slug}`,
  }));
}

export async function fetchServiceMenu() {
  const res = await fetch(`${API}/services/menu`);
  if (!res.ok) throw new Error("Could not load services");
  const data = await res.json();
  const categories = (data.categories || []).filter((c) => c.visible !== false);
  return {
    pages: categories.map(pageFromCategory),
    addons: data.addons || [],
    categories,
  };
}

export function useServiceMenu() {
  const [pages, setPages] = useState([]);
  const [addons, setAddons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fromApi, setFromApi] = useState(false);

  useEffect(() => {
    let live = true;
    fetchServiceMenu()
      .then((menu) => {
        if (!live) return;
        if (menu.pages.length) {
          setPages(menu.pages);
          setAddons(menu.addons);
          setFromApi(true);
        } else {
          setPages(FALLBACK_PAGES);
        }
      })
      .catch(() => {
        if (!live) return;
        setPages(FALLBACK_PAGES);
        setFromApi(false);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  return { pages, addons, loading, fromApi, nav: fromApi ? navFromPages(pages) : FALLBACK_NAV };
}

export { FALLBACK_NAV, FALLBACK_PAGES };
