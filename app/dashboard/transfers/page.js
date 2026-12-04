import PageHeader from '@/components/dashboard/PageHeader';
import ComingSoon from '@/components/dashboard/ComingSoon';

export default function TransfersPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        icon="fa-solid fa-arrow-right-arrow-left"
        title="Transfers"
        subtitle="Send money domestically and internationally."
        breadcrumb={[{ label: 'Transfers' }]}
      />
      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        <ComingSoon
          icon="fa-solid fa-arrow-right-arrow-left"
          title="Transfers Coming Soon"
          description="Our secure money transfer service is being prepared. You will be able to send funds locally and internationally directly from your dashboard."
          features={[
            'Send to any bank account worldwide',
            'Real-time and scheduled transfers',
            'Multi-currency support (USD, GBP, EUR, CAD)',
            'Competitive exchange rates',
            'Instant transfer confirmations',
          ]}
        />
      </div>
    </div>
  );
}
