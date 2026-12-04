import Link from 'next/link';
import PageHeader from '@/components/dashboard/PageHeader';

const FAQS = [
  {
    q: 'How do I open a new currency account?',
    a: 'Contact our support team via email or the live chat feature. Our onboarding team will guide you through the account opening process.',
  },
  {
    q: 'When will transfers and deposits be available?',
    a: 'We are currently configuring our banking provider integrations. You will be notified by email as soon as these features are live.',
  },
  {
    q: 'How do I update my email address?',
    a: 'Email address changes require identity verification for security. Please contact our support team to request an email update.',
  },
  {
    q: 'Is my data secure?',
    a: 'Yes. All data is encrypted in transit and at rest using 256-bit SSL encryption. We follow strict data protection and privacy standards.',
  },
  {
    q: 'How do I report a suspicious transaction?',
    a: 'If you suspect unauthorised activity on your account, contact our security team immediately using the contact details below.',
  },
];

export default function SupportPage() {
  return (
    <div className="max-w-3xl space-y-7">
      <PageHeader
        icon="fa-solid fa-headset"
        title="Help & Support"
        subtitle="We're here to help. Find answers or get in touch."
        breadcrumb={[{ label: 'Support' }]}
      />

      {/* Contact cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            icon: 'fa-solid fa-envelope',
            title: 'Email Support',
            desc: 'Response within 24 hours',
            action: 'support@veltrix.com',
            href: 'mailto:support@veltrix.com',
            bg: 'bg-[#071D36]',
            iconColor: 'text-[#2687B4]',
            titleColor: 'text-white',
            descColor: 'text-white/50',
            actionColor: 'text-[#2687B4] hover:text-[#5aafe0]',
          },
          {
            icon: 'fa-solid fa-comments',
            title: 'Live Chat',
            desc: 'Coming soon',
            action: 'Start Chat',
            href: '#',
            bg: 'bg-white',
            iconColor: 'text-[#2687B4]',
            titleColor: 'text-[#071D36]',
            descColor: 'text-[#52657A]',
            actionColor: 'text-[#52657A]',
            disabled: true,
          },
          {
            icon: 'fa-solid fa-phone',
            title: 'Phone Support',
            desc: 'Mon–Fri, 9am–6pm GMT',
            action: '+44 20 0000 0000',
            href: 'tel:+442000000000',
            bg: 'bg-white',
            iconColor: 'text-[#2687B4]',
            titleColor: 'text-[#071D36]',
            descColor: 'text-[#52657A]',
            actionColor: 'text-[#2687B4] hover:text-[#1a6a9a]',
          },
        ].map((card) => (
          <div key={card.title} className={`${card.bg} rounded-2xl border border-[#e4e9f0] p-5 flex flex-col gap-3`}>
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <i className={`${card.icon} ${card.iconColor} text-lg`} />
            </div>
            <div>
              <p className={`font-semibold text-sm ${card.titleColor}`}>{card.title}</p>
              <p className={`text-xs mt-0.5 ${card.descColor}`}>{card.desc}</p>
            </div>
            {card.disabled ? (
              <span className="text-xs text-[#a0aab4] font-medium flex items-center gap-1.5">
                <i className="fa-solid fa-wrench text-[9px]" />
                Coming soon
              </span>
            ) : (
              <a href={card.href} className={`text-xs font-semibold ${card.actionColor} transition-colors`}>
                {card.action}
              </a>
            )}
          </div>
        ))}
      </div>

      {/* Live chat coming soon */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[#F0F3F8] flex items-center justify-center">
            <i className="fa-solid fa-comments text-[#2687B4]" />
          </div>
          <div>
            <h2 className="font-semibold text-[#071D36]">Live Chat</h2>
            <p className="text-xs text-[#52657A]">Real-time support from our team.</p>
          </div>
          <span className="ml-auto text-xs font-semibold bg-[#DCECF7] text-[#2687B4] px-2.5 py-1 rounded-full">
            Coming Soon
          </span>
        </div>
        <p className="text-sm text-[#52657A] leading-relaxed">
          Our live chat feature is being prepared. In the meantime, please reach out via email
          and our support team will respond within 24 hours.
        </p>
      </div>

      {/* FAQs */}
      <div className="bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#f0f3f8]">
          <h2 className="font-semibold text-[#071D36]">Frequently Asked Questions</h2>
        </div>
        <div className="divide-y divide-[#f0f3f8]">
          {FAQS.map((faq, i) => (
            <details key={i} className="group px-6 py-4 cursor-pointer">
              <summary className="flex items-center justify-between gap-3 text-sm font-semibold text-[#071D36] list-none cursor-pointer select-none">
                {faq.q}
                <i className="fa-solid fa-chevron-down text-[#52657A] text-xs flex-shrink-0 group-open:rotate-180 transition-transform" />
              </summary>
              <p className="text-sm text-[#52657A] leading-relaxed mt-3">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>

      {/* Emergency notice */}
      <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
        <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
        <span>
          <strong>Suspicious activity?</strong> If you believe your account has been compromised,
          contact us immediately at{' '}
          <a href="mailto:security@veltrix.com" className="font-semibold underline">
            security@veltrix.com
          </a>
        </span>
      </div>
    </div>
  );
}
