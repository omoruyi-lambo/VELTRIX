const STATUS_PRESENTATIONS = {
  pending: {
    heading: 'Transfer Pending', icon: 'fa-clock', tone: 'amber',
    message: 'Your transfer has been submitted and is awaiting processing.',
  },
  processing: {
    heading: 'Processing your transfer', icon: 'fa-spinner', tone: 'blue',
    message: "We're completing your transfer. Please wait.",
  },
  compliance_review: {
    heading: 'Transfer Processing', icon: 'fa-spinner', tone: 'blue',
    message: 'Your transfer is currently being processed.',
  },
  sent_to_intermediary: {
    heading: 'Transfer Processing', icon: 'fa-spinner', tone: 'blue',
    message: 'Your transfer has been submitted for processing.',
  },
  received_by_destination: {
    heading: 'Transfer Processing', icon: 'fa-spinner', tone: 'blue',
    message: 'Your transfer is being processed by the destination network.',
  },
  completed: {
    heading: 'Transfer completed successfully', icon: 'fa-circle-check', tone: 'green',
    message: 'This simulated transfer completed inside SORELO. No external bank payment was sent or settled.',
  },
  failed: {
    heading: 'Transfer Failed', icon: 'fa-circle-xmark', tone: 'red',
    message: "We couldn't complete your transfer.",
  },
  rejected: {
    heading: 'Transfer Rejected', icon: 'fa-triangle-exclamation', tone: 'red',
    message: 'Your transfer request was reviewed but could not be approved.',
  },
  cancelled: {
    heading: 'Transfer Cancelled', icon: 'fa-ban', tone: 'slate',
    message: 'This transfer has been cancelled.',
  },
};

export function getTransferStatusPresentation(status) {
  return STATUS_PRESENTATIONS[status] || {
    heading: 'Transfer Processing', icon: 'fa-spinner', tone: 'blue',
    message: 'Your transfer is currently being processed.',
  };
}

export function isSuccessfulTransfer(status) {
  return status === 'completed';
}
