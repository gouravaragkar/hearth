-- Joining a home now needs a real invite, and nobody can look up users by email.

-- The app no longer needs this lookup, so no client may call it.
revoke all on function public.find_user_by_email(text) from public, anon, authenticated;

-- Only the invited person can accept, once, and only for the home on the invite.
create or replace function public.add_member_to_home(p_home_id uuid, p_user_id uuid, p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() then
    raise exception 'You can only accept an invite for yourself';
  end if;

  update public.home_invites
  set status = 'approved', invitee_id = auth.uid()
  where id = p_invite_id
    and home_id = p_home_id
    and status = 'pending'
    and (invitee_id = auth.uid() or lower(invitee_email) = lower(auth.email()));

  if not found then
    raise exception 'This invite is no longer valid';
  end if;

  update public.homes
  set members = array_append(coalesce(members, '{}'), auth.uid())
  where id = p_home_id
    and not (auth.uid() = any(coalesce(members, '{}')));
end;
$$;

revoke all on function public.add_member_to_home(uuid, uuid, uuid) from public, anon;
grant execute on function public.add_member_to_home(uuid, uuid, uuid) to authenticated;

-- You can only invite people to a home you belong to.
alter policy invites_insert on public.home_invites
with check (
  auth.uid() = inviter_id
  and exists (
    select 1 from public.homes h
    where h.id = home_invites.home_id
      and (h.created_by = auth.uid() or auth.uid() = any(h.members))
  )
);

-- Direct edits can only decline or revoke. Accepting goes through the function above.
revoke update on public.home_invites from anon, authenticated;
grant update (status) on public.home_invites to authenticated;

alter policy invites_update on public.home_invites
using (
  auth.uid() = inviter_id
  or auth.uid() = invitee_id
  or lower(auth.email()) = lower(invitee_email)
)
with check (
  status = 'declined'
  and (
    auth.uid() = inviter_id
    or auth.uid() = invitee_id
    or lower(auth.email()) = lower(invitee_email)
  )
);
