import Link from 'next/link';

const services = [
  { icon: 'fa-solid fa-user',                  title: 'Personal Banking',  href: '/personal-banking' },
  { icon: 'fa-solid fa-briefcase',             title: 'Business Banking',  href: '/business-banking' },
  { icon: 'fa-solid fa-piggy-bank',            title: 'Savings Accounts',  href: '/savings' },
  { icon: 'fa-solid fa-chart-candlestick',     title: 'Share Trading',     href: '/investments' },
  { icon: 'fa-solid fa-arrow-right-arrow-left',title: 'Money Transfers',   href: '/services' },
  { icon: 'fa-solid fa-clipboard-list',        title: 'Financial Planning',href: '/investments' },
];

export default function BankingServices() {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#10233D] leading-tight">
            Our Banking Services
          </h2>
          <p className="text-[#52657A] text-sm sm:text-base mt-1">
            Everything you need, all in one place.
          </p>
        </div>
        <Link
          href="/services"
          className="flex-shrink-0 flex items-center gap-1.5 text-sm font-semibold text-[#2687B4] hover:text-[#1f6fa0] transition-colors mt-1 whitespace-nowrap"
        >
          View All Services
          <i className="fa-solid fa-arrow-right text-xs" />
        </Link>
      </div>

      {/* Service cards grid */}
      <div className="grid grid-cols-3 gap-3 flex-1">
        {services.map((service) => (
          <Link
            key={service.title}
            href={service.href}
            className="group bg-white rounded-xl border border-[#e8edf4] shadow-sm hover:shadow-md hover:border-[#DCECF7] transition-all p-4 flex flex-col items-center justify-center gap-3 text-center min-h-[110px]"
          >
            <div className="w-12 h-12 rounded-xl bg-[#F0F3F8] group-hover:bg-[#DCECF7] flex items-center justify-center transition-colors">
              <i className={`${service.icon} text-[#2687B4] text-xl`} />
            </div>
            <span className="text-[#10233D] text-xs sm:text-sm font-semibold leading-tight">
              {service.title}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
