import PageHeader from '@/components/dashboard/PageHeader';
import ComingSoon from '@/components/dashboard/ComingSoon';

export default function SavingsPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        icon="fa-solid fa-piggy-bank"
        title="Savings"
        subtitle="Grow your savings with VELTRIX."
        breadcrumb={[{ label: 'Savings' }]}
      />
      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        <ComingSoon
          icon="fa-solid fa-piggy-bank"
          title="Savings Accounts Coming Soon"
          description="Our savings products are being prepared. You will be able to open dedicated savings accounts and set savings goals directly from your dashboard."
          features={[
            'Flexible and fixed-term savings accounts',
            'Competitive interest rates',
            'Multi-currency savings',
            'Automated savings rules',
            'Goal-based savings tracking',
          ]}
        />
      </div>
    </div>
  );
}
