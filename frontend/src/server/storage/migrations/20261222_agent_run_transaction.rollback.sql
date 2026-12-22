-- Roll back issue #468 transactional agent-run writes.
--
-- Historical agent_runs rows and their JSONB payloads are left in place.
-- Normalised child rows written after the rollout stay queryable; this
-- only drops the RPC used for atomic inserts. Widened text ids are not
-- converted back to uuid because run_ rows would no longer fit.

begin;

drop function if exists public.create_agent_run_with_children(jsonb, jsonb, jsonb);

commit;
