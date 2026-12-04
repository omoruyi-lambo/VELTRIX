import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Company — VELTRIX',
  description: 'Learn about VELTRIX as a company — our structure, leadership philosophy, and commitment to responsible, international digital banking.',
};

const PILLARS = [
  { icon: 'fa-solid fa-building-columns', title: 'Licensed & Regulated',     desc: 'VELTRIX operates within applicable regulatory frameworks and maintains compliance as a core business priority.' },
  { icon: 'fa-solid fa-users',            title: 'Customer Focused',          desc: 'Our entire operation is structured around delivering a premium, secure banking experience to every customer.' },
  { icon: 'fa-solid fa-earth-europe',     title: 'International Reach',       desc: 'We serve customers across multiple jurisdictions with multi-currency accounts and global transfer capabilities.' },
  { icon: 'fa-solid fa-shield-halved',    title: 'Security Infrastructure',   desc: 'Bank-grade encryption, 24/7 monitoring and strict access controls protect every customer account.' },
];

export default function CompanyPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-building text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">The Company</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-6">
            A new kind of banking company
          </h1>
          <p className="text-white/60 text-lg leading-relaxed max-w-2xl mx-auto">
            VELTRIX was built with a single purpose — to make international banking intelligent, transparent and genuinely useful for real people.
          </p>
        </div>
      </section>

      {/* Overview */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-start">
            <div>
              <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Who We Are</p>
              <h2 className="text-3xl font-bold text-[#071D36] mb-5 leading-tight">Built for the modern global citizen</h2>
              <div className="space-y-4 text-[#52657A] leading-relaxed text-sm">
                <p>VELTRIX is a technology-led international banking platform designed to give individuals and businesses a smarter way to manage their finances across borders.</p>
                <p>We provide multi-currency accounts, international money transfers, savings products and investment tools — all from a single, secure digital platform.</p>
                <p>Our platform is built on modern infrastructure with security, compliance and customer experience at its foundation.</p>
              </div>
            </div>
            <div className="space-y-4">
              {PILLARS.map((p) => (
                <div key={p.title} className="flex items-start gap-4 bg-[#F0F3F8] rounded-2xl p-5">
                  <div className="w-10 h-10 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
                    <i className={`${p.icon} text-[#2687B4] text-sm`} />
                  </div>
                  <div>
                    <p className="font-bold text-[#071D36] text-sm mb-1">{p.title}</p>
                    <p className="text-[#52657A] text-xs leading-relaxed">{p.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Legal & Compliance notice */}
      <section className="py-14 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 sm:p-10">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center flex-shrink-0">
                <i className="fa-solid fa-scale-balanced text-[#2687B4] text-lg" />
              </div>
              <div>
                <h2 className="font-bold text-[#071D36] text-lg mb-1">Regulatory & Compliance</h2>
                <p className="text-[#52657A] text-sm">Our commitment to operating responsibly and transparently.</p>
              </div>
            </div>
            <div className="space-y-3 text-sm text-[#52657A] leading-relaxed">
              <p>VELTRIX is committed to operating within all applicable legal and regulatory frameworks in every jurisdiction where it provides services.</p>
              <p>We maintain robust internal compliance programmes, conduct regular audits and work closely with legal and regulatory advisors to ensure our products meet current standards.</p>
              <p>Specific licensing and regulatory details applicable to your jurisdiction will be disclosed during the account opening process.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Join the VELTRIX platform</h2>
          <p className="text-white/60 mb-8">Open your account today and experience smarter international banking.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors">
              Get Started <i className="fa-solid fa-arrow-right text-sm" />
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
