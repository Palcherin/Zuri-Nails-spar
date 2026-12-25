import { useEffect } from "react";
import { Link } from "react-router-dom";
import { fromPrice, kes } from "../Components/data/Services";
import { useServiceMenu } from "../Components/services/useServices.jsx";

export default function ServicesIndex() {
  const { pages, loading } = useServiceMenu();

  useEffect(() => {
    document.title = "Services | Lumière Nail Spa";
    window.scrollTo(0, 0);
  }, []);

  return (
    <main id="main" className="bg-white font-['Jost',sans-serif] text-[#3b1f2e]">
      <section className="bg-[#fbeff0]">
        <div className="mx-auto w-[min(1240px,100%-40px)] py-14 sm:py-20">
          <h1 className="max-w-2xl font-['Cormorant_Garamond',serif] text-[2.6rem] font-bold leading-[1.05] sm:text-[3.6rem]">
            Pick a service to see what’s included and what it costs
          </h1>
          <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-[#5a3a4b]">
            Every treatment starts with a short consultation. Prices are in Kenyan shillings and start from the amounts shown.
          </p>
        </div>
      </section>

      <section className="mx-auto w-[min(1240px,100%-40px)] py-12 sm:py-16">
        {loading && pages.length === 0 ? (
          <p className="text-[#5a3a4b]">Loading the menu…</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((s) => (
              <li key={s.slug}>
                <Link
                  to={`/services/${s.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-[#3b1f2e]/10 p-6 transition-colors hover:border-[#c9677e]/50 hover:bg-[#fbeff0]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9677e]"
                >
                  <span
                    aria-hidden="true"
                    className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-[#fde3e8] to-[#f7cdd6] text-2xl"
                  >
                    {s.icon}
                  </span>
                  <h2 className="mt-5 font-['Cormorant_Garamond',serif] text-[1.7rem] font-bold leading-tight">
                    {s.title}
                  </h2>
                  <p className="mt-2 flex-1 leading-relaxed text-[#5a3a4b]">{s.tagline}</p>
                  <div className="mt-6 flex items-center justify-between border-t border-[#3b1f2e]/10 pt-4 text-[.92rem]">
                    <span className="text-[#5a3a4b]">From {kes(fromPrice(s))}</span>
                    <span className="font-semibold text-[#c9677e] group-hover:underline">View details</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
