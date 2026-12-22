-- Validation for issue #467, run after the forward migration.

do $validate$
begin
  if to_regclass('public.recommendations') is null then
    raise exception 'recommendations is missing after migration';
  end if;

  if to_regclass('public.approvals') is null then
    raise exception 'approvals is missing after migration';
  end if;

  if to_regclass('public.user_rules') is null then
    raise exception 'user_rules is missing after migration';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'recommendations'
      and column_name = 'id'
      and data_type = 'text'
  ) then
    raise exception 'recommendations.id must be text so rec_ ids can persist';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'approvals'
      and column_name = 'id'
      and data_type = 'text'
  ) then
    raise exception 'approvals.id must be text so approval_ ids can persist';
  end if;

  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'recommendations' and c.relrowsecurity
  ) then
    raise exception 'recommendations RLS is not enabled';
  end if;

  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'approvals' and c.relrowsecurity
  ) then
    raise exception 'approvals RLS is not enabled';
  end if;

  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'user_rules' and c.relrowsecurity
  ) then
    raise exception 'user_rules RLS is not enabled';
  end if;

  -- Empty tables are a valid rollout state.
  perform 1 from recommendations limit 1;
  perform 1 from approvals limit 1;
  perform 1 from user_rules limit 1;
end
$validate$;
