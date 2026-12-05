-- ============================================================================
-- seed-analytics-cleanup.sql
-- Removes everything scripts/seed-analytics-demo.sql created.
-- Paste into the Supabase SQL editor and Run.
-- ============================================================================

delete from quiz_results
 where quiz_id in (select id from quizzes where description = 'seed-analytics-demo');

delete from quizzes
 where description = 'seed-analytics-demo';

delete from attendance
 where arrival_time = time '06:06:06';

drop function if exists _seed_rand(text);

select
  (select count(*) from quizzes where description = 'seed-analytics-demo')  as quizzes_left,
  (select count(*) from attendance where arrival_time = time '06:06:06')    as attendance_left;
