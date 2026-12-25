import MoreSections from "./moreSections";

/*
  pages/More.jsx
  The page behind the /more menu. Navbar links point here:
    /more  /more/#reviews  /more/#gift-cards  /more/#memberships  /more/#faq  /more/#contact

  The id="main" lets the navbar's "Skip to content" link land here.
*/
export default function More() {
  return (
    <main id="main">
      <MoreSections />
    </main>
  );
}