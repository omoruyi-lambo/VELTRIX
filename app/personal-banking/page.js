import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Personal Banking — VELTRIX',
  description: 'Open a VELTRIX personal account. Multi-currency banking, debit cards, global transfers and savings — all in one platform.',
};

const FEATURES = [
  { icon: 'fa-solid fa-wallet',                 title: 'Multi-Currency Accounts',    desc: 'Hold USD, GBP, EUR, CAD and more in a single account.' },
  { icon: 'fa-solid fa-credit-card',            title: 'VELTRIX Debit Card',          desc: 'Spend globally in any currency at millions of locations.' },
  { icon: 'fa-solid fa-arrow-right-arrow-left', title: 'International Transfers',     desc: 'Send and receive money worldwide quickly and securely.' },
  { icon: 'fa-solid fa-piggy-bank',             title: 'Savings Accounts',            desc: 'Flexible and fixed-term savings to grow your wealth.' },
  { icon: 'fa-solid fa-mobile-screen',          title: 'Mobile Banking App',          desc: 'Manage everything from your smartphone, any time.' },
  { icon: 'fa-solid fa-bell',                   title: 'Real-Time Notifications',     desc: 'Instant alerts for every transaction and account update.' },
  { icon: 'fa-solid fa-shield-halved',          title: 'Bank-Level Security',         desc: '256-bit encryption and 24/7 fraud monitoring.' },
  { icon: 'fa-solid fa-headset',                title: '24/7 Support',                desc: 'Our team is available around the clock to help you.' },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Create your account',    desc: 'Register online in minutes. No branch visit required.' },
  { step: '02', title: 'Verify your identity',   desc: 'Complete a simple identity verification to activate your account.' },
  { step: '03', title: 'Fund your account',      desc: 'Deposit funds via bank transfer once your account is active.' },
  { step: '04', title: 'Start banking',          desc: 'Use your account, card and app to manage your money globally.' },
];

export default function PersonalBankingPage() {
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
                <i className="fa-solid fa-user text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Personal Banking</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Banking designed around your life
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-8">
                Multi-currency accounts, global transfers and smart savings — all in one intelligent platform built for modern individuals.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors">
                  Open an Account <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link href="/pricing" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors">
                  View Pricing
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: 'fa-solid fa-globe',        label: 'Multi-currency' },
                { icon: 'fa-solid fa-bolt',         label: 'Instant transfers' },
                { icon: 'fa-solid fa-lock',         label: 'Secure & encrypted' },
                { icon: 'fa-solid fa-headset',      label: '24/7 support' },
              ].map((item) => (
                <div key={item.label} className="bg-white/8 border border-white/10 rounded-2xl p-5 flex flex-col gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#2687B4]/20 flex items-center justify-center">
                    <i className={`${item.icon} text-[#2687B4] text-sm`} />
                  </div>
                  <p className="text-white text-sm font-semibold">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">What You Get</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Everything in one account</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">Your VELTRIX personal account comes with a full suite of tools to manage your finances globally.</p>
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

      {/* How it works */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Getting Started</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Open your account in minutes</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((step) => (
              <div key={step.step} className="flex flex-col gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#071D36] flex items-center justify-center">
                  <span className="text-[#2687B4] font-bold text-sm">{step.step}</span>
                </div>
                <div>
                  <h3 className="font-bold text-[#071D36] mb-1.5">{step.title}</h3>
                  <p className="text-[#52657A] text-sm leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Start your VELTRIX journey today</h2>
          <p className="text-white/60 mb-8">Open a personal account in minutes. No paperwork. No branch visit.</p>
          <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-8 py-4 rounded-full transition-colors text-base">
            Open a Free Account <i className="fa-solid fa-arrow-right text-sm" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
