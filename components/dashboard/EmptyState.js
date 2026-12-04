import Link from 'next/link';

export default function EmptyState({ icon, title, description, action, actionHref, actionLabel }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-[#F0F3F8] border border-[#e4e9f0] flex items-center justify-center mb-4">
        <i className={`${icon || 'fa-solid fa-inbox'} text-[#2687B4] text-2xl`} />
      </div>
      <h3 className="text-base font-semibold text-[#071D36] mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-[#52657A] leading-relaxed max-w-sm mb-5">{description}</p>
      )}
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
        >
          {actionLabel}
          <i className="fa-solid fa-arrow-right text-xs" />
        </Link>
      )}
      {action && !actionHref && action}
    </div>
  );
}
