import PageHeader from '@/components/dashboard/PageHeader';
import ComingSoon from '@/components/dashboard/ComingSoon';

export default function WithdrawalsPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        icon="fa-solid fa-arrow-up-from-line"
        title="Withdraw Funds"
        subtitle="Withdraw funds from your VELTRIX accounts."
        breadcrumb={[{ label: 'Withdrawals' }]}
      />
      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        <ComingSoon
          icon="fa-solid fa-arrow-up-from-line"
          title="Withdrawals Coming Soon"
          description="Our withdrawal service is being configured with our authorised banking provider. You will be able to withdraw funds to your linked bank accounts securely once live."
          features={[
            'Withdraw to linked bank accounts',
            'Same-day and next-day processing',
            'Multi-currency withdrawals',
            'Secure identity verification',
          ]}
        />
      </div>
    </div>
  );
}
