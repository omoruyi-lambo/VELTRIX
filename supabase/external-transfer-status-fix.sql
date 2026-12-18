-- External instructions must not be presented as settled bank transfers.
CREATE OR REPLACE FUNCTION public.mark_external_transfer_unsettled()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.transfer_type = 'international' AND NEW.status = 'completed' THEN
    NEW.status := 'sent_to_intermediary';
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS sim_transfers_external_status_guard ON public.sim_transfers;
CREATE TRIGGER sim_transfers_external_status_guard
BEFORE INSERT ON public.sim_transfers
FOR EACH ROW EXECUTE FUNCTION public.mark_external_transfer_unsettled();
