import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Accessibility — VELTRIX',
  description: 'VELTRIX is committed to making digital banking accessible to everyone. Read our accessibility statement.',
};

const COMMITMENTS = [
  { icon: 'fa-solid fa-keyboard',          title: 'Keyboard Navigation',    desc: 'Our platform is designed to be fully navigable using a keyboard, without requiring a mouse.' },
  { icon: 'fa-solid fa-eye',               title: 'Screen Reader Support',  desc: 'We use semantic HTML, ARIA labels and descriptive text alternatives to support screen reader users.' },
  { icon: 'fa-solid fa-text-height',       title: 'Resizable Text',         desc: 'Text on our platform can be resized up to 200% without loss of content or functionality.' },
  { icon: 'fa-solid fa-palette',           title: 'Colour Contrast',        desc: 'We maintain adequate colour contrast ratios throughout our interface to aid users with visual impairments.' },
  { icon: 'fa-solid fa-mobile-screen',     title: 'Responsive Design',      desc: 'Our platform is fully responsive and works across screen sizes, including mobile assistive technologies.' },
  { icon: 'fa-solid fa-universal-access',  title: 'Focus Indicators',       desc: 'All interactive elements have clear visible focus indicators to assist keyboard and assistive technology users.' },
];

export default function AccessibilityPage() {
  return (
    <PublicLayout>
      <section className="bg-[#071D36] pt-20 pb-16 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
            <i className="fa-solid fa-universal-access text-[#2687B4] text-xs" />
            <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Accessibility</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">Accessibility Statement</h1>
          <p className="text-white/50 text-sm">Last updated: December 2026</p>
        </div>
      </section>

      <section className="py-14 bg-[#F0F3F8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-4">Our Commitment</h2>
            <div className="space-y-3 text-sm text-[#52657A] leading-relaxed">
              <p>VELTRIX is committed to ensuring that our digital banking platform is accessible to all users, including people with disabilities.</p>
              <p>We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at Level AA, and we continuously work to improve the accessibility of our platform.</p>
              <p>Accessibility is an ongoing process. We welcome feedback from users who encounter accessibility barriers on our platform.</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-6">What We Do</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {COMMITMENTS.map((c) => (
                <div key={c.title} className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#DCECF7] flex items-center justify-center flex-shrink-0">
                    <i className={`${c.icon} text-[#2687B4] text-sm`} />
                  </div>
                  <div>
                    <p className="font-semibold text-[#071D36] text-sm mb-1">{c.title}</p>
                    <p className="text-[#52657A] text-xs leading-relaxed">{c.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-4">Known Limitations</h2>
            <div className="space-y-3 text-sm text-[#52657A] leading-relaxed">
              <p>While we strive for full accessibility, some areas of our platform are still being improved. Known limitations include:</p>
              <ul className="space-y-2 ml-4">
                {[
                  'Some dynamic content updates may not be fully announced by all screen readers.',
                  'Certain third-party components may not meet all WCAG criteria.',
                  'Full accessibility validation with assistive technologies is ongoing.',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <i className="fa-solid fa-circle text-[#2687B4] text-[6px] mt-2 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <p>We are actively working to address these limitations in future releases.</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7">
            <h2 className="text-lg font-bold text-[#071D36] mb-4">Feedback & Contact</h2>
            <p className="text-sm text-[#52657A] leading-relaxed mb-5">
              If you experience accessibility barriers on our platform or have suggestions for improvement, please contact us. We take all accessibility feedback seriously and will work to address issues promptly.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/contact" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                Report an Issue <i className="fa-solid fa-arrow-right text-xs" />
              </Link>
              <a href="mailto:accessibility@veltrix.com" className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
                <i className="fa-solid fa-envelope text-xs" /> accessibility@veltrix.com
              </a>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
