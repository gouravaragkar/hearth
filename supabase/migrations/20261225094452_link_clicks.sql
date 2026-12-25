-- Click counts for short links such as /jobagent. No visitor data is stored.
create table public.link_clicks (
  id bigint generated always as identity primary key,
  link text not null,
  clicked_at timestamptz not null default now(),
  is_bot boolean not null default false
);

alter table public.link_clicks enable row level security;
revoke all on public.link_clicks from anon, authenticated;

-- The only way in from the website: add one click for a known link.
create function public.record_link_click(p_link text, p_is_bot boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.link_clicks (link, is_bot)
  select p_link, coalesce(p_is_bot, false)
  where p_link in ('jobagent');
$$;

revoke all on function public.record_link_click(text, boolean) from public;
grant execute on function public.record_link_click(text, boolean) to anon;

-- Open this in the Supabase Table Editor to see the count.
create view public.link_click_totals
with (security_invoker = true) as
select
  link,
  count(*) filter (where not is_bot) as clicks,
  count(*) filter (where is_bot) as bot_visits,
  max(clicked_at) filter (where not is_bot) at time zone 'Australia/Sydney' as last_click_sydney
from public.link_clicks
group by link;

revoke all on public.link_click_totals from anon, authenticated;
