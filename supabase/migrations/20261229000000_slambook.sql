-- ============================================================
-- Slambook: two friends answer the same pages. An answer stays on the server, unseen,
-- until the other person has answered that page too.
-- The tables have no policies on purpose: everything goes through the functions below,
-- so a sealed answer can never be read from the browser.
-- ============================================================
create table if not exists public.slam_answers (
  author_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  page text not null check (page ~ '^[a-z0-9]{1,12}\.[a-z0-9]{1,20}$'),
  answer text, -- null: erased
  react text check (char_length(react) <= 8), -- put on this answer by the friend
  updated_at timestamptz not null default now(),
  primary key (author_id, friend_id, page),
  check (author_id <> friend_id)
);
create table if not exists public.slam_questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 200),
  answer text check (char_length(answer) between 1 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (author_id <> friend_id)
);
create index if not exists slam_answers_friend_idx on public.slam_answers (friend_id, author_id);
create index if not exists slam_questions_pair_idx on public.slam_questions (author_id, friend_id);
create index if not exists slam_questions_friend_idx on public.slam_questions (friend_id, author_id);
alter table public.slam_answers enable row level security;
alter table public.slam_questions enable row level security;
revoke all on public.slam_answers, public.slam_questions from anon, authenticated;

-- Only accepted friends share a book.
create or replace function public.slam_check(p_friend uuid)
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (
    select 1 from friendships f where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.addressee_id = p_friend) or (f.requester_id = p_friend and f.addressee_id = auth.uid()))
  ) then raise exception 'You need to be friends to share a slambook'; end if;
  return auth.uid();
end;
$$;

-- One book. Returns null when nothing changed since p_version.
create or replace function public.slam_book(p_friend uuid, p_version text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := slam_check(p_friend);
  v text;
begin
  select count(*) || ':' || coalesce(sum(extract(epoch from x.updated_at)), 0) into v from (
    select updated_at from slam_answers where (author_id = uid and friend_id = p_friend) or (author_id = p_friend and friend_id = uid)
    union all
    select updated_at from slam_questions where (author_id = uid and friend_id = p_friend) or (author_id = p_friend and friend_id = uid)
  ) x;
  if v = p_version then return null; end if;
  return jsonb_build_object(
    'version', v,
    'pages', coalesce((
      select jsonb_object_agg(coalesce(m.page, t.page), jsonb_strip_nulls(jsonb_build_object(
        'mine', m.answer,
        'ready', case when t.answer is not null then true end,
        'theirs', case when m.answer is not null then t.answer end,
        'react', case when m.answer is not null then t.react end,
        'got', case when t.answer is not null then m.react end)))
      from (select * from slam_answers where author_id = uid and friend_id = p_friend and answer is not null) m
      full join (select * from slam_answers where author_id = p_friend and friend_id = uid and answer is not null) t on t.page = m.page
    ), '{}'::jsonb),
    'asks', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.author_id = uid, 'q', q.question, 'a', q.answer) order by q.created_at desc)
      from slam_questions q where (q.author_id = uid and q.friend_id = p_friend) or (q.author_id = p_friend and q.friend_id = uid)
    ), '[]'::jsonb));
end;
$$;

-- Counts for the list of friends.
create or replace function public.slam_books()
returns table (friend_id uuid, turn int, waiting int, opened int)
language sql stable security definer set search_path = public as $$
  with fr as (
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as id
    from friendships f where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id)
  ), p as (
    select fr.id, a.page, bool_or(a.author_id = auth.uid()) as mine, bool_or(a.author_id = fr.id) as theirs
    from fr join slam_answers a on a.answer is not null
      and ((a.author_id = auth.uid() and a.friend_id = fr.id) or (a.author_id = fr.id and a.friend_id = auth.uid()))
    group by fr.id, a.page
  )
  select fr.id,
    (select count(*) from p where p.id = fr.id and p.theirs and not p.mine)::int
      + (select count(*) from slam_questions q where q.author_id = fr.id and q.friend_id = auth.uid() and q.answer is null)::int,
    (select count(*) from p where p.id = fr.id and p.mine and not p.theirs)::int,
    (select count(*) from p where p.id = fr.id and p.mine and p.theirs)::int
  from fr;
$$;

-- Write, change or (with null) erase my answer to a page.
create or replace function public.slam_answer(p_friend uuid, p_page text, p_answer text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := slam_check(p_friend);
begin
  p_answer := nullif(btrim(p_answer), '');
  if char_length(p_answer) > 600 and (char_length(p_answer) > 60000 or p_answer !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$') then
    raise exception 'That answer is too long';
  end if;
  if p_answer is null then
    update slam_answers set answer = null, react = null, updated_at = clock_timestamp() where author_id = uid and friend_id = p_friend and page = p_page;
    return;
  end if;
  if (select count(*) from slam_answers where author_id = uid and friend_id = p_friend and page <> p_page) >= 300 then raise exception 'This book is full'; end if;
  insert into slam_answers (author_id, friend_id, page, answer, updated_at) values (uid, p_friend, p_page, p_answer, clock_timestamp())
  on conflict (author_id, friend_id, page) do update set answer = excluded.answer, updated_at = excluded.updated_at;
end;
$$;

-- React to the friend's answer, once the page is open. Null takes it back.
create or replace function public.slam_react(p_friend uuid, p_page text, p_react text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := slam_check(p_friend);
begin
  update slam_answers t set react = nullif(p_react, ''), updated_at = clock_timestamp()
  where t.author_id = p_friend and t.friend_id = uid and t.page = p_page and t.answer is not null
    and exists (select 1 from slam_answers m where m.author_id = uid and m.friend_id = p_friend and m.page = p_page and m.answer is not null);
end;
$$;

create or replace function public.slam_ask(p_friend uuid, p_question text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := slam_check(p_friend);
begin
  if (select count(*) from slam_questions where author_id = uid and friend_id = p_friend) >= 100 then raise exception 'That is a lot of questions. The book is full'; end if;
  insert into slam_questions (author_id, friend_id, question) values (uid, p_friend, btrim(p_question));
end;
$$;

create or replace function public.slam_reply(p_friend uuid, p_id uuid, p_answer text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := slam_check(p_friend);
begin
  update slam_questions set answer = btrim(p_answer), updated_at = clock_timestamp() where id = p_id and friend_id = uid and author_id = p_friend;
end;
$$;

revoke execute on function public.slam_check(uuid) from public, anon, authenticated;
revoke execute on function public.slam_book(uuid, text), public.slam_books(), public.slam_answer(uuid, text, text),
  public.slam_react(uuid, text, text), public.slam_ask(uuid, text), public.slam_reply(uuid, uuid, text) from public, anon;
grant execute on function public.slam_book(uuid, text), public.slam_books(), public.slam_answer(uuid, text, text),
  public.slam_react(uuid, text, text), public.slam_ask(uuid, text), public.slam_reply(uuid, uuid, text) to authenticated;
