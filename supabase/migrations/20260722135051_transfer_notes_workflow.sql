alter type public.transfer_event_type
add value if not exists 'transfer_note_updated';

alter table public.transfers
drop constraint if exists transfers_notes_length_check;

alter table public.transfers
add constraint transfers_notes_length_check
check (notes is null or char_length(notes) <= 2000)
not valid;

alter table public.transfers
validate constraint transfers_notes_length_check;;
