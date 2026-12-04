import PageHeader from '@/components/dashboard/PageHeader';
import ComingSoon from '@/components/dashboard/ComingSoon';

export default function InvestmentsPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader
        icon="fa-solid fa-chart-line"
        title="Investment Marketplace"
        subtitle="Explore investment opportunities available through VELTRIX."
        breadcrumb={[{ label: 'Investments' }]}
      />

      {/* Disclaimer */}
      <div className="mb-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
        <span>
          <strong>Investment risk notice:</strong> The value of investments can go down as well as up.
          Past performance is not a reliable indicator of future results. VELTRIX does not provide
          financial advice. Please seek independent professional advice before investing.
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        <ComingSoon
          icon="fa-solid fa-chart-line"
          title="Investment Marketplace Coming Soon"
          description="Our investment platform is being configured with authorised investment providers. You will be able to explore opportunities, buy shares and track your portfolio once live."
          features={[
            'Access to global stock markets',
            'Buy and sell shares in real time',
            'Portfolio tracking and analytics',
            'Investment history and reporting',
            'Diversified investment options',
          ]}
        />
      </div>
    </div>
  );
}
