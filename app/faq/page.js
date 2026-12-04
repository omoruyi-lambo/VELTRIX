'use client';

import { useState } from 'react';
import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

const FAQ_CATEGORIES = [
  {
    id: 'general', label: 'General', icon: 'fa-solid fa-circle-question',
    items: [
      { q: 'What is VELTRIX?', a: 'VELTRIX is a premium international digital banking platform that allows you to manage multi-currency accounts, make global transfers, save and invest — all from a single secure application.' },
      { q: 'Is VELTRIX available in my country?', a: 'VELTRIX supports customers in multiple countries. During registration you will be asked for your country of residence, and account availability will be confirmed based on your location.' },
      { q: 'How do I open a VELTRIX account?', a: 'Click "Open Account" on our website, complete the registration form with your personal details, verify your email address, and follow the onboarding steps. The process takes just a few minutes.' },
      { q: 'What currencies does VELTRIX support?', a: 'VELTRIX supports USD, GBP, EUR, CAD and other major currencies. Additional currencies are added regularly.' },
    ],
  },
  {
    id: 'accounts', label: 'Accounts', icon: 'fa-solid fa-wallet',
    items: [
      { q: 'Can I hold multiple currencies in one account?', a: 'Yes. VELTRIX is designed around multi-currency banking. You can hold and manage USD, GBP, EUR, CAD and other supported currencies in your account.' },
      { q: 'How do I view my account balance?', a: 'Once your account is fully set up and activated, your balance will be displayed on your dashboard. Balances are sourced directly from our authorised banking provider.' },
      { q: 'How do I open an additional currency account?', a: 'Contact our support team to request an additional currency account. Our onboarding team will guide you through the process.' },
      { q: 'Is there a minimum balance requirement?', a: 'Minimum balance requirements vary by account type and currency. Full details are provided during the account opening process.' },
    ],
  },
  {
    id: 'transfers', label: 'Transfers', icon: 'fa-solid fa-arrow-right-arrow-left',
    items: [
      { q: 'When will transfers be available?', a: 'Our transfer service is currently being configured with our authorised banking provider. Existing customers will be notified when transfers become available.' },
      { q: 'Will I be able to send money internationally?', a: 'Yes. VELTRIX is designed for international money transfers. You will be able to send funds to bank accounts worldwide once the transfer service is live.' },
      { q: 'What fees will apply to transfers?', a: 'Fee schedules will be clearly displayed before you confirm any transfer. We are committed to transparent, competitive pricing.' },
    ],
  },
  {
    id: 'security', label: 'Security', icon: 'fa-solid fa-shield-halved',
    items: [
      { q: 'How does VELTRIX protect my account?', a: 'We use 256-bit SSL encryption for all data in transit and at rest. Access controls, 24/7 monitoring and secure authentication protect every account.' },
      { q: 'What should I do if I suspect unauthorised activity?', a: 'Contact our security team immediately at security@veltrix.com. Change your password and do not share your login credentials with anyone.' },
      { q: 'Does VELTRIX offer two-factor authentication?', a: 'Two-factor authentication is currently in development and will be available soon. You will be notified when it becomes available.' },
      { q: 'Will VELTRIX ever ask for my password?', a: 'No. VELTRIX will never ask for your full password via email, phone or chat. If you receive such a request, it is fraudulent — report it to us immediately.' },
    ],
  },
  {
    id: 'investments', label: 'Investments', icon: 'fa-solid fa-chart-line',
    items: [
      { q: 'When will the investment marketplace be available?', a: 'Our investment platform is being configured with authorised investment providers. Customers will be notified when it goes live.' },
      { q: 'What investment products will VELTRIX offer?', a: 'VELTRIX plans to offer access to global stock markets, share trading, portfolio management and investment planning tools.' },
      { q: 'Is my investment capital guaranteed?', a: 'No. The value of investments can go down as well as up. VELTRIX does not offer guaranteed returns. Please seek independent financial advice before investing.' },
    ],
  },
];

