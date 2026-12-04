export default function StatCard({ icon, label, value, sub, accent = false, className = '' }) {
  return (
    <div className={`bg-white rounded-2xl border border-[#e4e9f0] p-5 flex items-start gap-4 shadow-sm ${className}`}>
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
        accent ? 'bg-[#071D36]' : 'bg-[#F0F3F8]'
      }`}>
        <i className={`${icon} text-lg ${accent ? 'text-[#2687B4]' : 'text-[#2687B4]'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-[#52657A] font-medium uppercase tracking-wider mb-1">{label}</p>
        <p className="text-xl font-bold text-[#071D36] leading-tight truncate">{value}</p>
        {sub && <p className="text-xs text-[#52657A] mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}
