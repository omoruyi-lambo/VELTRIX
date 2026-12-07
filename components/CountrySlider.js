'use client';

/**
 * CountrySlider — auto-scrolling infinite marquee.
 * Duplicates the flag list so the loop is seamless.
 * Pauses on hover. Respects prefers-reduced-motion.
 * No horizontal page overflow (parent clips).
 */

const countries = [
  { name: 'United States',  currency: 'USD', code: 'us' },
  { name: 'United Kingdom', currency: 'GBP', code: 'gb' },
  { name: 'Italy',          currency: 'EUR', code: 'it' },
  { name: 'Germany',        currency: 'EUR', code: 'de' },
  { name: 'France',         currency: 'EUR', code: 'fr' },
  { name: 'Netherlands',    currency: 'EUR', code: 'nl' },
  { name: 'Bulgaria',       currency: 'EUR', code: 'bg' },
  { name: 'Canada',         currency: 'CAD', code: 'ca' },
  { name: 'Switzerland',    currency: 'CHF', code: 'ch' },
  { name: 'Australia',      currency: 'AUD', code: 'au' },
  { name: 'Singapore',      currency: 'SGD', code: 'sg' },
  { name: 'Nigeria',        currency: 'NGN', code: 'ng' },
];

function FlagCard({ country }) {
  return (
    <div className="flex-shrink-0 w-36 bg-white rounded-2xl border border-[#e8edf4] shadow-sm p-4 flex flex-col items-center gap-3 mx-2">
      <img
        src={`https://flagcdn.com/w80/${country.code}.png`}
        srcSet={`https://flagcdn.com/w160/${country.code}.png 2x`}
        width={64}
        height={44}
        alt={`${country.name} flag`}
        className="rounded-md object-cover border border-[#e8edf4] shadow-sm"
        style={{ width: 64, height: 44 }}
        loading="lazy"
      />
      <div className="text-center">
        <p className="text-[#10233D] font-semibold text-sm leading-tight">{country.name}</p>
        <span className="inline-block mt-1.5 bg-[#DCECF7] text-[#2687B4] text-xs font-bold px-2 py-0.5 rounded-full tracking-wide">
          {country.currency}
        </span>
      </div>
    </div>
  );
}

export default function CountrySlider() {
  // Duplicate list 3× for a seamless infinite loop
  const items = [...countries, ...countries, ...countries];

  return (
    <section className="bg-[#F0F3F8] py-10 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <p className="text-xs font-semibold text-[#2687B4] uppercase tracking-widest mb-1">
          Supported Markets
        </p>
        <h2 className="text-xl sm:text-2xl font-bold text-[#10233D]">
          International Currency Markets
        </h2>
      </div>

      {/* Fade edges */}
      <div className="relative">
        <div
          className="pointer-events-none absolute left-0 top-0 bottom-0 w-16 z-10"
          style={{ background: 'linear-gradient(to right, #F0F3F8 0%, transparent 100%)' }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-16 z-10"
          style={{ background: 'linear-gradient(to left, #F0F3F8 0%, transparent 100%)' }}
          aria-hidden="true"
        />

        {/* Marquee track */}
        <div
          className="flex marquee-track"
          aria-label="Supported currency markets"
          style={{
            /* Each card is ~160px wide; 12 cards × 160 = 1920px per set */
            animation: 'marqueeScroll 30s linear infinite',
          }}
        >
          {items.map((country, i) => (
            <FlagCard key={`${country.code}-${i}`} country={country} />
          ))}
        </div>
      </div>

      {/* Keyframes + pause-on-hover injected as a style tag */}
      <style>{`
        @keyframes marqueeScroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(calc(-160px * ${countries.length})); }
        }
        .marquee-track:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .marquee-track {
            animation: none !important;
            overflow-x: auto;
          }
        }
      `}</style>
    </section>
  );
}
