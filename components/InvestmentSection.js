import Link from 'next/link';
import InvestmentChart from './InvestmentChart';
import BankingServices from './BankingServices';

export default function InvestmentSection() {
  return (
    <section className="bg-[#F0F3F8] py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">

          {/* LEFT — Investment promotion card */}
          <div className="bg-[#071D36] rounded-2xl overflow-hidden shadow-xl relative min-h-[380px]">
            {/* Subtle dot-grid texture */}
            <div
              className="absolute inset-0 opacity-[0.04]"
              style={{
                backgroundImage: `radial-gradient(circle, #ffffff 1px, transparent 1px)`,
                backgroundSize: '24px 24px',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 p-7 sm:p-8 flex flex-col h-full">
              {/* Top label */}
              <div className="flex items-center gap-2 mb-5">
                <span className="w-5 h-px bg-[#2687B4]" />
                <span className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest">
                  Invest with VELTRIX
                </span>
              </div>

              {/* Two-column: text left, chart right */}
              <div className="flex flex-col sm:flex-row gap-6 flex-1 items-start">
                {/* Text */}
                <div className="flex-shrink-0 sm:w-[48%]">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-4">
                    Grow Your Wealth with Confidence
                  </h2>
                  <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-6">
                    Access top investment opportunities, buy shares and track your portfolio in real time.
                  </p>
                  <Link
                    href="/investments"
                    className="inline-flex items-center gap-2 bg-white text-[#071D36] text-sm font-semibold px-5 py-2.5 rounded-full hover:bg-[#DCECF7] transition-colors"
                  >
                    Explore Investments
                    <i className="fa-solid fa-arrow-right text-xs" />
                  </Link>
                </div>

                {/* Chart */}
                <div className="flex-1 sm:w-[52%] self-end">
                  <InvestmentChart />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT — Banking services panel */}
          <div className="bg-[#F8FAFC] rounded-2xl border border-[#e8edf4] shadow-sm p-7 sm:p-8">
            <BankingServices />
          </div>
        </div>
      </div>
    </section>
  );
}
