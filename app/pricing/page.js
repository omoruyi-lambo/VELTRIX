import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Pricing — VELTRIX',
  description: 'Explore VELTRIX account tiers. Transparent pricing with no hidden fees.',
};

const PLANS = [
  {
    name: 'Essential',
    desc: 'Perfect for individuals who need a reliable international account.',
    price: 'Free',
    priceSub: 'No monthly fee',
    highlight: false,
    features: [
      'Single currency account',
      'VELTRIX debit card',
      'Up to 5 transfers per month',
      'Email support',
      'Mobile app access',
      'Basic transaction history',
    ],
    cta: 'Open Free Account',
    href: '/register',
  },
  {
    name: 'Premium',
    desc: 'For customers who manage money across multiple currencies and borders.',
    price: 'Coming Soon',
    priceSub: 'Pricing to be confirmed',
    highlight: true,
    features: [
      'Multi-currency accounts (USD, GBP, EUR, CAD)',
      'Unlimited international transfers',
      'Priority customer support',
      'Investment marketplace access',
      'Advanced spending analytics',
      'Dedicated account manager',
      'No foreign exchange markup',
    ],
    cta: 'Join Waitlist',
    href: '/contact',
  },
  {
    name: 'Business',
    desc: 'Designed for businesses operating internationally.',
    price: 'Coming Soon',
    priceSub: 'Tailored to your business needs',
    highlight: false,
    features: [
      'Multiple business accounts',
      'Team access and permissions',
      'Bulk payments and payroll',
      'API access',
      'Dedicated business support',
      'Cash flow management tools',
      'Merchant services integration',
    ],
    cta: 'Contact Sales',
    href: '/contact',
  },
];

const FEES_NOTE = [
  'All prices are indicative and subject to change.',
  'Full fee schedules will be presented before any chargeable action.',
  'Exchange rates applied to transfers are displayed clearly before confirmation.',
  'VELTRIX does not charge hidden fees.',
  'Specific pricing may vary by country of residence.',
];

export default function PricingPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-tag text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Transparent Pricing</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">Simple, honest pricing</h1>
          <p className="text-white/60 text-lg max-w-xl mx-auto">No hidden fees. No surprises. Full pricing details shown before any action.</p>
        </div>
      </section>

      {/* Plans */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
            {PLANS.map((plan) => (
              <div key={plan.name} className={`rounded-2xl border p-7 flex flex-col gap-5 ${
                plan.highlight
                  ? 'bg-[#071D36] border-[#2687B4] shadow-xl'
                  : 'bg-white border-[#e4e9f0] shadow-sm hover:shadow-md transition-shadow'
              }`}>
                {plan.highlight && (
                  <div className="inline-flex items-center gap-1.5 bg-[#2687B4] text-white text-xs font-semibold px-3 py-1 rounded-full self-start">
                    <i className="fa-solid fa-star text-[9px]" /> Most Popular
                  </div>
                )}
                <div>
                  <h2 className={`text-xl font-bold mb-1 ${plan.highlight ? 'text-white' : 'text-[#071D36]'}`}>{plan.name}</h2>
                  <p className={`text-sm leading-relaxed ${plan.highlight ? 'text-white/60' : 'text-[#52657A]'}`}>{plan.desc}</p>
                </div>
                <div>
                  <p className={`text-3xl font-bold ${plan.highlight ? 'text-white' : 'text-[#071D36]'}`}>{plan.price}</p>
                  <p className={`text-xs mt-0.5 ${plan.highlight ? 'text-white/50' : 'text-[#52657A]'}`}>{plan.priceSub}</p>
                </div>
                <ul className="space-y-2.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className={`flex items-start gap-2.5 text-sm ${plan.highlight ? 'text-white/80' : 'text-[#52657A]'}`}>
                      <i className={`fa-solid fa-circle-check text-xs mt-0.5 flex-shrink-0 ${plan.highlight ? 'text-[#2687B4]' : 'text-green-500'}`} />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href={plan.href} className={`flex items-center justify-center gap-2 font-semibold py-3.5 rounded-xl text-sm transition-colors ${
                  plan.highlight
                    ? 'bg-[#2687B4] hover:bg-[#1f6fa0] text-white'
                    : 'bg-[#071D36] hover:bg-[#102B48] text-white'
                }`}>
                  {plan.cta} <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            ))}
          </div>

          {/* Fees note */}
          <div className="mt-12 bg-white rounded-2xl border border-[#e4e9f0] p-6">
            <div className="flex items-start gap-3 mb-4">
              <i className="fa-solid fa-circle-info text-[#2687B4] mt-0.5" />
              <h3 className="font-semibold text-[#071D36]">Pricing Notes</h3>
            </div>
            <ul className="space-y-2">
              {FEES_NOTE.map((note, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-[#52657A]">
                  <i className="fa-solid fa-check text-[#2687B4] text-[9px] mt-1.5 flex-shrink-0" />
                  {note}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 text-center">
            <p className="text-[#52657A] text-sm mb-4">Have questions about pricing?</p>
            <Link href="/contact" className="inline-flex items-center gap-2 text-[#2687B4] font-semibold hover:text-[#1a6a9a] transition-colors">
              Contact our team <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
