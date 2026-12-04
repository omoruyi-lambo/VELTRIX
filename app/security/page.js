import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Security — VELTRIX',
  description: 'How VELTRIX protects your money and data with bank-level security, encryption and 24/7 fraud monitoring.',
};

const SECURITY_FEATURES = [
  { icon: 'fa-solid fa-lock',            title: '256-bit SSL Encryption',       desc: 'All data transmitted between your device and VELTRIX is protected with industry-standard 256-bit encryption.' },
  { icon: 'fa-solid fa-eye-slash',       title: 'Data Privacy',                 desc: 'Your personal data is never sold or shared with third parties without your explicit consent.' },
  { icon: 'fa-solid fa-shield-halved',   title: '24/7 Fraud Monitoring',        desc: 'Our systems continuously monitor for suspicious activity and will alert you immediately if anything unusual is detected.' },
  { icon: 'fa-solid fa-mobile-screen',   title: 'Two-Factor Authentication',    desc: 'An additional layer of security requiring verification from your registered device before access is granted.' },
  { icon: 'fa-solid fa-server',          title: 'Secure Infrastructure',        desc: 'Our platform runs on enterprise-grade cloud infrastructure with multiple redundancies and strict access controls.' },
  { icon: 'fa-solid fa-user-shield',     title: 'Identity Verification',        desc: 'All customers complete identity verification before their account is activated to prevent fraud and protect the platform.' },
];

const TIPS = [
  'Use a unique, strong password that you do not use on any other website.',
  'Never share your login credentials, PIN or one-time passwords with anyone.',
  'VELTRIX will never ask for your full password via email, phone or chat.',
  'Always log out when using shared or public devices.',
  'Check your account activity regularly and report anything unusual immediately.',
  'Keep your contact details up to date so we can reach you quickly if needed.',
];

export default function SecurityPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-shield-halved text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Security</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">Your security is our priority</h1>
          <p className="text-white/60 text-lg max-w-2xl mx-auto">
            VELTRIX is built from the ground up with security at its core. Every layer of our platform is designed to protect your money and your data.
          </p>
        </div>
      </section>

      {/* Security features */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">How We Protect You</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Bank-level security at every layer</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">From your login to every transaction, multiple layers of protection are in place to keep your account safe.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SECURITY_FEATURES.map((f) => (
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

      {/* Security tips */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            <div>
              <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Stay Safe Online</p>
              <h2 className="text-3xl font-bold text-[#071D36] mb-5">Security tips for customers</h2>
              <p className="text-[#52657A] leading-relaxed mb-8">
                While we protect our platform with the highest standards, your own security habits are equally important. Follow these guidelines to keep your account safe.
              </p>
              <Link href="/contact" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-6 py-3 rounded-xl transition-colors text-sm">
                Report a Security Concern <i className="fa-solid fa-arrow-right text-xs" />
              </Link>
            </div>
            <div className="bg-[#F0F3F8] rounded-2xl p-7 space-y-4">
              {TIPS.map((tip, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#DCECF7] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="fa-solid fa-check text-[#2687B4] text-[9px]" />
                  </div>
                  <p className="text-sm text-[#52657A] leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Report fraud */}
      <section className="py-14 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-red-50 border border-red-200 rounded-2xl p-7 flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0">
              <i className="fa-solid fa-triangle-exclamation text-red-600 text-xl" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-red-800 mb-1">Suspect your account has been compromised?</p>
              <p className="text-red-700 text-sm leading-relaxed">
                If you believe your VELTRIX account has been accessed without your permission, contact our security team immediately at{' '}
                <a href="mailto:security@veltrix.com" className="font-semibold underline">security@veltrix.com</a>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
