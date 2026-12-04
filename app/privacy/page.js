import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Privacy Policy — VELTRIX',
  description: 'Read the VELTRIX Privacy Policy. Understand how we collect, use and protect your personal information.',
};

const SECTIONS = [
  {
    id: 'information-we-collect',
    title: '1. Information We Collect',
    content: [
      'When you register for a VELTRIX account, we collect personal information including your full name, email address, phone number, date of birth, country of residence and identity verification documents.',
      'When you use our platform, we automatically collect technical information including your IP address, browser type, device information, pages visited and usage patterns.',
      'We collect transaction data when you use our banking services, including payment amounts, recipients, dates and descriptions. This data is essential for providing the service and complying with legal obligations.',
    ],
  },
  {
    id: 'how-we-use',
    title: '2. How We Use Your Information',
    content: [
      'To provide, operate and improve the VELTRIX platform and banking services.',
      'To verify your identity and comply with Anti-Money Laundering (AML) and Know Your Customer (KYC) regulations.',
      'To process transactions and manage your accounts.',
      'To send you service-related communications including security alerts and account notifications.',
      'To detect and prevent fraud, money laundering and other illegal activities.',
      'To comply with applicable legal and regulatory requirements.',
    ],
  },
  {
    id: 'data-sharing',
    title: '3. Data Sharing',
    content: [
      'We do not sell your personal data to third parties.',
      'We may share your information with regulated banking partners, payment processors and financial institutions as required to provide our services.',
      'We may share information with law enforcement or regulatory authorities where required by law.',
      'We use third-party service providers for infrastructure, analytics and security monitoring. These providers are bound by strict data processing agreements.',
    ],
  },
  {
    id: 'data-security',
    title: '4. Data Security',
    content: [
      'We protect your personal data using industry-standard 256-bit SSL encryption for all data transmitted between your device and our servers.',
      'All data stored on our systems is encrypted at rest.',
      'We maintain strict access controls and conduct regular security audits.',
      'Despite our security measures, no method of transmission over the internet is 100% secure. We continually work to improve our security practices.',
    ],
  },
  {
    id: 'your-rights',
    title: '5. Your Rights',
    content: [
      'You have the right to access the personal data we hold about you.',
      'You have the right to request correction of inaccurate personal data.',
      'You may request deletion of your personal data, subject to legal retention requirements.',
      'You have the right to object to or restrict certain processing of your data.',
      'To exercise any of these rights, contact us at privacy@veltrix.com.',
    ],
  },
  {
    id: 'retention',
    title: '6. Data Retention',
    content: [
      'We retain personal data for as long as your account is active or as needed to provide services.',
      'We may retain certain data for longer periods to comply with legal, regulatory or audit obligations.',
      'Transaction records are retained for the period required by applicable financial regulations.',
    ],
  },
  {
    id: 'cookies',
    title: '7. Cookies',
    content: [
      'We use cookies and similar tracking technologies to operate our website and improve your experience.',
      'For detailed information about how we use cookies, please read our Cookie Policy.',
    ],
  },
  {
    id: 'changes',
    title: '8. Changes to This Policy',
    content: [
      'We may update this Privacy Policy from time to time. When we make significant changes, we will notify you by email or through a notice on our platform.',
      'Your continued use of VELTRIX after changes are made constitutes acceptance of the updated policy.',
    ],
  },
  {
    id: 'contact',
    title: '9. Contact Us',
    content: [
      'For privacy-related enquiries, please contact our Data Protection team at privacy@veltrix.com.',
      'You also have the right to lodge a complaint with the relevant data protection authority in your country.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-16 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-eye-slash text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Privacy Policy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">Privacy Policy</h1>
          <p className="text-white/50 text-sm">Last updated: December 2026</p>
        </div>
      </section>

      {/* Content */}
      <section className="py-14 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar TOC */}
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

            {/* Main content */}
            <div className="lg:col-span-3 space-y-8">
              <div className="bg-[#DCECF7] border border-[#b8d8ef] rounded-2xl p-5 text-sm text-[#1a5a82]">
                <p>This Privacy Policy explains how VELTRIX collects, uses, shares and protects your personal information. Please read it carefully.</p>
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
                <p className="text-sm text-[#52657A] mb-4">Questions about our privacy practices?</p>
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
