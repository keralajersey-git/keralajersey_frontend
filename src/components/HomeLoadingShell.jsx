export default function HomeLoadingShell() {
  return (
    <main className="initial-home-shell">
      <p className="initial-home-brand">KERALA JERSEY</p>
      <picture className="initial-home-hero">
        <source media="(min-width: 1024px)" srcSet="/hero-customs.webp" />
        <img
          src="/kerala-hero-mobile-square.webp"
          width="736"
          height="736"
          fetchPriority="high"
          decoding="async"
          alt="Kerala football jersey collection"
        />
      </picture>
      <section className="initial-home-intro" aria-labelledby="initial-home-heading">
        <p className="initial-home-kicker">PREMIUM FOOTBALL JERSEYS &amp; JACKETS</p>
        <h1 id="initial-home-heading">
          <span>WEAR THE JERSEY.</span>
          <span>TREND THE CULTURE.</span>
        </h1>
        <p>
          This isn&apos;t just fabric, it&apos;s the identity of an entire generation legacy. From the stands to the streets, our jerseys turn fans into legends.
        </p>
      </section>
      <nav className="initial-home-links" aria-label="Shop collections">
        <a href="/collections/top-quality">Top Quality Jerseys</a>
        <a href="/collections/standard-quality">Standard Quality Jerseys</a>
        <a href="/collections/jackets">Jackets &amp; Windbreakers</a>
        <a href="/collections/retro-vintage-football-jerseys">Retro &amp; Vintage Jerseys</a>
      </nav>
    </main>
  );
}
