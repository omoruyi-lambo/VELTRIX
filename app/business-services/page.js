import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Business Services — VELTRIX',
  description: 'Discover VELTRIX business banking services — accounts, international payments, merchant tools, API access and cash flow management.',
};

const SERVICES = [
  {
    icon: 'fa-solid fa-building',
    title: 'Business Current Accounts',
    desc: 'Dedicated business accounts in multiple currencies. Manage income, expenses and payroll from one place.',
    status: 'coming-soon',
    features: ['Multi-currency support', 'Dedicated IBAN per account', 'Real-time transaction history', 'Team access controls'],
  },
  {
    icon: 'fa-solid fa-globe',
    title: 'International Payments',
    desc: 'Send and receive payments internationally with competitive exchange rates and full fee transparency.',
    status: 'coming-soon',
    features: ['100+ countries supported', 'Competitive FX rates', 'SWIFT and local transfers', 'Bulk payment processing'],
  },
  {
    icon: 'fa-solid fa-store',
    title: 'Merchant Services',
    desc: 'Accept payments from customers worldwide through online and in-person payment solutions.',
    status: 'coming-soon',
    features: ['Online payment gateway', 'Multi-currency acceptance', 'Instant settlement options', 'Fraud prevention tools'],
  },
  {
    icon: 'fa-solid fa-users',
    title: 'Team & Permission Management',
    desc: 'Assign roles and permissions to your team members so everyone has the right level of access.',
    status: 'coming-soon',
    features: ['Role-based access control', 'Transaction approval workflows', 'Audit logs', 'Admin dashboard'],
  },
  {
    icon: 'fa-solid fa-code',
    title: 'API Integration',
    desc: 'Connect VELTRIX directly to your existing business systems and automate your financial workflows.',
    status: 'coming-soon',
    features: ['RESTful API', 'Webhook notifications', 'Developer documentation', 'Sandbox environment'],
  },
  {
    icon: 'fa-solid fa-chart-pie',
    title: 'Cash Flow Management',
    desc: 'Monitor your business finances in real time with reporting, forecasting and budgeting tools.',
    status: 'coming-soon',
    features: ['Real-time dashboards', 'Cash flow forecasting', 'Expense categorisation', 'Custom reports'],
  },
];

export default function BusinessServicesPage() {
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
            <i className="fa-solid fa-briefcase text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Business Services</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">
            Business banking built for growth
          </h1>
          <p className="text-white/60 text-lg max-w-2xl mx-auto leading-relaxed mb-8">
            A complete suite of business banking tools designed for companies operating across borders — from accounts and payments to API integrations.
          </p>
          <div className="inline-flex items-center gap-3 bg-amber-500/15 border border-amber-500/30 rounded-xl px-5 py-3 mx-auto">
            <i className="fa-solid fa-wrench text-amber-400 text-sm flex-shrink-0" />
            <p className="text-amber-200 text-sm">Business services are in preparation. Register your interest to be notified at launch.</p>
          </div>
        </div>
      </section>

      {/* Services grid */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">What We Offer</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Everything your business needs</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">
              VELTRIX business banking is being built to give companies of all sizes a modern, international financial platform.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map((svc) => (
              <div key={svc.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-7 flex flex-col gap-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
                    <i className={`${svc.icon} text-[#2687B4] text-xl`} />
                  </div>
                  <span className="text-xs font-semibold bg-[#DCECF7] text-[#2687B4] border border-[#b8d8ef] px-2.5 py-1 rounded-full whitespace-nowrap flex-shrink-0">
                    Coming Soon
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[#071D36] mb-2">{svc.title}</h3>
                  <p className="text-[#52657A] text-sm leading-relaxed mb-4">{svc.desc}</p>
                  <ul className="space-y-1.5">
                    {svc.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm text-[#52657A]">
                        <i className="fa-solid fa-check text-[#2687B4] text-[9px] flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to transform your business banking?</h2>
          <p className="text-white/60 mb-8">Register your interest and our team will reach out when business services launch.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/register-interest" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors">
              Register Interest <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link href="/contact-sales" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-7 py-3.5 rounded-full transition-colors">
              Talk to Sales
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
