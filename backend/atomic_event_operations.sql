-- Run once in the Supabase SQL Editor. These functions use the existing tables
-- and columns only. The event row lock serializes registration and capacity edits.
-- Update/delete require the acting organizer's user id and reject anyone other
-- than the event's organizer_id. The Flask backend should connect with a
-- server-side secret/service-role key so these invoker-security functions can
-- write past row-level security.
create or replace function public.register_for_event(p_user_id uuid, p_event_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e public.events%rowtype;
  u public.users%rowtype;
  current_count bigint;
  r public.registrations%rowtype;
begin
  select * into e from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found', 'message', 'Event not found.');
  end if;
  select * into u from public.users where id = p_user_id;
  if not found or lower(coalesce(u.role, '')) not in ('student', 'attendee') then
    return jsonb_build_object('ok', false, 'code', 'invalid_user', 'message', 'Only student profiles can register.');
  end if;
  if lower(coalesce(e.status, '')) in ('closed', 'cancelled', 'canceled') then
    return jsonb_build_object('ok', false, 'code', 'closed', 'message', 'This event is closed.');
  end if;
  if exists (select 1 from public.registrations where user_id = p_user_id and event_id = p_event_id) then
    return jsonb_build_object('ok', false, 'code', 'duplicate', 'message', 'You are already registered for this event.');
  end if;
  select count(*) into current_count from public.registrations where event_id = p_event_id;
  if e.capacity is null or current_count >= e.capacity then
    return jsonb_build_object('ok', false, 'code', 'full', 'message', 'This event has no seats available.');
  end if;
  insert into public.registrations(user_id, event_id) values (p_user_id, p_event_id) returning * into r;
  return jsonb_build_object('ok', true, 'registration', to_jsonb(r));
end;
$$;

create or replace function public.deregister_from_event(p_user_id uuid, p_event_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e public.events%rowtype;
  r public.registrations%rowtype;
begin
  select * into e from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Event not found.');
  end if;
  delete from public.registrations where user_id = p_user_id and event_id = p_event_id returning * into r;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Registration not found.');
  end if;
  return jsonb_build_object('ok', true, 'registration', to_jsonb(r));
end;
$$;

drop function if exists public.update_event_safely(uuid, text, integer, text);

create or replace function public.update_event_safely(
  p_event_id uuid,
  p_organizer_id uuid,
  p_title text default null,
  p_capacity integer default null,
  p_status text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e public.events%rowtype;
  current_count bigint;
begin
  select * into e from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found', 'message', 'Event not found.');
  end if;
  if p_organizer_id is null or e.organizer_id is distinct from p_organizer_id then
    return jsonb_build_object('ok', false, 'code', 'forbidden', 'message', 'Only the organizer who created this event can edit it.');
  end if;
  if p_capacity is not null then
    if p_capacity < 0 then
      return jsonb_build_object('ok', false, 'code', 'invalid_capacity', 'message', 'Capacity cannot be negative.');
    end if;
    select count(*) into current_count from public.registrations where event_id = p_event_id;
    if p_capacity < current_count then
      return jsonb_build_object('ok', false, 'code', 'capacity_below_applicants', 'message', 'Capacity cannot be lower than the current registration count.');
    end if;
  end if;
  update public.events set
    title = coalesce(p_title, title),
    capacity = coalesce(p_capacity, capacity),
    status = coalesce(p_status, status)
  where id = p_event_id returning * into e;
  return jsonb_build_object('ok', true, 'event', to_jsonb(e));
end;
$$;

drop function if exists public.delete_event_safely(uuid);

create or replace function public.delete_event_safely(
  p_event_id uuid,
  p_organizer_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  e public.events%rowtype;
begin
  select * into e from public.events where id = p_event_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found', 'message', 'Event not found.');
  end if;
  if p_organizer_id is null or e.organizer_id is distinct from p_organizer_id then
    return jsonb_build_object('ok', false, 'code', 'forbidden', 'message', 'Only the organizer who created this event can delete it.');
  end if;
  delete from public.registrations where event_id = p_event_id;
  delete from public.events where id = p_event_id;
  return jsonb_build_object('ok', true, 'event', to_jsonb(e));
end;
$$;

revoke all on function public.register_for_event(uuid, uuid) from public;
revoke all on function public.deregister_from_event(uuid, uuid) from public;
revoke all on function public.update_event_safely(uuid, uuid, text, integer, text) from public;
revoke all on function public.delete_event_safely(uuid, uuid) from public;
grant execute on function public.register_for_event(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.deregister_from_event(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.update_event_safely(uuid, uuid, text, integer, text) to anon, authenticated, service_role;
grant execute on function public.delete_event_safely(uuid, uuid) to anon, authenticated, service_role;
