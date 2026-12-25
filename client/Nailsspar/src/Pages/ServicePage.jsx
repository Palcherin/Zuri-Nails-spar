import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { PHONE, PHONE_HREF, bookHref, fromPrice, kes } from "../Components/data/Services";
import { useServiceMenu } from "../Components/services/useServices.jsx";

const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mt-1 h-4 w-4 shrink-0 text-[#c9677e]" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

function NotFound() {
  return (
    <main id="main" className="mx-auto w-[min(640px,100%-40px)] py-24 font-['Jost',sans-serif] text-[#3b1f2e]">
      <h1 className="font-['Cormorant_Garamond',serif] text-4xl font-bold">We couldn’t find that service</h1>
      <p className="mt-4 text-[#5a3a4b]">It may have been renamed. Browse everything we offer instead.</p>
      <Link
        to="/services"
        className="mt-8 inline-flex rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-6 py-3 font-semibold text-white"
      >
        See all services
      </Link>
    </main>
  );
}

const ServicePage = () => {
  const { slug } = useParams();
  const { pages, loading } = useServiceMenu();
  const service = pages.find((s) => s.slug === slug);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = loading && !service
      ? "Services | Lumière Nail Spa"
      : service ? `${service.title} | Lumière Nail Spa` : "Service not found | Lumière Nail Spa";
  }, [slug, service, loading]);

  if (loading && !service) {
    return (
      <main id="main" className="mx-auto w-[min(640px,100%-40px)] py-24 font-['Jost',sans-serif] text-[#3b1f2e]">
        <p>Loading this service…</p>
      </main>
    );
  }

  if (!service) return <NotFound />;

  const others = pages.filter((s) => s.slug !== service.slug);

  return (
    <main id="main" className="bg-white font-['Jost',sans-serif] text-[#3b1f2e]">
      {/* Header */}
      <section className="bg-[#fbeff0]">
        <div className="mx-auto w-[min(1240px,100%-40px)] py-12 sm:py-16">
          <nav aria-label="Breadcrumb" className="text-[.88rem] text-[#5a3a4b]">
            <Link to="/services" className="hover:text-[#c9677e] hover:underline">
              Services
            </Link>
            <span aria-hidden="true" className="mx-2">/</span>
            <span aria-current="page">{service.title}</span>
          </nav>

          <div className="mt-6 flex items-start gap-5">
            <span
              aria-hidden="true"
              className="hidden h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white text-3xl shadow-[0_6px_18px_rgba(201,103,126,.2)] sm:grid"
            >
              {service.icon}
            </span>
            <div>
              <h1 className="font-['Cormorant_Garamond',serif] text-[2.6rem] font-bold leading-[1.05] sm:text-[3.6rem]">
                {service.title}
              </h1>
              <p className="mt-3 max-w-xl font-['Cormorant_Garamond',serif] text-[1.4rem] italic text-[#a94560]">
                {service.tagline}
              </p>
            </div>
          </div>

          <p className="mt-6 max-w-2xl text-[1.05rem] leading-relaxed text-[#5a3a4b]">{service.intro}</p>
        </div>
      </section>

      {/* Body */}
      <div className="mx-auto grid w-[min(1240px,100%-40px)] gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-14">
          {/* Price menu */}
          <section aria-labelledby="menu-heading">
            <h2 id="menu-heading" className="font-['Cormorant_Garamond',serif] text-[2rem] font-bold">
              Menu and prices
            </h2>
            <ul className="mt-5 divide-y divide-[#3b1f2e]/10 border-y border-[#3b1f2e]/10">
              {service.options.map((o) => (
                <li key={o.name} className="py-5">
                  <div className="flex items-baseline gap-3">
                    <h3 className="text-[1.05rem] font-semibold">{o.name}</h3>
                    <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-[#3b1f2e]/30" />
                    <span className="whitespace-nowrap font-semibold text-[#a94560]">{kes(o.price)}</span>
                  </div>
                  <p className="mt-1 max-w-xl text-[.95rem] leading-relaxed text-[#5a3a4b]">{o.desc}</p>
                  <p className="mt-1 text-[.82rem] text-[#5a3a4b]/70">{o.time}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* Includes */}
          <section aria-labelledby="includes-heading">
            <h2 id="includes-heading" className="font-['Cormorant_Garamond',serif] text-[2rem] font-bold">
              What’s included
            </h2>
            <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {service.includes.map((item) => (
                <li key={item} className="flex gap-3 leading-relaxed">
                  <Check />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          {/* Good to know */}
          <section aria-labelledby="know-heading" className="rounded-2xl bg-[#fbeff0] p-6 sm:p-8">
            <h2 id="know-heading" className="font-['Cormorant_Garamond',serif] text-[1.7rem] font-bold">
              Before you come
            </h2>
            <ul className="mt-4 space-y-3 leading-relaxed text-[#5a3a4b]">
              {service.goodToKnow.map((t) => (
                <li key={t} className="flex gap-3">
                  <Check />
                  {t}
                </li>
              ))}
            </ul>
          </section>

          {/* FAQ */}
          <section aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="font-['Cormorant_Garamond',serif] text-[2rem] font-bold">
              Questions about {service.title.toLowerCase()}
            </h2>
            <div className="mt-5 divide-y divide-[#3b1f2e]/10 border-y border-[#3b1f2e]/10">
              {service.faqs.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c9677e] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-open:rotate-180" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </summary>
                  <p className="mt-3 max-w-xl leading-relaxed text-[#5a3a4b]">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        {/* Booking card */}
        <aside aria-label="Book this service" className="lg:sticky lg:top-28 lg:self-start">
          <div className="rounded-2xl border border-[#3b1f2e]/10 p-6 shadow-[0_10px_40px_rgba(59,31,46,.08)]">
            <p className="text-[.9rem] text-[#5a3a4b]">Starting from</p>
            <p className="font-['Cormorant_Garamond',serif] text-[2.4rem] font-bold leading-tight">
              {kes(fromPrice(service))}
            </p>
            <Link
              to={bookHref(service.slug)}
              className="mt-5 flex items-center justify-center rounded-full bg-gradient-to-br from-[#c9677e] to-[#a94560] px-6 py-3.5 font-semibold tracking-wide text-white shadow-[0_6px_18px_rgba(201,103,126,.38)] transition-transform hover:-translate-y-0.5"
            >
              Book {service.title}
            </Link>
            <p className="mt-4 text-center text-[.9rem] text-[#5a3a4b]">
              Prefer to talk?{" "}
              <a href={PHONE_HREF} className="font-semibold text-[#c9677e] hover:underline">
                {PHONE}
              </a>
            </p>
            <p className="mt-4 border-t border-[#3b1f2e]/10 pt-4 text-center text-[.85rem] text-[#5a3a4b]">
              New clients get 15% off their first visit.
            </p>
          </div>
        </aside>
      </div>

      {/* Other services */}
      <section aria-labelledby="more-heading" className="border-t border-[#3b1f2e]/10 bg-[#fbeff0]/50">
        <div className="mx-auto w-[min(1240px,100%-40px)] py-12">
          <h2 id="more-heading" className="font-['Cormorant_Garamond',serif] text-[1.8rem] font-bold">
            Pair it with
          </h2>
          <ul className="mt-5 flex flex-wrap gap-3">
            {others.map((s) => (
              <li key={s.slug}>
                <Link
                  to={`/services/${s.slug}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[#3b1f2e]/15 bg-white px-4 py-2.5 text-[.95rem] transition-colors hover:border-[#c9677e] hover:text-[#c9677e]"
                >
                  <span aria-hidden="true">{s.icon}</span>
                  {s.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}

export default ServicePage;