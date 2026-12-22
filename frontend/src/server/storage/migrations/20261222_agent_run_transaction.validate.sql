-- Validation for issue #468, run after the forward migration.

do $validate$
begin
  if to_regclass('public.agent_runs') is null then
    raise exception 'agent_runs is missing after migration';
  end if;

  if to_regclass('public.agent_results') is null then
    raise exception 'agent_results is missing after migration';
  end if;

  if to_regclass('public.source_snapshots') is null then
    raise exception 'source_snapshots is missing after migration';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'agent_runs'
      and column_name = 'id'
      and data_type = 'text'
  ) then
    raise exception 'agent_runs.id must be text so run_ ids can persist';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'agent_results'
      and column_name = 'payload'
  ) then
    raise exception 'agent_results.payload is missing';
  end if;

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'create_agent_run_with_children'
  ) then
    raise exception 'create_agent_run_with_children is missing';
  end if;

  -- Existing JSONB-only rows remain a valid readable state.
  perform 1 from agent_runs limit 1;
end
$validate$;
