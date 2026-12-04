import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Business Banking — VELTRIX',
  description: 'VELTRIX business banking for companies of all sizes. Multi-currency accounts, bulk payments, team access and merchant services.',
};

const FEATURES = [
  { icon: 'fa-solid fa-building',              title: 'Business Accounts',      desc: 'Dedicated business current accounts with multi-currency support.' },
  { icon: 'fa-solid fa-users',                 title: 'Team Access',            desc: 'Set permissions and access levels for your team members.' },
  { icon: 'fa-solid fa-list-check',            title: 'Bulk Payments',          desc: 'Pay suppliers, contractors and employees in bulk.' },
  { icon: 'fa-solid fa-store',                 title: 'Merchant Services',      desc: 'Accept payments from customers worldwide.' },
  { icon: 'fa-solid fa-chart-pie',             title: 'Cash Flow Tools',        desc: 'Monitor income and expenses with built-in reporting.' },
  { icon: 'fa-solid fa-code',                  title: 'API Access',             desc: 'Integrate VELTRIX into your systems with our developer API.' },
  { icon: 'fa-solid fa-globe',                 title: 'International Payments', desc: 'Send and receive payments globally with competitive FX rates.' },
  { icon: 'fa-solid fa-headset',               title: 'Dedicated Support',      desc: 'A dedicated account manager for your business.' },
];

export default function BusinessBankingPage() {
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
                <i className="fa-solid fa-briefcase text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Business Banking</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Banking built for business
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-6">
                Multi-currency accounts, international payments and powerful financial tools designed for businesses that operate without borders.
              </p>
              <div className="inline-flex items-center gap-3 bg-amber-500/15 border border-amber-500/30 rounded-xl px-4 py-3 mb-8">
                <i className="fa-solid fa-wrench text-amber-400 text-sm flex-shrink-0" />
                <p className="text-amber-200 text-sm">Business banking is currently in preparation. Register your interest below.</p>
              </div>
              <div className="flex flex-wrap gap-4">
                <Link href="/contact" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors">
                  Register Interest <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link href="/services" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors">
                  All Services
                </Link>
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-7">
              <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-5">Coming to business accounts</p>
              <ul className="space-y-3">
                {['Multi-currency business accounts', 'Team roles and permissions', 'Bulk payment processing', 'API and system integrations', 'Dedicated business support', 'International merchant services'].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm text-white/70">
                    <div className="w-5 h-5 rounded-full bg-[#2687B4]/20 flex items-center justify-center flex-shrink-0">
                      <i className="fa-solid fa-check text-[#2687B4] text-[9px]" />
                    </div>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">What to Expect</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Business features built for growth</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">Our business banking platform is being built to support companies of all sizes operating internationally.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center mb-4">
                  <i className={`${f.icon} text-[#2687B4] text-lg`} />
                </div>
                <h3 className="font-bold text-[#071D36] text-sm mb-2">{f.title}</h3>
                <p className="text-[#52657A] text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Get notified when we launch</h2>
          <p className="text-white/60 mb-8">Be among the first businesses to access VELTRIX business banking when it goes live.</p>
          <Link href="/contact" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-8 py-4 rounded-full transition-colors text-base">
            Register Your Interest <i className="fa-solid fa-arrow-right text-sm" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
