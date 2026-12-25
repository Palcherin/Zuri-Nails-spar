// All service content lives here. Add or edit a service and the navbar,
// the overview page and the detail page all update automatically.

export const PHONE = "+254 700 000 000";
export const PHONE_HREF = "tel:+254700000000";

export const kes = (n) => `KES ${n.toLocaleString("en-KE")}`;
export const bookHref = (slug) => `/booking?service=${slug}`;

export const SERVICES = [
  {
    slug: "manicures",
    icon: "💅",
    title: "Manicures",
    short: "Classic, gel & Russian",
    tagline: "Clean cuticles, even shape, a finish that lasts.",
    intro:
      "From a quick polish change to a detailed Russian manicure, every visit starts with a consultation so we shape and finish your nails the way you wear them day to day.",
    options: [
      { name: "Classic Manicure", desc: "Shape, cuticle care, hand massage and polish.", time: "45 min", price: 1200 },
      { name: "Gel Manicure", desc: "Classic prep with long-wear gel colour, cured under LED.", time: "60 min", price: 1800 },
      { name: "Russian Manicure", desc: "Precision dry cuticle work with gel polish. Neat for weeks.", time: "75 min", price: 2500 },
      { name: "Gel Removal", desc: "Gentle soak-off with a nourishing cuticle oil.", time: "20 min", price: 500 },
    ],
    includes: ["Nail consultation", "Shaping and buffing", "Cuticle care", "Hand massage", "Colour of your choice"],
    goodToKnow: [
      "Come with bare nails or tell us when you book if you are wearing gel or acrylic.",
      "Gel manicures usually last 2 to 3 weeks.",
      "Bring a photo if you have a shape or colour in mind.",
    ],
    faqs: [
      { q: "How long does a gel manicure last?", a: "Most clients get two to three weeks of wear. Book a refresh around the three-week mark to keep nails healthy." },
      { q: "What is a Russian manicure?", a: "It is a dry technique that uses a fine e-file to clean the cuticle area very precisely. It takes longer, and the result looks cleaner and grows out more evenly." },
      { q: "Can I add nail art?", a: "Yes. Simple art can be added on the day. See Nail Art for custom designs." },
    ],
  },
  {
    slug: "pedicures",
    icon: "🦶",
    title: "Pedicures",
    short: "Spa, gel & deluxe",
    tagline: "Soft heels, tidy toes, an hour to sit still.",
    intro:
      "Our pedicures include a warm soak, callus care and a long massage. Choose the level that suits your feet and your schedule.",
    options: [
      { name: "Spa Pedicure", desc: "Soak, scrub, callus care, massage and polish.", time: "60 min", price: 1800 },
      { name: "Gel Pedicure", desc: "Spa pedicure finished with chip-resistant gel colour.", time: "75 min", price: 2400 },
      { name: "Deluxe Pedicure", desc: "Gel pedicure with a mask, hot towels and an extended massage.", time: "90 min", price: 3200 },
    ],
    includes: ["Warm foot soak", "Nail shaping and cuticle care", "Callus smoothing", "Exfoliating scrub", "Massage and moisturiser"],
    goodToKnow: [
      "Please skip shaving your legs for 24 hours before your visit.",
      "Tell us about any cuts, infections or sensitive skin when you book.",
      "Open-toe shoes make the trip home easier.",
    ],
    faqs: [
      { q: "Are your tools sterilised?", a: "Metal tools are sterilised between clients and files and buffers are single-use. Basins are cleaned and disinfected after every pedicure." },
      { q: "Can I get a pedicure while pregnant?", a: "Generally yes. Let us know so we can choose gentle products and a comfortable position." },
    ],
  },
  {
    slug: "acrylics",
    icon: "✨",
    title: "Acrylics & Extensions",
    short: "Full sets, fills, builder gel",
    tagline: "Length, strength and shape, built to your hands.",
    intro:
      "Whether you want a short natural-looking set or long statement nails, we build to suit your nail bed and lifestyle, then keep them fresh with regular fills.",
    options: [
      { name: "Acrylic Full Set", desc: "Tips or forms, sculpted and finished in your colour.", time: "2 hr", price: 3500 },
      { name: "Acrylic Fill", desc: "Rebalance and refresh growth every 2 to 3 weeks.", time: "90 min", price: 2200 },
      { name: "Builder Gel Overlay", desc: "A strong, lightweight layer over your natural nails.", time: "75 min", price: 2800 },
      { name: "Gel-X Extensions", desc: "Soft-gel tips applied fast, with less filing.", time: "90 min", price: 3200 },
      { name: "Removal", desc: "Safe removal with no damage to the natural nail.", time: "30 min", price: 800 },
    ],
    includes: ["Consultation on length and shape", "Full prep and cuticle care", "Sculpting or tip application", "Colour and top coat"],
    goodToKnow: [
      "Never pull or pick off extensions. Book a removal instead.",
      "Plan for a fill every 2 to 3 weeks.",
      "Allow extra time if you want nail art on top.",
    ],
    faqs: [
      { q: "Will acrylics damage my nails?", a: "Not when applied and removed correctly. Damage usually comes from peeling or forcing them off." },
      { q: "Acrylic or builder gel?", a: "Acrylic suits long, strong sets. Builder gel is lighter and suits shorter, natural-looking nails. We will recommend one at your consultation." },
    ],
  },
  {
    slug: "nail-art",
    icon: "🎨",
    title: "Nail Art",
    short: "Custom designs, chrome, 3D",
    tagline: "Bring a picture. We will make it fit your nails.",
    intro:
      "From a single accent nail to a full hand-painted set, our artists work from your reference photos and mood. Pricing is per nail so you only pay for what you choose.",
    options: [
      { name: "Simple Art", desc: "Lines, dots, French tips, small motifs. Per nail.", time: "+5 min / nail", price: 100 },
      { name: "Chrome & Cat-Eye", desc: "Mirror chrome, aurora or magnetic gel effects. Full set.", time: "+20 min", price: 800 },
      { name: "Hand-painted Design", desc: "Detailed illustration or florals. Per nail.", time: "+10 min / nail", price: 250 },
      { name: "3D Art & Charms", desc: "Sculpted flowers, gems and charms. Per nail.", time: "+10 min / nail", price: 300 },
    ],
    includes: ["Design consultation", "Colour matching", "Hand-painted detail", "Sealed with a protective top coat"],
    goodToKnow: [
      "Send reference photos when you book so we can allow enough time.",
      "Art is added to a manicure or extension booking.",
      "Charms and 3D pieces are best kept off during heavy cleaning or workouts.",
    ],
    faqs: [
      { q: "Can you copy a design from Instagram?", a: "We can recreate the look and adapt it to your nail shape and length." },
      { q: "How do I get a quote?", a: "Message us a photo and we will estimate the time and price before you book." },
    ],
  },
  {
    slug: "spa",
    icon: "🌸",
    title: "Spa Add-ons",
    short: "Paraffin, massage, scrubs",
    tagline: "Add ten minutes. Leave with softer hands and feet.",
    intro:
      "Add any of these to a manicure or pedicure. They are designed to be quick, so you can upgrade a visit without changing your plans.",
    options: [
      { name: "Paraffin Wax Treatment", desc: "Warm wax for deeply moisturised hands or feet.", time: "15 min", price: 700 },
      { name: "Extended Massage", desc: "Ten extra minutes of hand, arm, foot or calf massage.", time: "10 min", price: 500 },
      { name: "Sugar Scrub", desc: "Exfoliating scrub that removes dry skin and smooths texture.", time: "10 min", price: 400 },
      { name: "Hydrating Mask", desc: "Cooling mask for dry or tired skin, with hot towels.", time: "15 min", price: 600 },
    ],
    includes: ["Added to any manicure or pedicure", "Premium oils and butters", "Hot towel finish"],
    goodToKnow: [
      "Add-ons are booked together with a manicure or pedicure.",
      "Let us know about any skin allergies or sensitivities.",
    ],
    faqs: [
      { q: "Can I book an add-on on its own?", a: "Add-ons are offered with a manicure or pedicure. Call us if you have something specific in mind." },
    ],
  },
  {
    slug: "bridal",
    icon: "👰",
    title: "Bridal & Events",
    short: "Parties & group bookings",
    tagline: "Your whole group, done together, on time.",
    intro:
      "We take care of brides, bridesmaids, birthday groups and corporate events at the studio, and travel to selected venues in Nairobi. Book early for weekend dates.",
    options: [
      { name: "Bridal Trial", desc: "Test your design and colour before the big day.", time: "90 min", price: 3000 },
      { name: "Bridal Manicure & Pedicure", desc: "Gel manicure and spa pedicure, with a glass of something cold.", time: "2.5 hr", price: 4800 },
      { name: "Group Package (4+ guests)", desc: "Gel manicures for the group with a private area at the studio.", time: "Ask us", price: 1600 },
      { name: "On-site Visit", desc: "We come to your home, hotel or venue. Travel fee applies.", time: "Ask us", price: 5000 },
    ],
    includes: ["A dedicated technician for the bride", "Colour and design planning", "Group seating together", "Refreshments"],
    goodToKnow: [
      "Book at least 3 weeks ahead for weddings and peak dates.",
      "A 30% deposit secures your date.",
      "Group package price is per guest. On-site visits start from the price shown.",
    ],
    faqs: [
      { q: "Can we take over the studio?", a: "For groups of 8 or more, we can arrange a private time slot. Call us to check availability." },
      { q: "What if someone is late?", a: "Please arrive on time. Late guests may need a shorter service so the rest of the group is not delayed." },
    ],
  },
];

export const getService = (slug) => SERVICES.find((s) => s.slug === slug);
export const fromPrice = (s) => {
  const prices = (s.options || []).map((o) => o.price);
  return prices.length ? Math.min(...prices) : 0;
};

// Shape the navbar expects for its Services menu.
export const NAV_SERVICES = SERVICES.map((s) => ({
  icon: s.icon,
  title: s.title,
  desc: s.short,
  href: `/services/${s.slug}`,
}));