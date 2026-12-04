'use client';

import { useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';

const FILTERS = ['All', 'Completed', 'Pending', 'Failed'];

export default function TransactionsPage() {
  const [activeFilter, setActiveFilter] = useState('All');

  return (
    <div className="max-w-5xl space-y-7">
      <PageHeader
        icon="fa-solid fa-list-ul"
        title="Transactions"
        subtitle="View your complete transaction history."
        breadcrumb={[{ label: 'Transactions' }]}
      />

      {/* Info notice */}
      <div className="flex items-start gap-3 bg-[#DCECF7] border border-[#b8d8ef] rounded-xl p-4 text-sm text-[#1a5a82]">
        <i className="fa-solid fa-circle-info mt-0.5 flex-shrink-0" />
        <span>
          Transaction records are sourced directly from your authorised banking provider.
          No transaction data will appear until your account is fully active and connected.
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f0]">
        {/* Filter tabs */}
        <div className="flex items-center gap-1 p-2 border-b border-[#f0f3f8] overflow-x-auto scrollbar-hide">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setActiveFilter(f)}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeFilter === f
                  ? 'bg-[#071D36] text-white'
                  : 'text-[#52657A] hover:bg-[#F0F3F8] hover:text-[#071D36]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Empty state */}
        <EmptyState
          icon="fa-solid fa-receipt"
          title="No transactions found"
          description="Your transaction history will appear here once your VELTRIX accounts are active and connected to our banking provider."
          actionHref="/dashboard/support"
          actionLabel="Contact Support"
        />
      </div>
    </div>
  );
}
