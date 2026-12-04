import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Terms & Conditions — VELTRIX',
  description: 'Read the VELTRIX Terms and Conditions governing the use of our digital banking platform and services.',
};

const SECTIONS = [
  {
    id: 'acceptance',
    title: '1. Acceptance of Terms',
    content: [
      'By accessing or using VELTRIX and its services, you agree to be bound by these Terms and Conditions and all applicable laws and regulations.',
      'If you do not agree with any part of these terms, you must not use our platform or services.',
      'We reserve the right to update these terms at any time. Continued use of the platform following notification of changes constitutes acceptance.',
    ],
  },
  {
    id: 'eligibility',
    title: '2. Eligibility',
    content: [
      'You must be at least 18 years of age to register for a VELTRIX account.',
      'You must provide accurate, complete and current information during registration.',
      'You must comply with all applicable laws in your jurisdiction when using our services.',
      'VELTRIX reserves the right to refuse account opening or close accounts that do not meet eligibility criteria.',
    ],
  },
  {
    id: 'account-responsibilities',
    title: '3. Account Responsibilities',
    content: [
      'You are responsible for maintaining the confidentiality of your login credentials and for all activity that occurs under your account.',
      'You must notify VELTRIX immediately if you suspect any unauthorised access to your account.',
      'You must not share your account with any third party or use another person\'s account.',
      'You are responsible for ensuring that all information provided to VELTRIX is accurate and up to date.',
    ],
  },
  {
    id: 'services',
    title: '4. Services',
    content: [
      'VELTRIX provides digital banking services including account management, payment processing, and investment tools, subject to availability in your jurisdiction.',
      'Some services are subject to separate agreements and eligibility requirements.',
      'VELTRIX reserves the right to modify, suspend or discontinue any service at any time.',
      'Services marked as "coming soon" are under development and not currently operational.',
    ],
  },
  {
    id: 'financial-services',
    title: '5. Financial Services',
    content: [
      'VELTRIX is not a financial advisor. Nothing on our platform constitutes financial, investment, legal or tax advice.',
      'You are solely responsible for your financial decisions. VELTRIX recommends seeking independent professional advice before making financial decisions.',
      'Investment products carry risk, including the risk of loss of capital. Past performance is not a reliable indicator of future results.',
      'Actual banking and investment services are provided subject to separate product terms and applicable regulatory requirements.',
    ],
  },
  {
    id: 'prohibited-use',
    title: '6. Prohibited Use',
    content: [
      'You must not use VELTRIX for any unlawful purpose, including money laundering, terrorist financing or fraud.',
      'You must not attempt to gain unauthorised access to our systems or other users\' accounts.',
      'You must not use our platform in any way that could damage, disable or impair our services.',
      'Violation of these restrictions may result in immediate account termination and referral to law enforcement.',
    ],
  },
  {
    id: 'limitation',
    title: '7. Limitation of Liability',
    content: [
      'To the maximum extent permitted by law, VELTRIX shall not be liable for any indirect, incidental or consequential damages arising from your use of our platform.',
      'VELTRIX\'s total liability for any claim arising from use of our services shall not exceed the fees paid by you in the preceding 12 months.',
    ],
  },
  {
    id: 'termination',
    title: '8. Termination',
    content: [
      'You may close your VELTRIX account at any time by contacting our support team.',
      'VELTRIX reserves the right to suspend or terminate your account if you breach these terms or if required by law.',
      'Upon termination, your right to use our platform ceases. Certain obligations may survive termination as required by law.',
    ],
  },
  {
    id: 'governing-law',
    title: '9. Governing Law',
    content: [
      'These Terms and Conditions are governed by and construed in accordance with applicable law.',
      'Any disputes arising from these terms shall be subject to the exclusive jurisdiction of the relevant courts.',
    ],
  },
  {
    id: 'contact',
    title: '10. Contact',
    content: [
      'For questions about these Terms and Conditions, contact us at legal@veltrix.com.',
    ],
  },
];

export default function TermsPage() {
  return (
    <PublicLayout>
      <section className="bg-[#071D36] pt-20 pb-16 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-scale-balanced text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Legal</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">Terms &amp; Conditions</h1>
          <p className="text-white/50 text-sm">Last updated: December 2026</p>
        </div>
      </section>

      <section className="py-14 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            <aside className="lg:col-span-1">
              <div className="bg-white rounded-2xl border border-[#e4e9f0] p-5 sticky top-24">
                <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-4">Contents</p>
                <nav className="space-y-1">
                  {SECTIONS.map((s) => (
                    <a key={s.id} href={`#${s.id}`} className="block text-xs text-[#52657A] hover:text-[#2687B4] py-1 transition-colors leading-relaxed">
                      {s.title}
                    </a>
                  ))}
                </nav>
              </div>
            </aside>
            <div className="lg:col-span-3 space-y-6">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-800">
                Please read these Terms carefully before using VELTRIX. By using our platform, you agree to be bound by these terms.
              </div>
              {SECTIONS.map((section) => (
                <div key={section.id} id={section.id} className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
                  <h2 className="text-lg font-bold text-[#071D36] mb-4">{section.title}</h2>
                  <div className="space-y-3">
                    {section.content.map((para, i) => (
                      <p key={i} className="text-sm text-[#52657A] leading-relaxed">{para}</p>
                    ))}
                  </div>
                </div>
              ))}
              <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 text-center">
                <p className="text-sm text-[#52657A] mb-4">Questions about these terms?</p>
                <Link href="/contact" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                  Contact Us <i className="fa-solid fa-arrow-right text-xs" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
