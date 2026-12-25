import { useParams, useLocation, Link } from "react-router-dom";
import { Panel } from "../Components/ui/ui.jsx";

/** Stand-in for every module until you build the real page. */
export default function PlaceholderPage({ title }) {
  const params = useParams();      // e.g. { id: "42" } on /bookings/42
  const { pathname } = useLocation();
  const hasParams = Object.keys(params).length > 0;

  return (
    <>
      <h1 className="font-serif text-3xl font-semibold">{title}</h1>
      <Panel>
        <p className="text-sm text-ink-muted">
          This page is a placeholder for <code className="rounded bg-blush px-1.5 py-0.5">{pathname}</code>.
        </p>
        {hasParams && (
          <pre className="mt-3 rounded-lg bg-blush p-3 text-xs text-ink">{JSON.stringify(params, null, 2)}</pre>
        )}
      </Panel>
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <h1 className="font-serif text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">That page doesn’t exist or has moved.</p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-plum px-5 py-2 text-sm font-medium text-white hover:bg-plum-dark">
        Back to dashboard
      </Link>
    </div>
  );
}