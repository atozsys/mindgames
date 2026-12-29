-- ============================================================
-- Audit fixes. Each one closes something a signed-in player could do by calling the
-- database directly instead of using the site.
-- ============================================================

-- 1. Friend requests: only through the functions. Direct writes let a player forge a
--    friendship with anyone, skip the daily limit, and delete a block placed on them.
drop policy if exists "Send friend requests" on public.friendships;
drop policy if exists "Addressee answers a request" on public.friendships;
drop policy if exists "Either side removes a friendship" on public.friendships;
revoke insert, update, delete on public.friendships from anon, authenticated;

-- 2. Computer games may only name the player who saves them, and never count for ratings.
drop policy if exists "Users create their own AI games" on public.games;
create policy "Users create their own AI games" on public.games for insert with check (
  auth.uid() = created_by and opponent_type = 'ai' and not coalesce(rated, false)
  and (white_id is null or white_id = auth.uid()) and (black_id is null or black_id = auth.uid()));
drop policy if exists "Users update their own AI games" on public.games;
create policy "Users update their own AI games" on public.games for update
  using (auth.uid() = created_by and opponent_type = 'ai')
  with check (auth.uid() = created_by and opponent_type = 'ai' and not coalesce(rated, false)
    and (white_id is null or white_id = auth.uid()) and (black_id is null or black_id = auth.uid()));

-- 3. Saves: replacing a slot is always allowed (it failed once all 20 were used), and one
--    account cannot fill the database by inventing game names.
create or replace function public.game_saves_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from game_saves where user_id = new.user_id and game_key = new.game_key and slot = new.slot) then return new; end if;
  if (select count(*) from game_saves where user_id = new.user_id and game_key = new.game_key) >= 20 then
    raise exception 'A game can keep at most 20 save slots.';
  end if;
  if (select count(*) from game_saves where user_id = new.user_id) >= 200 then
    raise exception 'This account has too many saves.';
  end if;
  return new;
end;
$$;

-- 4. Reports: only opponents from a real game count towards the automatic hold. Before,
--    three accounts that never played someone could hide that person from the leaderboards.
create or replace function public.report_player(p_user uuid, p_game uuid, p_reason text, p_details text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if p_user = uid then raise exception 'You cannot report yourself'; end if;
  if (select count(*) from reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many reports today';
  end if;
  if p_game is not null and not exists (select 1 from games where id = p_game and uid in (white_id, black_id) and p_user in (white_id, black_id)) then
    raise exception 'You can only report opponents from your own games';
  end if;
  insert into reports (reporter_id, reported_id, game_id, reason, details)
  values (uid, p_user, p_game, p_reason, nullif(trim(p_details), ''))
  on conflict do nothing;
  -- Several independent engine reports put the account on hold (hidden from
  -- leaderboards, no rated tournaments) until a moderator reviews it.
  if p_reason = 'engine' and (select count(distinct reporter_id) from reports
      where reported_id = p_user and reason = 'engine' and status = 'open' and game_id is not null and created_at > now() - interval '30 days') >= 3 then
    update profiles set fair_play_hold = true where id = p_user;
  end if;
end;
$$;

-- 5. "Magnus" and "magnus" are the same name: profiles are looked up without regard to case.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
begin
  -- Keep the username only if it is valid and free; otherwise leave it null.
  if wanted is not null
     and (wanted !~ '^[A-Za-z0-9_]{3,20}$'
          or exists (select 1 from public.profiles where lower(username) = lower(wanted))) then
    wanted := null;
  end if;
  insert into public.profiles (id, username, avatar_url)
  values (new.id, wanted, new.raw_user_meta_data ->> 'avatar_url');
  return new;
end;
$$;
do $$
begin
  if exists (select 1 from public.profiles where username is not null group by lower(username) having count(*) > 1) then
    raise warning 'Some usernames differ only in capitals. Rename one of each pair, then run this file again.';
  else
    create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));
  end if;
end;
$$;

-- 6. Slambook was on the site for a short time and is gone. Remove what it stored.
drop function if exists public.slam_book(uuid, text), public.slam_books(), public.slam_answer(uuid, text, text),
  public.slam_react(uuid, text, text), public.slam_ask(uuid, text), public.slam_reply(uuid, uuid, text), public.slam_check(uuid);
drop table if exists public.slam_answers, public.slam_questions;
delete from public.game_saves where game_key = 'slambook';
delete from public.game_scores where game_key = 'slambook';
delete from public.play_time where game_key = 'slambook';
