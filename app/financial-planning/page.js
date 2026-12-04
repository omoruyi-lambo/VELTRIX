import Link from 'next/link';
import PublicLayout from '@/components/PublicLayout';

export const metadata = {
  title: 'Financial Planning — VELTRIX',
  description: 'Plan your financial future with VELTRIX. Budgeting tools, savings goals, wealth management and expert insights — all in one platform.',
};

const TOOLS = [
  {
    icon: 'fa-solid fa-bullseye',
    title: 'Goal Setting',
    desc: 'Define your short and long-term financial goals and track progress automatically.',
  },
  {
    icon: 'fa-solid fa-chart-pie',
    title: 'Budget Tracking',
    desc: 'Categorise your spending, monitor your budget and identify where you can save more.',
  },
  {
    icon: 'fa-solid fa-calendar-days',
    title: 'Cash Flow Forecasting',
    desc: 'Visualise your expected income and expenses over the coming weeks and months.',
  },
  {
    icon: 'fa-solid fa-piggy-bank',
    title: 'Savings Planner',
    desc: 'Calculate how long it will take to reach a savings goal based on your contributions.',
  },
  {
    icon: 'fa-solid fa-chart-line',
    title: 'Wealth Overview',
    desc: 'See a consolidated view of your accounts, savings and investments in one dashboard.',
  },
  {
    icon: 'fa-solid fa-lightbulb',
    title: 'Smart Insights',
    desc: 'Receive personalised observations about your spending habits and opportunities to improve.',
  },
];

const PRINCIPLES = [
  { number: '01', title: 'Understand your finances',   desc: 'Get a clear picture of your income, expenses, assets and liabilities.' },
  { number: '02', title: 'Set clear goals',            desc: 'Define what you are working towards — an emergency fund, a home, retirement.' },
  { number: '03', title: 'Build a plan',               desc: 'Structure your savings and investment contributions around your goals.' },
  { number: '04', title: 'Review and adjust',          desc: 'Regularly review your plan as your circumstances change.' },
];

export default function FinancialPlanningPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-[#071D36] pt-20 pb-24 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
          aria-hidden="true"
        />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
                <i className="fa-solid fa-clipboard-list text-[#2687B4] text-xs" />
                <span className="text-white/70 text-xs font-medium tracking-widest uppercase">Financial Planning</span>
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-5">
                Plan your financial future with confidence
              </h1>
              <p className="text-white/60 text-lg leading-relaxed mb-5">
                VELTRIX financial planning tools help you set goals, track budgets, manage wealth and make smarter money decisions — all in one platform.
              </p>

              <div className="inline-flex items-center gap-3 bg-white/8 border border-white/15 rounded-xl px-4 py-3 mb-8">
                <i className="fa-solid fa-wrench text-[#2687B4] text-sm flex-shrink-0" />
                <p className="text-white/70 text-sm">Financial planning tools are coming soon. Register to be first to access them.</p>
              </div>

              <div className="flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  Open an Account <i className="fa-solid fa-arrow-right text-sm" />
                </Link>
                <Link
                  href="/investments"
                  className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-6 py-3 rounded-full transition-colors"
                >
                  Investment Overview
                </Link>
              </div>
            </div>

            {/* Visual panel */}
            <div className="space-y-3">
              {[
                { label: 'Emergency Fund Goal',     progress: 65, color: 'bg-[#2687B4]' },
                { label: 'Holiday Savings',         progress: 42, color: 'bg-green-500' },
                { label: 'Investment Target',       progress: 28, color: 'bg-purple-500' },
                { label: 'Monthly Budget',          progress: 80, color: 'bg-amber-500' },
              ].map((item) => (
                <div key={item.label} className="bg-white/8 border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white text-sm font-medium">{item.label}</span>
                    <span className="text-white/60 text-xs font-semibold">{item.progress}%</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-white/30 text-xs text-center pt-2">Illustrative dashboard preview only</p>
            </div>
          </div>
        </div>
      </section>

      {/* Planning principles */}
      <section className="py-16 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">The VELTRIX Approach</p>
            <h2 className="text-3xl font-bold text-[#071D36] mb-4">A simple framework for your finances</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PRINCIPLES.map((p) => (
              <div key={p.number} className="flex flex-col gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#071D36] flex items-center justify-center">
                  <span className="text-[#2687B4] font-bold text-sm">{p.number}</span>
                </div>
                <div>
                  <h3 className="font-bold text-[#071D36] mb-1.5">{p.title}</h3>
                  <p className="text-[#52657A] text-sm leading-relaxed">{p.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tools */}
      <section className="py-20 bg-[#F0F3F8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-3">Tools We Are Building</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#071D36] mb-4">Financial planning made intelligent</h2>
            <p className="text-[#52657A] max-w-xl mx-auto">
              A suite of tools that work together to give you a complete picture of your financial health and a clear path to your goals.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {TOOLS.map((tool) => (
              <div key={tool.title} className="bg-white rounded-2xl border border-[#e4e9f0] p-6 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center mb-4">
                  <i className={`${tool.icon} text-[#2687B4] text-lg`} />
                </div>
                <h3 className="font-bold text-[#071D36] mb-2">{tool.title}</h3>
                <p className="text-[#52657A] text-sm leading-relaxed">{tool.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="py-10 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#F0F3F8] border border-[#e4e9f0] rounded-2xl p-6 text-xs text-[#52657A] leading-relaxed">
            <p className="font-semibold text-[#071D36] mb-2">Important</p>
            <p>VELTRIX financial planning tools are illustrative and informational only. They do not constitute regulated financial advice. For personalised financial advice, please consult an independent, authorised financial advisor.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#071D36] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Start planning your financial future</h2>
          <p className="text-white/60 mb-8">Open your account and be ready when our planning tools launch.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/register" className="inline-flex items-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold px-7 py-3.5 rounded-full transition-colors">
              Open an Account <i className="fa-solid fa-arrow-right text-sm" />
            </Link>
            <Link href="/contact" className="inline-flex items-center gap-2 border border-white/30 hover:border-white/60 text-white font-medium px-7 py-3.5 rounded-full transition-colors">
              Get in Touch
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