export default function FAQPage() {
  const [activeCategory, setActiveCategory] = useState('general');
  const [openItem, setOpenItem] = useState(null);
  const [search, setSearch] = useState('');

  const currentItems = FAQ_CATEGORIES.find((c) => c.id === activeCategory)?.items || [];
  const displayItems = search.trim()
    ? FAQ_CATEGORIES.flatMap((c) => c.items).filter(
        (i) => i.q.toLowerCase().includes(search.toLowerCase()) || i.a.toLowerCase().includes(search.toLowerCase())
      )
    : currentItems;

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-circle-question text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Help Centre</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">Frequently Asked Questions</h1>
          <p className="text-white/60 text-lg mb-8">Find answers to common questions about VELTRIX.</p>
          {/* Search */}
          <div className="relative max-w-md mx-auto">
            <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-[#52657A] text-sm pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions…"
              className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-white/20 bg-white/10 text-white placeholder-white/40 text-sm outline-none focus:border-[#2687B4] focus:bg-white/15 transition-all"
            />
          </div>
        </div>
      </section>

      <section className="py-16 bg-[#F0F3F8]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {!search.trim() && (
            <div className="flex flex-wrap gap-2 mb-10 justify-center">
              {FAQ_CATEGORIES.map((cat) => (
                <button key={cat.id} onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                    activeCategory === cat.id
                      ? 'bg-[#071D36] text-white border-[#071D36]'
                      : 'bg-white text-[#52657A] border-[#e4e9f0] hover:border-[#2687B4] hover:text-[#071D36]'
                  }`}
                >
                  <i className={`${cat.icon} text-xs`} /> {cat.label}
                </button>
              ))}
            </div>
          )}

          <div className="max-w-3xl mx-auto">
            {search.trim() && (
              <p className="text-sm text-[#52657A] mb-6">
                {displayItems.length} result{displayItems.length !== 1 ? 's' : ''} for &ldquo;<strong className="text-[#071D36]">{search}</strong>&rdquo;
              </p>
            )}

            {displayItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e4e9f0] p-12 text-center">
                <i className="fa-solid fa-circle-question text-[#DCECF7] text-5xl mb-4" />
                <p className="font-semibold text-[#071D36] mb-2">No results found</p>
                <p className="text-[#52657A] text-sm mb-6">Try a different search term or browse the categories above.</p>
                <Link href="/contact" className="inline-flex items-center gap-2 bg-[#071D36] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-[#102B48] transition-colors">
                  Contact Support <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#e4e9f0] divide-y divide-[#f0f3f8] overflow-hidden">
                {displayItems.map((item, i) => (
                  <div key={i}>
                    <button
                      onClick={() => setOpenItem(openItem === i ? null : i)}
                      className="w-full flex items-start justify-between gap-4 px-6 py-5 text-left hover:bg-[#FAFCFF] transition-colors"
                    >
                      <span className={`text-sm font-semibold leading-relaxed ${openItem === i ? 'text-[#2687B4]' : 'text-[#071D36]'}`}>{item.q}</span>
                      <i className={`fa-solid fa-chevron-down text-[#52657A] text-xs mt-1 flex-shrink-0 transition-transform ${openItem === i ? 'rotate-180' : ''}`} />
                    </button>
                    {openItem === i && (
                      <div className="px-6 pb-5">
                        <p className="text-sm text-[#52657A] leading-relaxed">{item.a}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Still need help */}
            <div className="mt-10 bg-[#071D36] rounded-2xl p-7 text-center">
              <p className="text-white font-semibold mb-2">Still have a question?</p>
              <p className="text-white/60 text-sm mb-5">Our support team is ready to help you.</p>
              <Link href="/contact" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-xl transition-colors text-sm">
                Contact Support <i className="fa-solid fa-arrow-right text-xs" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
