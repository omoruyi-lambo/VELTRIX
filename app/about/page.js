import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'About VELTRIX — Banking, made more intelligent.',
  description: 'Learn about VELTRIX, our mission to make international digital banking smarter, safer and more accessible for everyone.',
};

const VALUES = [
  { icon: 'fa-solid fa-shield-halved',       title: 'Security First',       desc: 'We build every product with security and privacy at its core.' },
  { icon: 'fa-solid fa-globe',               title: 'Global by Design',     desc: 'Built for customers across borders, currencies and time zones.' },
  { icon: 'fa-solid fa-lightbulb',           title: 'Intelligent Banking',  desc: 'We use technology to simplify complex financial decisions.' },
  { icon: 'fa-solid fa-handshake',           title: 'Customer First',       desc: 'Every decision we make starts with the needs of our customers.' },
  { icon: 'fa-solid fa-leaf',                title: 'Responsible Finance',  desc: 'We act responsibly in how we handle money, data and trust.' },
  { icon: 'fa-solid fa-chart-line',          title: 'Growth Focused',       desc: 'We help our customers grow their wealth with confidence.' },
];

const MILESTONES = [
  { year: '2020', label: 'VELTRIX founded with a mission to rethink digital banking.' },
  { year: '2021', label: 'Product development and regulatory preparation phase begins.' },
  { year: '2022', label: 'Core platform built — multi-currency accounts and investment infrastructure.' },
  { year: '2023', label: 'Private beta launched for early access customers.' },
  { year: '2024', label: 'Full platform launch with international reach.' },
  { year: '2025', label: 'Investment marketplace and business banking products released.' },
];

export default function AboutPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-building-columns text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">About VELTRIX</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight mb-6">
            Banking, made more<br className="hidden sm:block" /> intelligent.
          </h1>
          <p className="text-white/60 text-lg leading-relaxed max-w-2xl mx-auto mb-10">
            VELTRIX is an international digital banking platform designed to make managing money, growing wealth and investing simpler, safer and smarter for everyone.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors">
              Open an Account <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link href="/contact" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors">
              Get in Touch
            </Link>
          </div>
        </div>
      </section>

      {/* Mission */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div>
              <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Our Mission</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] leading-tight mb-5">
                Making global banking accessible to everyone
              </h2>
              <p className="text-[#52657A] leading-relaxed mb-5">
                We believe everyone deserves access to world-class banking — regardless of where they live or how much they earn. VELTRIX was built to remove the complexity from international finance.
              </p>
              <p className="text-[#52657A] leading-relaxed mb-7">
                From multi-currency accounts to global transfers and investment tools, our platform is designed around the needs of modern, internationally-minded customers.
              </p>
              <Link href="/services" className="inline-flex items-center gap-2 text-[#2687B4] font-semibold hover:text-[#1a6a9a] transition-colors">
                Explore our services <i className="fa-solid fa-arrow-right text-sm" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: 'fa-solid fa-globe',           label: 'International',  desc: 'Serving customers globally'   },
                { icon: 'fa-solid fa-lock',             label: 'Secure',         desc: '256-bit encryption'            },
                { icon: 'fa-solid fa-bolt',             label: 'Fast',           desc: 'Real-time processing'          },
                { icon: 'fa-solid fa-headset',          label: '24/7 Support',   desc: 'Always available'              },
              ].map((item) => (
                <div key={item.label} className="bg-[#F0F3F8] rounded-2xl p-5 flex flex-col gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#071D36] flex items-center justify-center">
                    <i className={`${item.icon} text-[#2687B4] text-sm`} />
                  </div>
                  <div>
                    <p className="font-bold text-[#071D36] text-sm">{item.label}</p>
                    <p className="text-[#52657A] text-xs mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">What We Stand For</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Our Core Values</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">These principles guide every product decision and every customer interaction at VELTRIX.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {VALUES.map((v) => (
              <div key={v.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center mb-4">
                  <i className={`${v.icon} text-[#2687B4] text-lg`} />
                </div>
                <h3 className="font-bold text-[#071D36] mb-2">{v.title}</h3>
                <p className="text-[#52657A] text-sm leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="py-20 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Our Journey</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">How We Got Here</h2>
          </div>
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-px bg-[#e4e9f0]" aria-hidden="true" />
            <div className="space-y-8">
              {MILESTONES.map((m, i) => (
                <div key={i} className="flex items-start gap-6 pl-14 relative">
                  <div className="absolute left-0 w-12 h-12 rounded-full bg-[#071D36] border-4 border-white flex items-center justify-center flex-shrink-0">
                    <span className="text-[#2687B4] text-xs font-bold">{m.year.slice(2)}</span>
                  </div>
                  <div className="bg-[#F0F3F8] rounded-xl p-4 flex-1">
                    <span className="text-[#2687B4] text-xs font-bold">{m.year}</span>
                    <p className="text-[#071D36] text-sm mt-1 leading-relaxed">{m.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Ready to get started?</h2>
          <p className="text-white/60 mb-8 leading-relaxed">Open your VELTRIX account today and experience banking built for the modern world.</p>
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
