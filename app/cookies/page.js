import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Cookie Policy — VELTRIX',
  description: 'Understand how VELTRIX uses cookies and similar technologies on its platform.',
};

const COOKIE_TYPES = [
  {
    type: 'Essential',
    badge: 'Always Active',
    badgeColor: 'bg-green-50 text-green-700 border-green-200',
    desc: 'These cookies are strictly necessary for the website to function. They enable core features like security, session management and account authentication. They cannot be disabled.',
    examples: ['Authentication session tokens', 'Security verification cookies', 'Load balancing cookies'],
  },
  {
    type: 'Performance',
    badge: 'Optional',
    badgeColor: 'bg-[#DCECF7] text-[#2687B4] border-[#b8d8ef]',
    desc: 'These cookies help us understand how visitors interact with our website by collecting anonymous usage information. This helps us improve our platform.',
    examples: ['Page view tracking', 'Error monitoring', 'Performance measurement'],
  },
  {
    type: 'Functional',
    badge: 'Optional',
    badgeColor: 'bg-[#DCECF7] text-[#2687B4] border-[#b8d8ef]',
    desc: 'These cookies enable enhanced functionality and personalisation such as remembering your preferences and settings.',
    examples: ['Language preference', 'Display settings', 'Remembered form inputs'],
  },
];

export default function CookiesPage() {
  return (
    <PublicLayout>
      <section className="bg-[#071D36] pt-20 pb-16 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-cookie-bite text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Cookie Policy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">Cookie Policy</h1>
          <p className="text-white/50 text-sm">Last updated: December 2026</p>
        </div>
      </section>

      <section className="py-14 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-4">What are cookies?</h2>
            <p className="text-sm text-[#52657A] leading-relaxed mb-3">
              Cookies are small text files stored on your device when you visit a website. They are widely used to make websites work efficiently and to provide information to website owners.
            </p>
            <p className="text-sm text-[#52657A] leading-relaxed">
              VELTRIX uses cookies and similar technologies to operate our platform, improve your experience and keep your account secure.
            </p>
          </div>

          {COOKIE_TYPES.map((ct) => (
            <div key={ct.type} className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-bold text-[#071D36]">{ct.type} Cookies</h2>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${ct.badgeColor}`}>{ct.badge}</span>
              </div>
              <p className="text-sm text-[#52657A] leading-relaxed mb-4">{ct.desc}</p>
              <div className="bg-[#F0F3F8] rounded-xl p-4">
                <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-2">Examples</p>
                <ul className="space-y-1.5">
                  {ct.examples.map((ex) => (
                    <li key={ex} className="flex items-center gap-2 text-sm text-[#52657A]">
                      <i className="fa-solid fa-circle text-[#2687B4] text-[6px] flex-shrink-0" />
                      {ex}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-4">Managing Cookies</h2>
            <div className="space-y-3 text-sm text-[#52657A] leading-relaxed">
              <p>You can control and manage cookies through your browser settings. Most browsers allow you to refuse cookies, delete existing cookies or be notified when cookies are set.</p>
              <p>Please note that disabling essential cookies may affect the functionality of the VELTRIX platform, including your ability to log in and access your account.</p>
              <p>For more information on managing cookies, visit your browser&apos;s help documentation or{' '}
                <a href="https://www.allaboutcookies.org" target="_blank" rel="noopener noreferrer" className="text-[#2687B4] hover:underline">
                  www.allaboutcookies.org
                </a>.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-4">Changes to This Policy</h2>
            <p className="text-sm text-[#52657A] leading-relaxed">
              We may update this Cookie Policy from time to time. Changes will be posted on this page with an updated revision date. We encourage you to review this page periodically.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 text-center">
            <p className="text-sm text-[#52657A] mb-4">Questions about how we use cookies?</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/contact" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                Contact Us <i className="fa-solid fa-arrow-right text-xs" />
              </Link>
              <Link href="/privacy" className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
