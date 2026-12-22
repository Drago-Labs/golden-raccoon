-- Issue #468: write agent_results and source_snapshots with the parent
-- agent_runs row in one transaction.
--
-- Additive. Existing JSONB-only runs stay readable; the function and
-- columns below do not rewrite historical input_snapshot payloads.
-- Safe to run repeatedly.

begin;

-- Storage mints string ids (`run_…`). Widen the run graph so those ids
-- can be inserted into the normalised child tables.
alter table if exists agent_results drop constraint if exists agent_results_run_id_fkey;
alter table if exists source_snapshots drop constraint if exists source_snapshots_run_id_fkey;
alter table if exists source_snapshots drop constraint if exists source_snapshots_result_id_fkey;
alter table if exists recommendations drop constraint if exists recommendations_run_id_fkey;
alter table if exists watchlist_scan_runs drop constraint if exists watchlist_scan_runs_agent_run_id_fkey;

alter table if exists agent_runs alter column id drop default;
alter table if exists agent_runs alter column id type text using id::text;
alter table if exists agent_runs alter column id set default gen_random_uuid()::text;

alter table if exists agent_results alter column id drop default;
alter table if exists agent_results alter column id type text using id::text;
alter table if exists agent_results alter column id set default gen_random_uuid()::text;
alter table if exists agent_results alter column run_id type text using run_id::text;

alter table if exists source_snapshots alter column id drop default;
alter table if exists source_snapshots alter column id type text using id::text;
alter table if exists source_snapshots alter column id set default gen_random_uuid()::text;
alter table if exists source_snapshots alter column run_id type text using run_id::text;
alter table if exists source_snapshots alter column result_id type text using result_id::text;

alter table if exists recommendations alter column run_id type text using run_id::text;
alter table if exists watchlist_scan_runs alter column agent_run_id type text using agent_run_id::text;

alter table if exists agent_results
  add constraint agent_results_run_id_fkey
  foreign key (run_id) references agent_runs(id) on delete cascade;
alter table if exists source_snapshots
  add constraint source_snapshots_run_id_fkey
  foreign key (run_id) references agent_runs(id) on delete cascade;
alter table if exists source_snapshots
  add constraint source_snapshots_result_id_fkey
  foreign key (result_id) references agent_results(id) on delete cascade;
alter table if exists recommendations
  add constraint recommendations_run_id_fkey
  foreign key (run_id) references agent_runs(id) on delete set null;
alter table if exists watchlist_scan_runs
  add constraint watchlist_scan_runs_agent_run_id_fkey
  foreign key (agent_run_id) references agent_runs(id) on delete set null;

alter table if exists agent_results add column if not exists score integer;
alter table if exists agent_results add column if not exists payload jsonb not null default '{}'::jsonb;
alter table if exists agent_results add column if not exists sort_index integer not null default 0;
alter table if exists source_snapshots add column if not exists sort_index integer not null default 0;

create or replace function public.create_agent_run_with_children(
  p_run jsonb,
  p_results jsonb default '[]'::jsonb,
  p_snapshots jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
as $$
declare
  v_run_id text;
  v_result jsonb;
  v_snapshot jsonb;
begin
  if p_run is null or jsonb_typeof(p_run) <> 'object' then
    raise exception 'agent run payload must be a JSON object';
  end if;

  v_run_id := nullif(p_run->>'id', '');
  if v_run_id is null then
    raise exception 'agent run id is required';
  end if;

  insert into agent_runs (
    id,
    wallet_address,
    mode,
    input_snapshot,
    target_symbol,
    target_name,
    target_address,
    target_chain,
    target_token_data,
    status,
    recommendation,
    decision_score,
    confidence,
    summary,
    source_statuses,
    user_action,
    created_at
  ) values (
    v_run_id,
    p_run->>'wallet_address',
    p_run->>'mode',
    coalesce(p_run->'input_snapshot', '{}'::jsonb),
    p_run->>'target_symbol',
    p_run->>'target_name',
    p_run->>'target_address',
    p_run->>'target_chain',
    p_run->'target_token_data',
    p_run->>'status',
    p_run->>'recommendation',
    coalesce((p_run->>'decision_score')::integer, 0),
    coalesce((p_run->>'confidence')::numeric, 0),
    coalesce(p_run->>'summary', ''),
    coalesce(p_run->'source_statuses', '[]'::jsonb),
    coalesce(p_run->>'user_action', 'pending'),
    coalesce((p_run->>'created_at')::timestamptz, now())
  );

  for v_result in
    select value from jsonb_array_elements(coalesce(p_results, '[]'::jsonb))
  loop
    insert into agent_results (
      id,
      run_id,
      agent,
      status,
      risk_score,
      score,
      risk_level,
      verdict,
      summary,
      findings,
      sources,
      data_quality,
      confidence,
      recommended_action,
      blocking_reasons,
      missing_data,
      raw_signals,
      payload,
      sort_index,
      created_at
    ) values (
      coalesce(nullif(v_result->>'id', ''), gen_random_uuid()::text),
      v_run_id,
      v_result->>'agent',
      v_result->>'status',
      coalesce((v_result->>'risk_score')::integer, 0),
      coalesce((v_result->>'score')::integer, (v_result->>'risk_score')::integer, 0),
      v_result->>'risk_level',
      coalesce(v_result->>'verdict', ''),
      coalesce(v_result->>'summary', ''),
      coalesce(v_result->'findings', '[]'::jsonb),
      coalesce(v_result->'sources', '[]'::jsonb),
      coalesce(v_result->'data_quality', '{}'::jsonb),
      coalesce((v_result->>'confidence')::numeric, 0),
      coalesce(v_result->>'recommended_action', 'manual_review'),
      coalesce(v_result->'blocking_reasons', '[]'::jsonb),
      coalesce(v_result->'missing_data', '[]'::jsonb),
      coalesce(v_result->'raw_signals', '{}'::jsonb),
      coalesce(v_result->'payload', v_result),
      coalesce((v_result->>'sort_index')::integer, 0),
      coalesce((v_result->>'created_at')::timestamptz, now())
    );
  end loop;

  for v_snapshot in
    select value from jsonb_array_elements(coalesce(p_snapshots, '[]'::jsonb))
  loop
    insert into source_snapshots (
      id,
      run_id,
      result_id,
      agent,
      label,
      url,
      status,
      checked_at,
      latency_ms,
      reliability,
      error,
      raw,
      sort_index
    ) values (
      coalesce(nullif(v_snapshot->>'id', ''), gen_random_uuid()::text),
      v_run_id,
      nullif(v_snapshot->>'result_id', ''),
      v_snapshot->>'agent',
      v_snapshot->>'label',
      v_snapshot->>'url',
      v_snapshot->>'status',
      case
        when nullif(v_snapshot->>'checked_at', '') is null then null
        else (v_snapshot->>'checked_at')::timestamptz
      end,
      case
        when nullif(v_snapshot->>'latency_ms', '') is null then null
        else (v_snapshot->>'latency_ms')::integer
      end,
      case
        when nullif(v_snapshot->>'reliability', '') is null then null
        else (v_snapshot->>'reliability')::numeric
      end,
      v_snapshot->>'error',
      coalesce(v_snapshot->'raw', '{}'::jsonb),
      coalesce((v_snapshot->>'sort_index')::integer, 0)
    );
  end loop;

  return jsonb_build_object('id', v_run_id);
end;
$$;

commit;
