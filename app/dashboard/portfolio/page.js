import PageHeader from '@/components/dashboard/PageHeader';
import ComingSoon from '@/components/dashboard/ComingSoon';

export default function PortfolioPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader
        icon="fa-solid fa-briefcase"
        title="My Portfolio"
        subtitle="Track your investment holdings and performance."
        breadcrumb={[{ label: 'Investments', href: '/dashboard/investments' }, { label: 'My Portfolio' }]}
      />
      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        <ComingSoon
          icon="fa-solid fa-briefcase"
          title="Portfolio Tracking Coming Soon"
          description="Your investment portfolio will be displayed here once you have made investments through VELTRIX and our investment provider connection is live."
          features={[
            'Real-time portfolio value',
            'Individual holding performance',
            'Asset allocation breakdown',
            'Investment history and returns',
          ]}
        />
      </div>
    </div>
  );
}
