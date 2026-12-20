-- Allow authorized admins to resolve a transfer after moving it to processing.
CREATE OR REPLACE FUNCTION public.review_pending_sim_transfer(
  p_transfer_id UUID, p_actor_id UUID, p_new_status TEXT, p_reason TEXT
)
RETURNS public.sim_transfers LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_transfer public.sim_transfers;
  v_previous_status TEXT;
  v_recipient_balance BIGINT;
BEGIN
  IF p_new_status NOT IN ('completed','rejected','cancelled') THEN RAISE EXCEPTION 'Invalid transfer review status.'; END IF;
  IF NULLIF(trim(p_reason), '') IS NULL THEN RAISE EXCEPTION 'A review reason is required.'; END IF;
  SELECT * INTO v_transfer FROM public.sim_transfers WHERE id = p_transfer_id FOR UPDATE;
  IF v_transfer IS NULL THEN RAISE EXCEPTION 'Transfer not found.'; END IF;
  v_previous_status := v_transfer.status;
  IF v_previous_status NOT IN ('pending','review_required','processing') THEN
    RAISE EXCEPTION 'Only pending or processing transfers can be reviewed. Current status: %', v_previous_status;
  END IF;

  IF p_new_status = 'completed' AND v_transfer.transfer_type = 'internal' THEN
    SELECT balance_minor INTO v_recipient_balance FROM public.sim_balances
      WHERE financial_account_id = v_transfer.recipient_account_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Recipient balance not found.'; END IF;
    UPDATE public.sim_balances SET balance_minor = balance_minor + v_transfer.credit_amount_minor, last_updated_at = NOW()
      WHERE financial_account_id = v_transfer.recipient_account_id;
  ELSIF p_new_status IN ('rejected','cancelled') THEN
    UPDATE public.sim_balances SET balance_minor = balance_minor + v_transfer.total_debit_minor, last_updated_at = NOW()
      WHERE financial_account_id = v_transfer.sender_account_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sender balance not found during refund.'; END IF;
  END IF;

  UPDATE public.sim_transfers SET status = p_new_status,
    pending_reviewed_at = NOW(), pending_reviewed_by = p_actor_id,
    pending_action_reason = trim(p_reason),
    rejection_reason = CASE WHEN p_new_status = 'rejected' THEN trim(p_reason) ELSE rejection_reason END,
    processed_at = CASE WHEN p_new_status = 'completed' THEN NOW() ELSE processed_at END,
    completed_at = CASE WHEN p_new_status = 'completed' THEN NOW() ELSE NULL END,
    cancelled_at = CASE WHEN p_new_status = 'cancelled' THEN NOW() ELSE cancelled_at END
    WHERE id = p_transfer_id RETURNING * INTO v_transfer;
  INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, changed_by, change_reason)
    VALUES (p_transfer_id, v_previous_status, p_new_status, p_actor_id, trim(p_reason));
  INSERT INTO public.notifications(user_id, category, title, body)
    VALUES (v_transfer.sender_user_id, 'transaction', 'Transfer status updated',
      format('%s is now %s. %s', v_transfer.reference, upper(replace(p_new_status, '_', ' ')), trim(p_reason)));
  RETURN v_transfer;
END; $$;

REVOKE ALL ON FUNCTION public.review_pending_sim_transfer(UUID,UUID,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_pending_sim_transfer(UUID,UUID,TEXT,TEXT) TO service_role;
NOTIFY pgrst, 'reload schema';
