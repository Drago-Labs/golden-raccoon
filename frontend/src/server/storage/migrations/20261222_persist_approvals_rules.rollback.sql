-- Roll back issue #467 persistence hardening.
--
-- Tables themselves predate this issue, so they are not dropped. This
-- only disables the RLS flags added by the forward migration. Widened
-- text ids are left in place: converting back to uuid would reject
-- rec_/approval_ rows written after the rollout.

begin;

alter table if exists recommendations disable row level security;
alter table if exists approvals disable row level security;
alter table if exists user_rules disable row level security;

commit;
