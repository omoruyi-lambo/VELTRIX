import Link from 'next/link';

export default function PageHeader({ icon, title, subtitle, actions, breadcrumb }) {
  return (
    <div className="mb-7">
      {breadcrumb && (
        <div className="flex items-center gap-1.5 text-xs text-[#52657A] mb-3">
          <Link href="/dashboard" className="hover:text-[#071D36] transition-colors">Dashboard</Link>
          {breadcrumb.map((crumb, i) => (
            <span key={i} className="flex items-center gap-1.5">
              <i className="fa-solid fa-chevron-right text-[8px] text-[#c8d3de]" />
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-[#071D36] transition-colors">{crumb.label}</Link>
              ) : (
                <span className="text-[#071D36] font-medium">{crumb.label}</span>
              )}
            </span>
          ))}
        </div>
      )}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {icon && (
            <div className="w-11 h-11 rounded-xl bg-[#071D36] flex items-center justify-center flex-shrink-0">
              <i className={`${icon} text-[#2687B4] text-lg`} />
            </div>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#071D36] leading-tight">{title}</h1>
            {subtitle && <p className="text-sm text-[#52657A] mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
      </div>
    </div>
  );
}
