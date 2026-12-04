const features = [
  {
    icon: 'fa-solid fa-shield-halved',
    title: 'Secure Banking',
    desc: 'Your security is our priority.',
  },
  {
    icon: 'fa-solid fa-bolt',
    title: 'Instant Transfers',
    desc: 'Send and receive globally.',
  },
  {
    icon: 'fa-solid fa-chart-line',
    title: 'Smart Investments',
    desc: 'Grow your wealth.',
  },
  {
    icon: 'fa-solid fa-headset',
    title: 'Live Support',
    desc: "We're here 24/7.",
  },
];

export default function FeatureStrip() {
  return (
    <section className="relative z-10 bg-white border-b border-[#e8edf4] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <div
              key={feature.title}
              className={`flex items-center gap-4 py-6 px-4 sm:px-6 ${
                index < features.length - 1
                  ? 'border-b lg:border-b-0 border-r-0 lg:border-r border-[#e8edf4]'
                  : ''
              } ${index === 1 ? 'border-b lg:border-b-0' : ''}`}
            >
              <div className="flex-shrink-0 w-11 h-11 rounded-xl bg-[#DCECF7] flex items-center justify-center">
                <i className={`${feature.icon} text-[#2687B4] text-lg`} />
              </div>
              <div>
                <p className="font-semibold text-[#10233D] text-sm sm:text-base leading-tight">
                  {feature.title}
                </p>
                <p className="text-[#52657A] text-xs sm:text-sm mt-0.5">{feature.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
