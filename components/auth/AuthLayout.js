import Link from 'next/link';
import Image from 'next/image';

const LEFT_FEATURES = [
  {
    icon: 'fa-solid fa-shield-halved',
    title: 'Bank-level security',
    desc: '256-bit encryption protects every transaction.',
  },
  {
    icon: 'fa-solid fa-globe',
    title: 'Global access',
    desc: 'Manage USD, GBP, EUR and more from one account.',
  },
  {
    icon: 'fa-solid fa-bolt',
    title: 'Instant transfers',
    desc: 'Send and receive money in real time, worldwide.',
  },
  {
    icon: 'fa-solid fa-headset',
    title: '24/7 Support',
    desc: 'Expert support whenever you need it.',
  },
];

export default function AuthLayout({ children, title, subtitle, maxWidth = 'max-w-[500px]' }) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F0F3F8]">

      {/* ── LEFT PANEL ────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[42%] flex-col bg-[#071D36] relative overflow-hidden">

        {/* Subtle geometric background texture */}
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
            backgroundSize: '32px 32px',
          }}
          aria-hidden="true"
        />

        {/* Top-right accent circle */}
        <div
          className="absolute -top-32 -right-32 w-96 h-96 rounded-full border border-white/5"
          aria-hidden="true"
        />
        <div
          className="absolute -top-20 -right-20 w-64 h-64 rounded-full border border-white/5"
          aria-hidden="true"
        />

        {/* Bottom-left accent */}
        <div
          className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full border border-[#2687B4]/10"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col h-full px-10 xl:px-14 py-10">

          {/* Logo */}
          <Link href="/" className="inline-flex items-center gap-3 mb-auto">
            <div className="relative w-[140px] h-[52px]">
              <Image
                src="/veltrix-logo.png"
                alt="VELTRIX"
                fill
                className="object-contain object-left brightness-0 invert"
                priority
              />
            </div>
          </Link>

          {/* Centre content */}
          <div className="flex-1 flex flex-col justify-center py-12">
            <div className="mb-10">
              <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">
                Premium Digital Banking
              </p>
              <h2 className="text-3xl xl:text-4xl font-bold text-white leading-snug mb-4">
                Banking, made<br />more intelligent.
              </h2>
              <p className="text-white/50 text-base leading-relaxed max-w-sm">
                One powerful platform to manage your money, grow your wealth and invest with confidence.
              </p>
            </div>

            {/* Feature list */}
            <ul className="space-y-5">
              {LEFT_FEATURES.map((f) => (
                <li key={f.title} className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-white/8 border border-white/10 flex items-center justify-center">
                    <i className={`${f.icon} text-[#2687B4] text-base`} />
                  </div>
                  <div>
                    <p className="text-white text-sm font-semibold leading-tight">{f.title}</p>
                    <p className="text-white/45 text-xs mt-0.5 leading-relaxed">{f.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Bottom trust badges */}
          <div className="mt-auto">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex-1 h-px bg-white/8" />
              <span className="text-white/30 text-xs uppercase tracking-widest">Trusted & Secure</span>
              <div className="flex-1 h-px bg-white/8" />
            </div>
            <div className="flex items-center gap-4 flex-wrap">
              {['fa-solid fa-lock', 'fa-solid fa-shield-halved', 'fa-solid fa-certificate'].map((icon, i) => (
                <div key={i} className="flex items-center gap-1.5 text-white/35 text-xs">
                  <i className={`${icon} text-[10px]`} />
                  <span>{['256-bit SSL', 'PCI Compliant', 'Regulated'][i]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-screen lg:min-h-0 overflow-y-auto">

        {/* Mobile top bar */}
        <div className="lg:hidden bg-[#071D36] px-5 py-4 flex items-center justify-between">
          <Link href="/" className="relative w-[120px] h-[40px]">
            <Image
              src="/veltrix-logo.png"
              alt="VELTRIX"
              fill
              className="object-contain object-left brightness-0 invert"
              priority
            />
          </Link>
          <Link href="/" className="text-white/60 hover:text-white text-xs flex items-center gap-1.5 transition-colors">
            <i className="fa-solid fa-arrow-left text-[10px]" />
            Home
          </Link>
        </div>

        {/* Form area */}
        <div className="flex-1 flex items-start sm:items-center justify-center px-4 sm:px-8 py-10">
          <div className={`w-full ${maxWidth}`}>

            {/* Heading */}
            {(title || subtitle) && (
              <div className="mb-7">
                {title && (
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#071D36] mb-1.5 tracking-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-[#52657A] text-sm sm:text-base leading-relaxed">{subtitle}</p>
                )}
              </div>
            )}

            {/* Card */}
            <div className="bg-white rounded-2xl border border-[#e4e9f0] shadow-sm overflow-visible">
              <div className="p-7 sm:p-8">
                {children}
              </div>
            </div>

            {/* Back to home — desktop only */}
            <p className="hidden lg:flex items-center justify-center gap-1.5 text-xs text-[#a0aab4] mt-5">
              <Link href="/" className="inline-flex items-center gap-1 hover:text-[#52657A] transition-colors">
                <i className="fa-solid fa-house text-[9px]" />
                Back to homepage
              </Link>
              <span className="mx-2">·</span>
              <Link href="#" className="hover:text-[#52657A] transition-colors">Privacy Policy</Link>
              <span className="mx-2">·</span>
              <Link href="#" className="hover:text-[#52657A] transition-colors">Terms</Link>
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[#e4e9f0] px-6 py-4 bg-white/60">
          <p className="text-xs text-[#a0aab4] text-center">
            &copy; 2026 VELTRIX · All rights reserved ·{' '}
            <Link href="#" className="hover:text-[#52657A] transition-colors underline">Privacy</Link>
            {' · '}
            <Link href="#" className="hover:text-[#52657A] transition-colors underline">Terms</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
