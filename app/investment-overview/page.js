import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Investment Overview — VELTRIX',
  description: 'Discover the full range of investment products available through VELTRIX — share trading, portfolio management and financial planning.',
};

const INVESTMENT_PRODUCTS = [
  {
    icon: 'fa-solid fa-chart-candlestick',
    title: 'Share Trading',
    desc: 'Buy and sell shares on global stock markets including NYSE, NASDAQ and LSE.',
    href: '/share-trading',
    status: 'coming-soon',
    highlights: ['Global equity markets', 'Real-time prices', 'Full trading history'],
  },
  {
    icon: 'fa-solid fa-briefcase',
    title: 'Portfolio Management',
    desc: 'Track all your holdings in one dashboard. Monitor performance, allocations and gains in real time.',
    href: '/investments',
    status: 'coming-soon',
    highlights: ['Consolidated portfolio view', 'Performance analytics', 'Asset allocation breakdown'],
  },
  {
    icon: 'fa-solid fa-clipboard-list',
    title: 'Financial Planning',
    desc: 'Set goals, track your budget and build a clear financial plan with VELTRIX planning tools.',
    href: '/financial-planning',
    status: 'coming-soon',
    highlights: ['Goal-based savings', 'Budget tracker', 'Cash flow forecasting'],
  },
  {
    icon: 'fa-solid fa-chart-pie',
    title: 'Market Insights',
    desc: 'Stay informed with market data, sector analysis and investment commentary.',
    href: '/investments',
    status: 'coming-soon',
    highlights: ['Live market data', 'Sector analysis', 'Investment commentary'],
  },
];

const WHY_VELTRIX = [
  { icon: 'fa-solid fa-globe',           title: 'Global Access',       desc: 'Invest in markets across the US, Europe, Asia and beyond from one account.' },
  { icon: 'fa-solid fa-shield-halved',   title: 'Regulated & Secure',  desc: 'All investment services will be provided through authorised, regulated providers.' },
  { icon: 'fa-solid fa-mobile-screen',   title: 'All in One App',      desc: 'Manage your banking and investments from the same VELTRIX dashboard.' },
  { icon: 'fa-solid fa-tag',             title: 'Transparent Costs',   desc: 'Full fee disclosure before every trade. No hidden charges.' },
];

export default function InvestmentOverviewPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-chart-line text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Investment Overview</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">
            All your investments in one place
          </h1>
          <p className="text-white/60 text-lg max-w-2xl mx-auto leading-relaxed mb-8">
            VELTRIX brings together share trading, portfolio management and financial planning tools in a single intelligent platform.
          </p>
          {/* Risk notice */}
          <div className="inline-flex items-start gap-3 bg-amber-500/15 border border-amber-500/30 rounded-xl px-5 py-3 text-left max-w-2xl mx-auto">
            <i className="fa-solid fa-triangle-exclamation text-amber-400 text-sm flex-shrink-0 mt-0.5" />
            <p className="text-amber-200 text-xs leading-relaxed">
              <strong>Investment Risk Notice:</strong> The value of investments can go down as well as up. Past performance is not a reliable indicator of future results. VELTRIX does not provide financial advice.
            </p>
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
              <p className="font-bold text-[#071D36] mb-1">Investment Platform — Coming Soon</p>
              <p className="text-[#52657A] text-sm leading-relaxed">
                Our investment services are being configured with authorised providers. Register your interest to be notified at launch.
              </p>
            </div>
            <Link
              href="/register-interest"
              className="flex-shrink-0 inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
            >
              Register Interest <i className="fa-solid fa-arrow-right text-xs" />
            </Link>
          </div>
        </div>
      </section>

      {/* Products */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Investment Products</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">What VELTRIX Investments will offer</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {INVESTMENT_PRODUCTS.map((product) => (
              <div key={product.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-7 hover:shadow-md transition-shadow flex flex-col gap-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
                    <i className={`${product.icon} text-[#2687B4] text-xl`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-bold text-[#071D36] text-base">{product.title}</h3>
                      <span className="text-xs font-semibold bg-[#DCECF7] text-[#2687B4] border border-[#b8d8ef] px-2.5 py-0.5 rounded-full whitespace-nowrap flex-shrink-0">Soon</span>
                    </div>
                    <p className="text-[#52657A] text-sm leading-relaxed">{product.desc}</p>
                  </div>
                </div>
                <ul className="space-y-1.5">
                  {product.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2 text-sm text-[#52657A]">
                      <i className="fa-solid fa-check text-[#2687B4] text-[9px] flex-shrink-0" />
                      {h}
                    </li>
                  ))}
                </ul>
                <Link
                  href={product.href}
                  className="flex items-center gap-2 text-sm font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors"
                >
                  Learn more <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why VELTRIX */}
      <section className="py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Why VELTRIX</p>
            <h2 className="text-3xl font-bold text-[#071D36] mb-4">Investments alongside your banking</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WHY_VELTRIX.map((item) => (
              <div key={item.title} className="bg-[#F0F3F8] rounded-2xl p-6">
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
      <section className="py-10 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-[#e4e9f0] rounded-2xl p-6 text-xs text-[#52657A] leading-relaxed space-y-2">
            <p className="font-semibold text-[#071D36]">Important Investment Disclaimer</p>
            <p>All investment products shown on this page are illustrative of planned future services. No investment services are currently operational through VELTRIX.</p>
            <p>When investment services launch, they will be provided through authorised, regulated investment providers. All applicable risks and fees will be clearly disclosed before any investment is made.</p>
            <p>VELTRIX does not guarantee investment returns and does not provide regulated financial advice. Always seek independent advice from an authorised financial advisor before investing.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Get ready to invest with VELTRIX</h2>
          <p className="text-white/60 mb-8">Open your account now and be verified before our investment platform launches.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors">
              Open an Account <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link href="/register-interest" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-7 py-3.5 rounded-full transition-colors">
              Register Interest
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
