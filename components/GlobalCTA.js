import Link from 'next/link';

export default function GlobalCTA() {
  return (
    <section className="bg-[#071D36] py-14 sm:py-20 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center gap-10 md:gap-16">

          {/* Earth image */}
          <div className="flex-shrink-0 w-56 h-56 sm:w-72 sm:h-72 relative">
            <img
              src="https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=600&q=80"
              alt="Planet Earth from space"
              className="w-full h-full object-cover rounded-full shadow-2xl"
              style={{
                boxShadow: '0 0 60px rgba(38,135,180,0.25), 0 0 120px rgba(38,135,180,0.08)',
              }}
            />
            {/* Soft blue glow ring */}
            <div
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                boxShadow: 'inset 0 0 40px rgba(38,135,180,0.15)',
                border: '1px solid rgba(38,135,180,0.2)',
              }}
              aria-hidden="true"
            />
          </div>

          {/* Text + CTA */}
          <div className="text-center md:text-left">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 bg-white/8 border border-white/15 rounded-full px-4 py-1.5 mb-5">
              <i className="fa-solid fa-globe text-[#2687B4] text-xs" />
              <span className="text-white/70 text-xs font-medium tracking-widest uppercase">
                Global Banking Platform
              </span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight mb-4">
              Join the Global<br className="hidden sm:block" /> Banking Experience
            </h2>

            <p className="text-white/60 text-base sm:text-lg leading-relaxed mb-8 max-w-lg mx-auto md:mx-0">
              Experience modern banking designed for your digital life.
            </p>

            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-white text-[#071D36] font-semibold px-7 py-3.5 rounded-full hover:bg-[#DCECF7] transition-colors text-sm sm:text-base shadow-lg"
            >
              Get Started Today
              <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
