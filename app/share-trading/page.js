import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Share Trading — VELTRIX',
  description: 'Buy and sell shares on global stock markets through VELTRIX. Access equities, track your portfolio and manage investments in one platform.',
};

const FEATURES = [
  {
    icon: 'fa-solid fa-earth-europe',
    title: 'Global Markets',
    desc: 'Access shares listed on major exchanges including NYSE, NASDAQ, LSE and more from a single account.',
  },
  {
    icon: 'fa-solid fa-chart-line',
    title: 'Real-Time Prices',
    desc: 'View live market data, price movements and trading volumes for the shares you follow.',
  },
  {
    icon: 'fa-solid fa-briefcase',
    title: 'Portfolio Tracking',
    desc: 'Monitor all your holdings in one place. Track performance, gains and losses in real time.',
  },
  {
    icon: 'fa-solid fa-clock-rotate-left',
    title: 'Trading History',
    desc: 'Full history of every buy and sell order with timestamps, prices and transaction details.',
  },
  {
    icon: 'fa-solid fa-bell',
    title: 'Price Alerts',
    desc: 'Set custom alerts for price movements on shares you are watching.',
  },
  {
    icon: 'fa-solid fa-shield-halved',
    title: 'Secure Execution',
    desc: 'All trades executed through regulated, authorised investment infrastructure.',
  },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Open your account',    desc: 'Register with VELTRIX and complete identity verification.' },
  { step: '02', title: 'Fund your account',    desc: 'Deposit funds into your VELTRIX account to use for investments.' },
  { step: '03', title: 'Browse the market',    desc: 'Explore available shares across global exchanges.' },
  { step: '04', title: 'Place your order',     desc: 'Buy shares at market price or set a limit order.' },
  { step: '05', title: 'Track performance',    desc: 'Monitor your portfolio and manage positions from your dashboard.' },
];

export default function ShareTradingPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
                <i className="fa-solid fa-chart-candlestick text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Share Trading</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Trade shares on global markets
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-5">
                Buy and sell equities across global stock exchanges directly through your VELTRIX account — with real-time prices and a full portfolio view.
              </p>

              {/* Risk notice */}
              <div className="bg-amber-500/15 border border-amber-500/30 rounded-xl px-4 py-3 mb-8">
                <p className="text-amber-200 text-xs leading-relaxed">
                  <strong>Investment Risk:</strong> Share values can go down as well as up. You may get back less than you invest. VELTRIX does not provide financial advice. Seek independent advice before investing.
                </p>
              </div>

              {/* Coming soon notice */}
              <div className="inline-flex items-center gap-3 bg-white/8 border border-white/15 rounded-xl px-4 py-3 mb-8">
                <i className="fa-solid fa-wrench text-[#2687B4] text-sm flex-shrink-0" />
                <p className="text-white/70 text-sm">Share trading is coming soon. Register now to be notified at launch.</p>
              </div>

              <div className="flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  Open an Account <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link
                  href="/investments"
                  className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors"
                >
                  Investment Overview
                </Link>
              </div>
            </div>

            {/* Chart illustration */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-7">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-white/40 text-xs uppercase tracking-widest">Illustrative only</p>
                  <p className="text-white font-bold text-lg">Portfolio Value</p>
                </div>
                <span className="text-xs font-semibold bg-green-500/20 text-green-400 border border-green-500/30 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <i className="fa-solid fa-arrow-trend-up text-[9px]" /> Trending up
                </span>
              </div>
              <svg viewBox="0 0 320 160" className="w-full" aria-label="Illustrative share price chart" role="img">
                {[0.25, 0.5, 0.75, 1].map((f, i) => (
                  <line key={i} x1="0" y1={155 - 140 * f} x2="320" y2={155 - 140 * f} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                ))}
                <path
                  d="M0 130 L40 115 L80 120 L120 95 L160 85 L200 60 L240 45 L280 30 L320 15"
                  fill="none" stroke="#2687B4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                />
                <path
                  d="M0 130 L40 115 L80 120 L120 95 L160 85 L200 60 L240 45 L280 30 L320 15 L320 155 L0 155 Z"
                  fill="url(#grad)" opacity="0.15"
                />
                <defs>
                  <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2687B4" />
                    <stop offset="100%" stopColor="transparent" />
                  </linearGradient>
                </defs>
                {[{ cx: 320, cy: 15 }].map((p, i) => (
                  <circle key={i} cx={p.cx} cy={p.cy} r="5" fill="#2687B4" stroke="#071D36" strokeWidth="2" />
                ))}
              </svg>
              <div className="grid grid-cols-3 gap-3 mt-4">
                {[
                  { label: 'Markets', value: 'Global' },
                  { label: 'Trading', value: 'Real-time' },
                  { label: 'Access', value: '24/5' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white/5 rounded-xl p-3 text-center">
                    <p className="text-white font-bold text-sm">{stat.value}</p>
                    <p className="text-white/40 text-xs mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Platform Features</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Everything you need to trade</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">
              VELTRIX share trading gives you the tools to invest in global markets with confidence.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#071D36] flex items-center justify-center mb-4">
                  <i className={`${f.icon} text-[#2687B4] text-lg`} />
                </div>
                <h3 className="font-bold text-[#071D36] mb-2">{f.title}</h3>
                <p className="text-[#52657A] text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Getting Started</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">How share trading works on VELTRIX</h2>
          </div>
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-px bg-[#e4e9f0] hidden sm:block" aria-hidden="true" />
            <div className="space-y-6">
              {HOW_IT_WORKS.map((step, i) => (
                <div key={i} className="flex items-start gap-6">
                  <div className="flex-shrink-0 w-12 h-12 rounded-full bg-[#071D36] border-4 border-white flex items-center justify-center shadow-sm z-10">
                    <span className="text-[#2687B4] text-xs font-bold">{step.step}</span>
                  </div>
                  <div className="bg-[#F0F3F8] rounded-xl p-4 flex-1">
                    <p className="font-bold text-[#071D36] text-sm mb-1">{step.title}</p>
                    <p className="text-[#52657A] text-sm leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Legal disclaimer */}
      <section className="py-10 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-[#e4e9f0] rounded-2xl p-6 text-xs text-[#52657A] leading-relaxed space-y-2">
            <p className="font-semibold text-[#071D36]">Important Legal Information</p>
            <p>Share trading involves risk. The value of shares can go down as well as up, and you may lose all or part of your invested capital. Past performance is not indicative of future results.</p>
            <p>VELTRIX does not provide investment advice. All investment decisions are made solely by the customer. We recommend seeking independent, authorised financial advice before making any investment.</p>
            <p>Share trading services will only be available once VELTRIX has integrated with regulated, authorised investment infrastructure. Services are not currently operational.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Be ready when trading launches</h2>
          <p className="text-white/60 mb-8">Open your VELTRIX account now so you are set up and verified when share trading goes live.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors">
              Open an Account <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link href="/contact" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-7 py-3.5 rounded-full transition-colors">
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
