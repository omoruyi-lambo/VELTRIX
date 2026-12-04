import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Savings Accounts — VELTRIX',
  description: 'Open a VELTRIX savings account. Flexible and fixed-term options to help you grow your money.',
};

const ACCOUNT_TYPES = [
  {
    icon: 'fa-solid fa-rotate',
    title: 'Flexible Savings',
    desc: 'Save at your own pace with no fixed term. Withdraw whenever you need to.',
    badge: 'Most Flexible',
    badgeColor: 'bg-green-50 text-green-700 border-green-200',
    features: [
      'No minimum deposit required',
      'Withdraw funds at any time',
      'Earn interest on your balance',
      'Available in multiple currencies',
    ],
  },
  {
    icon: 'fa-solid fa-calendar-check',
    title: 'Fixed-Term Deposit',
    desc: 'Lock in your savings for a fixed period and earn a higher interest rate.',
    badge: 'Best Rate',
    badgeColor: 'bg-[#DCECF7] text-[#2687B4] border-[#b8d8ef]',
    features: [
      'Terms from 3 to 24 months',
      'Competitive fixed interest rate',
      'Available in USD, GBP, EUR',
      'Capital protected for the term',
    ],
  },
  {
    icon: 'fa-solid fa-bullseye',
    title: 'Goal-Based Savings',
    desc: 'Set a savings goal and track your progress automatically.',
    badge: 'Smart Saving',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    features: [
      'Set a custom savings target',
      'Track progress on your dashboard',
      'Automated contribution rules',
      'Multi-currency goal support',
    ],
  },
];

const FEATURES = [
  { icon: 'fa-solid fa-shield-halved',  title: 'Protected Savings',      desc: 'Your savings are held securely with our authorised banking partners.' },
  { icon: 'fa-solid fa-globe',          title: 'Multi-Currency',          desc: 'Save in USD, GBP, EUR, CAD and other supported currencies.' },
  { icon: 'fa-solid fa-mobile-screen',  title: 'Manage on the App',       desc: 'View balances, track goals and make contributions from your phone.' },
  { icon: 'fa-solid fa-chart-line',     title: 'Watch Your Money Grow',   desc: 'Real-time interest tracking and balance updates.' },
];

export default function SavingsPage() {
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
                <i className="fa-solid fa-piggy-bank text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Savings Accounts</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Grow your savings with VELTRIX
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-6">
                Flexible, fixed-term and goal-based savings accounts designed to help you build wealth at your own pace.
              </p>
              <div className="inline-flex items-center gap-3 bg-amber-500/15 border border-amber-500/30 rounded-xl px-4 py-3 mb-8">
                <i className="fa-solid fa-wrench text-amber-400 text-sm flex-shrink-0" />
                <p className="text-amber-200 text-sm">Savings accounts are coming soon. Register now to be first in line.</p>
              </div>
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  Open an Account <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors"
                >
                  View Pricing
                </Link>
              </div>
            </div>

            {/* Stats panel */}
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: 'fa-solid fa-piggy-bank',     label: 'Multiple account types',  sub: 'Flexible, fixed & goal-based' },
                { icon: 'fa-solid fa-globe',           label: 'Multi-currency',          sub: 'USD, GBP, EUR, CAD & more' },
                { icon: 'fa-solid fa-mobile-screen',   label: 'Mobile management',       sub: 'Full dashboard access' },
                { icon: 'fa-solid fa-shield-halved',   label: 'Secure & protected',      sub: 'Bank-grade security' },
              ].map((item) => (
                <div key={item.label} className="bg-white/8 border border-white/10 rounded-2xl p-5">
                  <div className="w-9 h-9 rounded-xl bg-[#2687B4]/20 flex items-center justify-center mb-3">
                    <i className={`${item.icon} text-[#2687B4] text-sm`} />
                  </div>
                  <p className="text-white text-sm font-semibold leading-tight">{item.label}</p>
                  <p className="text-white/40 text-xs mt-0.5">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Account types */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Account Options</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Choose how you want to save</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">
              Whether you prefer flexibility or want to maximise returns with a fixed term, VELTRIX has a savings option for you.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ACCOUNT_TYPES.map((acct) => (
              <div key={acct.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-7 flex flex-col gap-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
                    <i className={`${acct.icon} text-[#2687B4] text-xl`} />
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${acct.badgeColor}`}>
                    {acct.badge}
                  </span>
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-[#071D36] mb-2">{acct.title}</h3>
                  <p className="text-[#52657A] text-sm leading-relaxed mb-4">{acct.desc}</p>
                  <ul className="space-y-2">
                    {acct.features.map((f) => (
                      <li key={f} className="flex items-center gap-2.5 text-sm text-[#52657A]">
                        <i className="fa-solid fa-check text-[#2687B4] text-[9px] flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/register"
                  className="flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3 rounded-xl text-sm transition-colors"
                >
                  Get Started <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform features */}
      <section className="py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Why VELTRIX Savings</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Everything you need to save smarter</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-[#F0F3F8] rounded-2xl p-6 hover:shadow-sm transition-shadow">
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
          <h2 className="text-3xl font-bold text-white mb-4">Start saving with VELTRIX</h2>
          <p className="text-white/60 mb-8">
            Open your account today and be ready to start saving as soon as our savings products launch.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors"
            >
              Open an Account <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-7 py-3.5 rounded-full transition-colors"
            >
              Learn More
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
