import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Services — VELTRIX',
  description: 'Discover all VELTRIX banking services — personal accounts, business banking, investments, transfers and more.',
};

const SERVICES = [
  {
    icon: 'fa-solid fa-user',
    title: 'Personal Banking',
    desc: 'Multi-currency current accounts, debit cards and everyday banking for individuals.',
    href: '/personal-banking',
    status: 'active',
    features: ['Multi-currency accounts', 'VELTRIX debit card', 'Mobile banking app', 'Real-time notifications'],
  },
  {
    icon: 'fa-solid fa-briefcase',
    title: 'Business Banking',
    desc: 'Business accounts, payments and financial tools for companies of all sizes.',
    href: '/business-banking',
    status: 'coming-soon',
    features: ['Business current accounts', 'Team access controls', 'Bulk payments', 'Merchant services'],
  },
  {
    icon: 'fa-solid fa-piggy-bank',
    title: 'Savings Accounts',
    desc: 'Flexible and fixed-term savings accounts to help you reach your financial goals.',
    href: '/savings',
    status: 'coming-soon',
    features: ['Flexible savings', 'Fixed-term deposits', 'Goal-based saving', 'Competitive rates'],
  },
  {
    icon: 'fa-solid fa-chart-line',
    title: 'Share Trading',
    desc: 'Access global stock markets and build your investment portfolio through VELTRIX.',
    href: '/investments',
    status: 'coming-soon',
    features: ['Global stock markets', 'Real-time trading', 'Portfolio analytics', 'Investment history'],
  },
  {
    icon: 'fa-solid fa-arrow-right-arrow-left',
    title: 'Money Transfers',
    desc: 'Send and receive money internationally with competitive exchange rates.',
    href: '/contact',
    status: 'coming-soon',
    features: ['International transfers', 'Competitive FX rates', 'Scheduled payments', 'Transfer tracking'],
  },
  {
    icon: 'fa-solid fa-clipboard-list',
    title: 'Financial Planning',
    desc: 'Tools and guidance to help you plan, budget and manage your financial future.',
    href: '/investments',
    status: 'coming-soon',
    features: ['Budget tracking', 'Financial goals', 'Spending analytics', 'Expert insights'],
  },
];

export default function ServicesPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-layer-group text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Our Services</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">
            Everything you need in one platform
          </h1>
          <p className="text-white/60 text-lg max-w-2xl mx-auto">
            From everyday banking to global investments — VELTRIX brings all your financial needs together in one intelligent platform.
          </p>
        </div>
      </section>

      {/* Services grid */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map((svc) => (
              <div
                key={svc.title}
                className="bg-white rounded-2xl border border-[#e4e9f0] p-7 flex flex-col gap-5 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
                    <i className={`${svc.icon} text-[#2687B4] text-xl`} />
                  </div>
                  {svc.status === 'coming-soon' && (
                    <span className="text-xs font-semibold bg-[#DCECF7] text-[#2687B4] px-2.5 py-1 rounded-full whitespace-nowrap">
                      Coming Soon
                    </span>
                  )}
                  {svc.status === 'active' && (
                    <span className="text-xs font-semibold bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-full whitespace-nowrap">
                      Available
                    </span>
                  )}
                </div>

                <div className="flex-1">
                  <h2 className="text-lg font-bold text-[#071D36] mb-2">{svc.title}</h2>
                  <p className="text-[#52657A] text-sm leading-relaxed mb-4">{svc.desc}</p>
                  <ul className="space-y-2">
                    {svc.features.map((f) => (
                      <li key={f} className="flex items-center gap-2.5 text-sm text-[#52657A]">
                        <i className="fa-solid fa-check text-[#2687B4] text-[9px] flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={svc.href}
                  className="flex items-center gap-2 text-sm font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors mt-auto"
                >
                  Learn more <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to get started?</h2>
          <p className="text-white/60 mb-8">Open your account and access all VELTRIX services in one place.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors"
            >
              Open an Account <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-7 py-3.5 rounded-full transition-colors"
            >
              View Pricing
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
