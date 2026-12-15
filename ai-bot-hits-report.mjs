// AI·검색 로봇 방문 기록(053_ai_bot_hits) 읽기 전용 보고. 아무것도 쓰지 않는다.
// 실행: NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-bot-hits-report.mjs [일수=14]
const { pg } = await import('file:///D:/dev/LIV_homepage/image-migration/scripts/lib.mjs');
const days = Number(process.argv[2] ?? 14);
const c = await pg();
try {
  const { rows: byBot } = await c.query(
    `select bot, sum(hits)::int as hits, count(distinct path)::int as paths, min(day)::text as first_day, max(day)::text as last_day
       from public.ai_bot_hits where day >= (now() at time zone 'Asia/Seoul')::date - $1::int
      group by bot order by hits desc`,
    [days],
  );
  console.log(`최근 ${days}일 — 로봇별`);
  console.table(byBot);

  const { rows: byPath } = await c.query(
    `select path, sum(hits)::int as hits, string_agg(distinct bot, ', ' order by bot) as bots
       from public.ai_bot_hits where day >= (now() at time zone 'Asia/Seoul')::date - $1::int
      group by path order by hits desc limit 30`,
    [days],
  );
  console.log(`최근 ${days}일 — 많이 받아 간 경로 30개`);
  console.table(byPath);

  const { rows: recent } = await c.query(
    `select day::text, bot, path, hits from public.ai_bot_hits order by day desc, hits desc limit 20`,
  );
  console.log('가장 최근 줄 20개');
  console.table(recent);
} catch (e) {
  console.error(e.code === '42P01' ? '표가 아직 없다 — 053 이 운영 DB 에 적용되지 않았다.' : e.message);
  process.exitCode = 1;
} finally {
  await c.end();
}
