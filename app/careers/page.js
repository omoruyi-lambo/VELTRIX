import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Careers — VELTRIX',
  description: 'Join the VELTRIX team. We are building the future of international digital banking.',
};

const VALUES = [
  { icon: 'fa-solid fa-lightbulb',      title: 'Innovation',         desc: 'We encourage bold ideas and creative problem solving at every level.' },
  { icon: 'fa-solid fa-users',          title: 'Collaboration',      desc: 'We work as one team, across borders and time zones.' },
  { icon: 'fa-solid fa-globe',          title: 'Global Mindset',     desc: 'Our platform serves customers worldwide — so does our team.' },
  { icon: 'fa-solid fa-shield-halved',  title: 'Integrity',          desc: 'We act with honesty and transparency in everything we do.' },
];

const DEPARTMENTS = [
  { icon: 'fa-solid fa-code',             label: 'Engineering' },
  { icon: 'fa-solid fa-chart-line',       label: 'Product' },
  { icon: 'fa-solid fa-bullhorn',         label: 'Marketing' },
  { icon: 'fa-solid fa-scale-balanced',   label: 'Compliance & Legal' },
  { icon: 'fa-solid fa-headset',          label: 'Customer Support' },
  { icon: 'fa-solid fa-building-columns', label: 'Banking Operations' },
];

export default function CareersPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-briefcase text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Careers</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-5">
            Help us build the future of banking
          </h1>
          <p className="text-white/60 text-lg max-w-2xl mx-auto leading-relaxed">
            VELTRIX is building a new kind of international banking platform. We are looking for talented, driven people who want to make a real impact in fintech.
          </p>
        </div>
      </section>

      {/* Open roles notice */}
      <section className="py-14 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#DCECF7] border border-[#b8d8ef] rounded-2xl p-7 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#071D36] mb-4 mx-auto">
              <i className="fa-solid fa-briefcase text-[#2687B4] text-xl" />
            </div>
            <h2 className="text-xl font-bold text-[#071D36] mb-2">No open roles right now</h2>
            <p className="text-[#52657A] text-sm leading-relaxed max-w-md mx-auto mb-5">
              We are growing and new roles will be posted here as they become available. Submit your CV and we will keep you in mind for future opportunities.
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-6 py-3 rounded-xl transition-colors text-sm"
            >
              Send Speculative Application <i className="fa-solid fa-arrow-right text-xs" />
            </Link>
          </div>
        </div>
      </section>

      {/* Departments */}
      <section className="py-16 bg-[#F0F3F8]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Teams</p>
            <h2 className="text-3xl font-bold text-[#071D36] mb-4">Where you could work</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">We hire across a range of disciplines as we grow our platform and team.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {DEPARTMENTS.map((dept) => (
              <div key={dept.label} className="bg-white rounded-2xl border border-[#e4e9f0] p-5 flex flex-col items-center gap-3 text-center hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center">
                  <i className={`${dept.icon} text-[#2687B4] text-lg`} />
                </div>
                <p className="text-sm font-semibold text-[#071D36] leading-tight">{dept.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-16 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Our Culture</p>
            <h2 className="text-3xl font-bold text-[#071D36] mb-4">What we stand for</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {VALUES.map((v) => (
              <div key={v.title} className="bg-[#F0F3F8] rounded-2xl p-6">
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

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Interested in joining VELTRIX?</h2>
          <p className="text-white/60 mb-8 leading-relaxed">
            Even if there are no open roles right now, we would love to hear from talented people who share our mission.
          </p>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors"
          >
            Get in Touch <i className="fa-solid fa-arrow-right text-sm" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
