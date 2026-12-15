-- AI·검색 로봇이 어느 페이지를 받아 갔는지 날짜별로 센다(방문자 정보는 담지 않는다: 로봇 이름 · 경로 · 횟수뿐).
-- 미들웨어(src/middleware.ts)가 User-Agent 로 로봇을 가려 log_ai_bot_hit 을 부른다. 읽기는 서비스 키로만.
-- 재실행해도 안전하다(if not exists · create or replace).

create table if not exists public.ai_bot_hits (
  day date not null default (now() at time zone 'Asia/Seoul')::date,
  bot text not null,
  path text not null,
  hits integer not null default 1,
  primary key (day, bot, path)
);

alter table public.ai_bot_hits enable row level security; -- 정책 없음: 서비스 키와 아래 함수만 쓴다

create or replace function public.log_ai_bot_hit(p_bot text, p_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'Asia/Seoul')::date;
begin
  -- 공개 키로 부를 수 있는 함수라 받는 값을 좁힌다: 아는 로봇 이름, 사이트 경로 꼴, 길이 제한
  if p_bot is null or p_path is null then
    return;
  end if;
  if p_bot not in (
    'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot',
    'Perplexity-User', 'PerplexityBot', 'Google-Extended', 'Googlebot', 'Bingbot', 'Yeti',
    'Applebot', 'meta-externalagent', 'Amazonbot'
  ) then
    return;
  end if;
  if length(p_path) > 200 or left(p_path, 1) <> '/' then
    return;
  end if;
  -- 하루에 쌓이는 줄 수에 상한을 둔다(없는 경로를 지어내 표를 불리는 호출 대비). 이미 있는 줄의 횟수는 계속 센다.
  if (select count(*) from public.ai_bot_hits where day = v_day) >= 5000
     and not exists (select 1 from public.ai_bot_hits where day = v_day and bot = p_bot and path = p_path) then
    return;
  end if;
  insert into public.ai_bot_hits (day, bot, path) values (v_day, p_bot, p_path)
  on conflict (day, bot, path) do update set hits = public.ai_bot_hits.hits + 1;
end
$$;

revoke all on function public.log_ai_bot_hit(text, text) from public;
grant execute on function public.log_ai_bot_hit(text, text) to anon;
