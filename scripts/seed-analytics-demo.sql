-- ════════════════════════════════════════════════════════════════════════════
--  ANALYTICS DEMO SEED
--  Every enrolled student, ~12 months of history.
--    • quizzes  : 2 per (class, subject) per month, only for TAUGHT subjects
--                 (teacher_subject_enrollments)
--    • results  : only for students ENROLLED in that subject
--                 (student_subject_enrollments), ~88% attempt rate
--    • attendance : every weekday, present / late / absent per student
--
--  Deterministic (values from hashtext) → re-running inserts nothing new.
--  Tagged for cleanup:
--    quizzes / quiz_results  ->  quizzes.description = 'seed-analytics-demo'
--    attendance              ->  attendance.arrival_time = '06:06:06'
--
--  Paste the whole file into the Supabase SQL editor and Run.
-- ════════════════════════════════════════════════════════════════════════════
set statement_timeout to '300s';

-- deterministic pseudo-random in [0, 1) from any text key
create or replace function _seed_rand(key text) returns numeric
language sql immutable as
$$ select (hashtext(key) & 2147483647)::numeric / 2147483648.0 $$;


-- 1) QUIZZES  — 2 per taught (class, subject) per month --------------------
insert into quizzes
  (title, description, subject_id, class_id, scheduled_date,
   duration_minutes, total_marks, passing_marks, quiz_type, status, instructions, created_by)
select
  to_char(m.month, 'Mon YYYY') || ' - ' || sub.name || ' - Quiz ' || k::text,
  'seed-analytics-demo',
  tse.subject_id,
  tse.class_id,
  (m.month::date + (k * 11 - 1)),
  30, 20, 8, 'quiz', 'completed', '',
  tse.teacher_id
from (
  select distinct on (class_id, subject_id) class_id, subject_id, teacher_id
  from teacher_subject_enrollments
  where coalesce(is_active, true)
  order by class_id, subject_id, teacher_id
) tse
join subjects sub on sub.id = tse.subject_id
cross join generate_series(
  date_trunc('month', now()) - interval '11 months',
  date_trunc('month', now()),
  interval '1 month'
) as m(month)
cross join generate_series(1, 2) as k
where exists (select 1 from students s
              where s.class_id = tse.class_id and coalesce(s.is_deleted, false) = false)
  and not exists (
    select 1 from quizzes q
    where q.description = 'seed-analytics-demo'
      and q.class_id = tse.class_id and q.subject_id = tse.subject_id
      and q.scheduled_date = (m.month::date + (k * 11 - 1))
  );


-- 2) QUIZ RESULTS  — enrolled students only, ~88% attempt -----------------
--    (percentage & grade are generated columns → do NOT insert them)
insert into quiz_results
  (quiz_id, student_id, marks_obtained, total_marks,
   is_checked, submission_status, marked_by, marked_at)
select
  q.id, enr.student_id,
  round(p.pct / 100.0 * q.total_marks)::int,
  q.total_marks,
  true, 'submitted', q.created_by, q.scheduled_date::timestamptz
from quizzes q
join lateral (
  select distinct sse.student_id
  from student_subject_enrollments sse
  where sse.class_id = q.class_id
    and sse.subject_id = q.subject_id
    and coalesce(sse.is_active, true)
) enr on true
join students s on s.id = enr.student_id and coalesce(s.is_deleted, false) = false
cross join lateral (
  select round(
    greatest(3, least(100,
        40 + _seed_rand('abl:' || enr.student_id::text) * 55
      + (_seed_rand('q:' || enr.student_id::text || ':' || q.id::text) * 40 - 20)
    )), 1) as pct
) p
where q.description = 'seed-analytics-demo'
  and _seed_rand('take:' || enr.student_id::text || ':' || q.id::text) < 0.88
  and not exists (select 1 from quiz_results r
                  where r.quiz_id = q.id and r.student_id = enr.student_id);


-- 3) ATTENDANCE — PRESENT ----------------------------------------------
insert into attendance (student_id, class_id, date, arrival_time, status, marked_by)
select s.id, s.class_id, t.d::date, time '06:06:06', 'present',
       coalesce((select teacher_id from teacher_subject_enrollments where class_id = s.class_id limit 1),
                (select id from profiles where role in ('teacher','superadmin') limit 1))
from students s
cross join generate_series(date_trunc('month', now()) - interval '11 months', now(), interval '1 day') as t(d)
cross join lateral (
  select _seed_rand('att:' || s.id::text || ':' || t.d::date::text)   as rr,
         0.60 + _seed_rand('rate:' || s.id::text) * 0.38              as rate
) x
where coalesce(s.is_deleted, false) = false
  and extract(isodow from t.d) between 1 and 5
  and x.rr < x.rate
  and not exists (select 1 from attendance a where a.student_id = s.id and a.date = t.d::date);


-- 4) ATTENDANCE — LATE -----------------------------------------------
insert into attendance (student_id, class_id, date, arrival_time, status, late_minutes, marked_by)
select s.id, s.class_id, t.d::date, time '06:06:06', 'late',
       5 + (_seed_rand('lm:' || s.id::text || ':' || t.d::date::text) * 20)::int,
       coalesce((select teacher_id from teacher_subject_enrollments where class_id = s.class_id limit 1),
                (select id from profiles where role in ('teacher','superadmin') limit 1))
from students s
cross join generate_series(date_trunc('month', now()) - interval '11 months', now(), interval '1 day') as t(d)
cross join lateral (
  select _seed_rand('att:' || s.id::text || ':' || t.d::date::text)   as rr,
         0.60 + _seed_rand('rate:' || s.id::text) * 0.38              as rate
) x
where coalesce(s.is_deleted, false) = false
  and extract(isodow from t.d) between 1 and 5
  and x.rr >= x.rate
  and x.rr <  x.rate + (1 - x.rate) * 0.40
  and not exists (select 1 from attendance a where a.student_id = s.id and a.date = t.d::date);


-- 5) ATTENDANCE — ABSENT -------------------------------------------
insert into attendance (student_id, class_id, date, arrival_time, status, marked_by)
select s.id, s.class_id, t.d::date, time '06:06:06', 'absent',
       coalesce((select teacher_id from teacher_subject_enrollments where class_id = s.class_id limit 1),
                (select id from profiles where role in ('teacher','superadmin') limit 1))
from students s
cross join generate_series(date_trunc('month', now()) - interval '11 months', now(), interval '1 day') as t(d)
cross join lateral (
  select _seed_rand('att:' || s.id::text || ':' || t.d::date::text)   as rr,
         0.60 + _seed_rand('rate:' || s.id::text) * 0.38              as rate
) x
where coalesce(s.is_deleted, false) = false
  and extract(isodow from t.d) between 1 and 5
  and x.rr >= x.rate + (1 - x.rate) * 0.40
  and not exists (select 1 from attendance a where a.student_id = s.id and a.date = t.d::date);


-- summary -----------------------------------------------------------------
select
  (select count(*) from quizzes where description = 'seed-analytics-demo')            as quizzes,
  (select count(*) from quiz_results r join quizzes q on q.id = r.quiz_id
     where q.description = 'seed-analytics-demo')                                     as results,
  (select count(*) from attendance where arrival_time = time '06:06:06')             as attendance_rows;
