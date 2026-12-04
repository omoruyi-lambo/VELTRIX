import Link from 'next/link';

export default function ComingSoon({ icon, title, description, features = [] }) {
  return (
    <div className="max-w-lg mx-auto text-center py-14 px-6">
      {/* Icon */}
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-[#F0F3F8] border border-[#e4e9f0] mb-6">
        <i className={`${icon || 'fa-solid fa-clock'} text-[#2687B4] text-3xl`} />
      </div>

      {/* Badge */}
      <div className="inline-flex items-center gap-2 bg-[#DCECF7] text-[#2687B4] text-xs font-semibold px-3 py-1.5 rounded-full mb-4">
        <i className="fa-solid fa-wrench text-[10px]" />
        Coming Soon
      </div>

      <h2 className="text-2xl font-bold text-[#071D36] mb-3">{title}</h2>
      <p className="text-[#52657A] text-sm leading-relaxed mb-7">
        {description || 'This feature is currently being prepared. Check back soon.'}
      </p>

      {features.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-5 text-left mb-7">
          <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-3">
            What to expect
          </p>
          <ul className="space-y-2.5">
            {features.map((f, i) => (
              <li key={i} className="flex items-center gap-3 text-sm text-[#52657A]">
                <div className="w-6 h-6 rounded-lg bg-[#DCECF7] flex items-center justify-center flex-shrink-0">
                  <i className="fa-solid fa-check text-[#2687B4] text-[9px]" />
                </div>
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-sm text-[#52657A] hover:text-[#071D36] transition-colors font-medium"
      >
        <i className="fa-solid fa-arrow-left text-xs" />
        Back to Dashboard
      </Link>
    </div>
  );
}
