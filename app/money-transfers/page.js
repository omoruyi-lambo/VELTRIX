import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Money Transfers — VELTRIX',
  description: 'Send and receive money internationally with VELTRIX. Fast, secure global transfers in multiple currencies.',
};

const FEATURES = [
  {
    icon: 'fa-solid fa-earth-europe',
    title: 'Global Reach',
    desc: 'Send money to bank accounts in over 100 countries around the world.',
  },
  {
    icon: 'fa-solid fa-bolt',
    title: 'Fast Processing',
    desc: 'Most international transfers processed within 1 to 3 business days.',
  },
  {
    icon: 'fa-solid fa-tag',
    title: 'Transparent Fees',
    desc: 'Full fee breakdown and exchange rate shown before you confirm any transfer.',
  },
  {
    icon: 'fa-solid fa-coins',
    title: 'Multi-Currency',
    desc: 'Send and receive USD, GBP, EUR, CAD and other major currencies.',
  },
  {
    icon: 'fa-solid fa-calendar-days',
    title: 'Scheduled Transfers',
    desc: 'Set up recurring or future-dated transfers from your dashboard.',
  },
  {
    icon: 'fa-solid fa-shield-halved',
    title: 'Secure & Regulated',
    desc: 'All transfers processed through authorised, regulated banking infrastructure.',
  },
];

const SUPPORTED_CURRENCIES = [
  { flag: 'us', code: 'USD', name: 'US Dollar' },
  { flag: 'gb', code: 'GBP', name: 'British Pound' },
  { flag: 'eu', code: 'EUR', name: 'Euro' },
  { flag: 'ca', code: 'CAD', name: 'Canadian Dollar' },
  { flag: 'au', code: 'AUD', name: 'Australian Dollar' },
  { flag: 'ch', code: 'CHF', name: 'Swiss Franc' },
  { flag: 'jp', code: 'JPY', name: 'Japanese Yen' },
  { flag: 'sg', code: 'SGD', name: 'Singapore Dollar' },
];

export default function MoneyTransfersPage() {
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
                <i className="fa-solid fa-arrow-right-arrow-left text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Money Transfers</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Send money anywhere in the world
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-5">
                Fast, secure international money transfers in multiple currencies — with transparent fees and no surprises.
              </p>

              <div className="inline-flex items-center gap-3 bg-white/8 border border-white/15 rounded-xl px-4 py-3 mb-8">
                <i className="fa-solid fa-wrench text-[#2687B4] text-sm flex-shrink-0" />
                <p className="text-white/70 text-sm">Transfers are coming soon. Register now and be ready at launch.</p>
              </div>

              <div className="flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  Open an Account <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link
                  href="/personal-banking"
                  className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors"
                >
                  Personal Banking
                </Link>
              </div>
            </div>

            {/* Transfer illustration */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-7 space-y-4">
              <p className="text-white/40 text-xs uppercase tracking-widest mb-2">Illustrative transfer preview</p>
              {/* From */}
              <div className="bg-white/8 rounded-xl p-4">
                <p className="text-white/40 text-xs mb-1">You send</p>
                <div className="flex items-center justify-between">
                  <span className="text-white text-2xl font-bold">1,000.00</span>
                  <div className="flex items-center gap-2 bg-white/10 rounded-lg px-3 py-1.5">
                    <img src="https://flagcdn.com/w20/gb.png" alt="GBP" className="w-5 h-3.5 rounded-sm object-cover" />
                    <span className="text-white text-sm font-semibold">GBP</span>
                  </div>
                </div>
              </div>
              {/* Arrow */}
              <div className="flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#2687B4] flex items-center justify-center">
                  <i className="fa-solid fa-arrow-down text-white text-sm" />
                </div>
              </div>
              {/* To */}
              <div className="bg-white/8 rounded-xl p-4">
                <p className="text-white/40 text-xs mb-1">Recipient gets</p>
                <div className="flex items-center justify-between">
                  <span className="text-white text-2xl font-bold">1,152.40</span>
                  <div className="flex items-center gap-2 bg-white/10 rounded-lg px-3 py-1.5">
                    <img src="https://flagcdn.com/w20/us.png" alt="USD" className="w-5 h-3.5 rounded-sm object-cover" />
                    <span className="text-white text-sm font-semibold">USD</span>
                  </div>
                </div>
              </div>
              <p className="text-white/25 text-xs text-center">Exchange rates shown are illustrative only. Actual rates will be displayed at time of transfer.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported currencies */}
      <section className="py-14 bg-white border-b border-[#e4e9f0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Supported Currencies</p>
            <h2 className="text-2xl font-bold text-[#071D36]">Send and receive in major currencies</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
            {SUPPORTED_CURRENCIES.map((cur) => (
              <div key={cur.code} className="bg-[#F0F3F8] rounded-2xl p-4 flex flex-col items-center gap-2 hover:shadow-sm transition-shadow">
                <img
                  src={`https://flagcdn.com/w40/${cur.flag}.png`}
                  alt={cur.name}
                  className="w-10 h-7 rounded object-cover border border-[#e4e9f0] shadow-sm"
                />
                <span className="text-xs font-bold text-[#071D36]">{cur.code}</span>
                <span className="text-[10px] text-[#52657A] text-center leading-tight">{cur.name}</span>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-[#52657A] mt-6">Additional currencies will be added at launch. Currency availability may vary by country.</p>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Why VELTRIX Transfers</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Built for international money movement</h2>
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

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Get ready for global transfers</h2>
          <p className="text-white/60 mb-8">Open your account now and start transferring as soon as our service launches.</p>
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
