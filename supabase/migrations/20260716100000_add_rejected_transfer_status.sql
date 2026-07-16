-- Add terminal rejection states in a separate migration so PostgreSQL can
-- safely use the new enum values in subsequent schema changes.

alter type public.transfer_status
  add value if not exists 'rejected';

alter type public.transfer_event_type
  add value if not exists 'transfer_rejected';
