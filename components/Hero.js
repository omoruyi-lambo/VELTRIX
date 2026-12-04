'use client';

import Link from 'next/link';

const features = [
  { text: 'Multiple Accounts (USD, EUR, GBP)' },
  { text: 'Buy & Sell Shares' },
  { text: 'Real-Time Transfers' },
  { text: '24/7 Support' },
];

export default function Hero() {
  return (
    <section className="relative w-full min-h-[88vh] flex items-center overflow-hidden bg-[#071D36]" style={{ paddingTop: '64px' }}>

      {/* Background photo — financial district + professional woman */}
      {/* Using Unsplash for a realistic city-financial scene */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1800&q=80')`,
        }}
        aria-hidden="true"
      />

      {/* Dark navy overlay — denser on the left for text contrast */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(to right, rgba(7,29,54,0.97) 0%, rgba(7,29,54,0.90) 42%, rgba(7,29,54,0.45) 70%, rgba(7,29,54,0.15) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Professional woman — rendered as a positioned figure */}
      <div
        className="absolute right-0 bottom-0 w-[52%] h-full hidden md:block"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 bg-cover bg-top bg-no-repeat"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=900&q=80')`,
            maskImage: 'linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%)',
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-16 md:py-24">

          {/* Left — Text block */}
          <div className="lg:col-span-6 xl:col-span-5">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2687B4]" />
              <span className="text-white/80 text-xs font-medium tracking-widest uppercase">Trusted • Secure • Global</span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight mb-5">
              Banking, made<br />
              <span className="text-white">more intelligent.</span>
            </h1>

            {/* Description */}
            <p className="text-white/70 text-base sm:text-lg leading-relaxed mb-8 max-w-md">
              Manage your money, grow your wealth and invest with confidence — all in one powerful platform.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 bg-[#2687B4] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#1f6fa0] transition-colors text-sm sm:text-base"
              >
                Open an Account
                <i className="fa-solid fa-arrow-right text-sm" />
              </Link>

              <button className="inline-flex items-center gap-3 text-white/80 hover:text-white transition-colors text-sm sm:text-base font-medium">
                <span className="w-10 h-10 rounded-full border-2 border-white/40 flex items-center justify-center hover:border-white transition-colors">
                  <i className="fa-solid fa-play text-xs translate-x-px" />
                </span>
                Watch Video
              </button>
            </div>
          </div>

          {/* Right — Feature panel */}
          <div className="lg:col-span-4 xl:col-span-3 lg:col-start-9 xl:col-start-10">
            <div className="bg-white rounded-2xl shadow-2xl p-5 max-w-xs mx-auto lg:mx-0">
              <p className="text-xs font-semibold text-[#52657A] uppercase tracking-widest mb-4">
                Everything you need
              </p>
              <ul className="space-y-3">
                {features.map((feature) => (
                  <li key={feature.text} className="flex items-center gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#2687B4] flex items-center justify-center">
                      <i className="fa-solid fa-check text-white text-[10px]" />
                    </span>
                    <span className="text-[#10233D] text-sm font-medium leading-tight">{feature.text}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 pt-4 border-t border-[#F0F3F8]">
                <Link
                  href="/register"
                  className="block w-full text-center bg-[#071D36] text-white text-sm font-semibold py-2.5 rounded-full hover:bg-[#102B48] transition-colors"
                >
                  Get Started Free
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom fade into next section */}
      <div
        className="absolute bottom-0 left-0 right-0 h-20"
        style={{ background: 'linear-gradient(to bottom, transparent, #F0F3F8)' }}
        aria-hidden="true"
      />
    </section>
  );
}
