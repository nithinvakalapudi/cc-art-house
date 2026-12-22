create function public.consume_custom_art_submission_limit()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select case when auth.uid() is null then false
    else public.consume_submission_rate_limit(
      pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('custom-art:' || auth.uid()::text, 'UTF8')), 'hex')
    )
  end;
$$;
revoke all on function public.consume_custom_art_submission_limit() from public, anon, authenticated;
grant execute on function public.consume_custom_art_submission_limit() to authenticated;

