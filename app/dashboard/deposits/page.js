import PageHeader from '@/components/dashboard/PageHeader';
import ComingSoon from '@/components/dashboard/ComingSoon';

export default function DepositsPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        icon="fa-solid fa-arrow-down-to-line"
        title="Deposit Funds"
        subtitle="Add funds to your VELTRIX accounts."
        breadcrumb={[{ label: 'Deposits' }]}
      />
      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        <ComingSoon
          icon="fa-solid fa-arrow-down-to-line"
          title="Deposits Coming Soon"
          description="Our deposit service is being configured with our authorised banking provider. You will be able to fund your accounts securely once this is live."
          features={[
            'Bank transfer deposits',
            'Debit and credit card funding',
            'Multi-currency deposits',
            'Instant deposit confirmations',
          ]}
        />
      </div>
    </div>
  );
}
