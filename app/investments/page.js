import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Investments — VELTRIX',
  description: 'Access global investment opportunities through VELTRIX. Share trading, portfolio management and financial planning — coming soon.',
};

const INVESTMENT_TYPES = [
  { icon: 'fa-solid fa-chart-line',    title: 'Share Trading',          desc: 'Buy and sell shares on global stock markets directly through your VELTRIX account.' },
  { icon: 'fa-solid fa-briefcase',     title: 'Portfolio Management',   desc: 'Track your holdings, monitor performance and manage your diversified investment portfolio.' },
  { icon: 'fa-solid fa-clipboard-list',title: 'Financial Planning',     desc: 'Tools and insights to help you plan for long-term financial goals.' },
  { icon: 'fa-solid fa-chart-pie',     title: 'Market Insights',        desc: 'Stay informed with market data, analysis and investment updates.' },
];

export default function InvestmentsPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
                <i className="fa-solid fa-chart-line text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Investments</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Grow your wealth with confidence
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-5">
                Access global investment opportunities, buy and sell shares, and manage your portfolio — all through VELTRIX.
              </p>
              {/* Risk disclaimer */}
              <div className="bg-amber-500/15 border border-amber-500/30 rounded-xl px-4 py-3 mb-8">
                <p className="text-amber-200 text-xs leading-relaxed">
                  <strong>Investment Risk Notice:</strong> The value of investments can go down as well as up.
                  Past performance is not a reliable indicator of future results. VELTRIX does not provide financial advice.
                  Seek independent professional advice before investing.
                </p>
              </div>
              <div className="flex flex-wrap gap-4">
                <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors">
                  Open an Account <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link href="/contact" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors">
                  Learn More
                </Link>
              </div>
            </div>
            {/* SVG chart illustration */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-7 flex items-center justify-center">
              <svg viewBox="0 0 320 200" className="w-full max-w-xs" aria-label="Illustrative investment growth chart" role="img">
                {[0.25, 0.5, 0.75, 1].map((f) => (
                  <line key={f} x1="20" y1={190 - 170 * f} x2="310" y2={190 - 170 * f} stroke="rgba(255,255,255,0.08)" strokeWidth="1" strokeDasharray="4 4" />
                ))}
                {[
                  { x: 30, h: 60 }, { x: 80, h: 90 }, { x: 130, h: 110 },
                  { x: 180, h: 140 }, { x: 230, h: 165 }, { x: 280, h: 190 },
                ].map((bar, i) => (
                  <rect key={i} x={bar.x} y={190 - bar.h} width={34} height={bar.h} rx={5} fill="#2687B4" opacity="0.7" />
                ))}
                <path d="M47 130 L97 100 L147 80 L197 50 L247 25 L297 5" fill="none" stroke="#5BBCE4" strokeWidth="2.5" strokeLinecap="round" />
                {[{ cx: 47, cy: 130 }, { cx: 97, cy: 100 }, { cx: 147, cy: 80 }, { cx: 197, cy: 50 }, { cx: 247, cy: 25 }, { cx: 297, cy: 5 }].map((p, i) => (
                  <circle key={i} cx={p.cx} cy={p.cy} r="4" fill="#5BBCE4" stroke="#071D36" strokeWidth="1.5" />
                ))}
                <g transform="translate(297, -10)">
                  <circle r="12" fill="#2687B4" opacity="0.9" />
                  <path d="M0 5 L0 -4 M-4 0 L0 -5 L4 0" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Coming soon banner */}
      <section className="bg-white py-10 border-b border-[#e4e9f0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center gap-5 bg-[#DCECF7] border border-[#b8d8ef] rounded-2xl p-6">
            <div className="w-12 h-12 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
              <i className="fa-solid fa-wrench text-[#2687B4] text-xl" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <p className="font-bold text-[#071D36] mb-1">Investment Marketplace — Coming Soon</p>
              <p className="text-[#52657A] text-sm leading-relaxed">
                Our investment platform is being configured with authorised providers. Register your VELTRIX account now to be ready when it launches.
              </p>
            </div>
            <Link href="/register" className="flex-shrink-0 inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
              Register Now <i className="fa-solid fa-arrow-right text-xs" />
            </Link>
          </div>
        </div>
      </section>

      {/* Investment types */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">What We&apos;re Building</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Investment tools for everyone</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">From first-time investors to experienced traders, VELTRIX will offer tools suited to your needs.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {INVESTMENT_TYPES.map((item) => (
              <div key={item.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center mb-4">
                  <i className={`${item.icon} text-[#2687B4] text-lg`} />
                </div>
                <h3 className="font-bold text-[#071D36] text-sm mb-2">{item.title}</h3>
                <p className="text-[#52657A] text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Legal disclaimer */}
      <section className="py-10 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#F0F3F8] border border-[#e4e9f0] rounded-2xl p-6 text-xs text-[#52657A] leading-relaxed space-y-2">
            <p className="font-semibold text-[#071D36]">Important Investment Information</p>
            <p>Investments carry risk. The value of your investments can go down as well as up, and you may get back less than you invest.</p>
            <p>Past performance is not a reliable indicator of future performance. VELTRIX does not provide regulated financial advice. Before making any investment decisions, you should consider seeking advice from an independent, authorised financial advisor.</p>
            <p>VELTRIX investment services will only be made available once the platform has been configured with authorised, regulated investment providers. No investment services are currently operational.</p>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
