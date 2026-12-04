'use client';

import { useRef, useState } from 'react';

const countries = [
  {
    name: 'United States',
    currency: 'USD',
    flag: '🇺🇸',
    emoji: 'US',
    color: '#B22234',
  },
  {
    name: 'United Kingdom',
    currency: 'GBP',
    flag: '🇬🇧',
    emoji: 'GB',
    color: '#012169',
  },
  {
    name: 'Italy',
    currency: 'EUR',
    flag: '🇮🇹',
    emoji: 'IT',
    color: '#009246',
  },
  {
    name: 'Germany',
    currency: 'EUR',
    flag: '🇩🇪',
    emoji: 'DE',
    color: '#000000',
  },
  {
    name: 'France',
    currency: 'EUR',
    flag: '🇫🇷',
    emoji: 'FR',
    color: '#002395',
  },
  {
    name: 'Netherlands',
    currency: 'EUR',
    flag: '🇳🇱',
    emoji: 'NL',
    color: '#AE1C28',
  },
  {
    name: 'Bulgaria',
    currency: 'EUR',
    flag: '🇧🇬',
    emoji: 'BG',
    color: '#00966E',
  },
  {
    name: 'Canada',
    currency: 'CAD',
    flag: '🇨🇦',
    emoji: 'CA',
    color: '#FF0000',
  },
];

// Flag SVG components using country codes via flagcdn.com
function FlagImage({ code, name }) {
  const lowerCode = code.toLowerCase();
  return (
    <img
      src={`https://flagcdn.com/w80/${lowerCode}.png`}
      srcSet={`https://flagcdn.com/w160/${lowerCode}.png 2x`}
      width={56}
      height={40}
      alt={`${name} flag`}
      className="rounded-md object-cover shadow-sm border border-[#e8edf4]"
      style={{ width: 56, height: 40 }}
      onError={(e) => {
        e.target.style.display = 'none';
        e.target.nextSibling.style.display = 'flex';
      }}
    />
  );
}

// Country code map for flagcdn
const countryCodeMap = {
  'United States': 'us',
  'United Kingdom': 'gb',
  'Italy': 'it',
  'Germany': 'de',
  'France': 'fr',
  'Netherlands': 'nl',
  'Bulgaria': 'bg',
  'Canada': 'ca',
};

export default function CountrySlider() {
  const sliderRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const scroll = (dir) => {
    const el = sliderRef.current;
    if (!el) return;
    const amount = 220;
    el.scrollBy({ left: dir === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setStartX(e.pageX - sliderRef.current.offsetLeft);
    setScrollLeft(sliderRef.current.scrollLeft);
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    e.preventDefault();
    const x = e.pageX - sliderRef.current.offsetLeft;
    const walk = (x - startX) * 1.2;
    sliderRef.current.scrollLeft = scrollLeft - walk;
  };

  const stopDrag = () => setIsDragging(false);

  return (
    <section className="bg-[#F0F3F8] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs font-semibold text-[#2687B4] uppercase tracking-widest mb-1">
              Supported Markets
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#10233D]">
              International Currency Markets
            </h2>
          </div>

          {/* Desktop navigation arrows */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={() => scroll('left')}
              className="w-9 h-9 rounded-full border border-[#d0dae6] bg-white flex items-center justify-center text-[#52657A] hover:border-[#2687B4] hover:text-[#2687B4] transition-colors shadow-sm"
              aria-label="Scroll left"
            >
              <i className="fa-solid fa-chevron-left text-sm" />
            </button>
            <button
              onClick={() => scroll('right')}
              className="w-9 h-9 rounded-full border border-[#d0dae6] bg-white flex items-center justify-center text-[#52657A] hover:border-[#2687B4] hover:text-[#2687B4] transition-colors shadow-sm"
              aria-label="Scroll right"
            >
              <i className="fa-solid fa-chevron-right text-sm" />
            </button>
          </div>
        </div>

        {/* Slider track */}
        <div className="relative">
          {/* Fade edges */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 z-10"
            style={{ background: 'linear-gradient(to right, #F0F3F8, transparent)' }}
            aria-hidden="true"
          />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 z-10"
            style={{ background: 'linear-gradient(to left, #F0F3F8, transparent)' }}
            aria-hidden="true"
          />

          <div
            ref={sliderRef}
            className={`flex gap-4 overflow-x-auto scrollbar-hide pb-2 select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={stopDrag}
            onMouseLeave={stopDrag}
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {countries.map((country) => {
              const code = countryCodeMap[country.name];
              return (
                <div
                  key={country.name}
                  className="flex-shrink-0 bg-white rounded-2xl border border-[#e8edf4] shadow-sm hover:shadow-md hover:border-[#DCECF7] transition-all p-4 flex flex-col items-center gap-3 w-36"
                  style={{ minWidth: 136 }}
                >
                  {/* Flag */}
                  <div className="relative">
                    <img
                      src={`https://flagcdn.com/w80/${code}.png`}
                      srcSet={`https://flagcdn.com/w160/${code}.png 2x`}
                      width={56}
                      height={40}
                      alt={`${country.name} flag`}
                      className="rounded-md object-cover shadow-sm border border-[#e8edf4]"
                      style={{ width: 64, height: 44 }}
                    />
                  </div>

                  {/* Text */}
                  <div className="text-center">
                    <p className="text-[#10233D] font-semibold text-sm leading-tight">{country.name}</p>
                    <span className="inline-block mt-1.5 bg-[#DCECF7] text-[#2687B4] text-xs font-bold px-2 py-0.5 rounded-full tracking-wide">
                      {country.currency}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-[#52657A] mt-4 text-center">

        </p>
      </div>
    </section>
  );
}
