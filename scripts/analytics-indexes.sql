-- ════════════════════════════════════════════════════════════════════════════
--  Indexes for the Analytics queries.
--  Postgres does NOT auto-index foreign-key columns, so joins/filters on
--  student_id / quiz_id / class_id / subject_id were doing sequential scans.
--  Safe to run in the Supabase SQL editor (tables are small; locks are brief).
--  `if not exists` → safe to re-run.
-- ════════════════════════════════════════════════════════════════════════════

create index if not exists idx_attendance_student_date
  on attendance (student_id, date);

create index if not exists idx_attendance_class_date
  on attendance (class_id, date);

create index if not exists idx_quiz_results_student
  on quiz_results (student_id);

create index if not exists idx_quiz_results_quiz
  on quiz_results (quiz_id);

create index if not exists idx_quizzes_class_subject
  on quizzes (class_id, subject_id);

create index if not exists idx_quizzes_class_scheduled
  on quizzes (class_id, scheduled_date);

create index if not exists idx_sse_student_class
  on student_subject_enrollments (student_id, class_id);

create index if not exists idx_sse_class_subject
  on student_subject_enrollments (class_id, subject_id);

create index if not exists idx_tse_teacher
  on teacher_subject_enrollments (teacher_id);

create index if not exists idx_students_class
  on students (class_id) where is_deleted = false;

analyze attendance;
analyze quiz_results;
analyze quizzes;
analyze student_subject_enrollments;
analyze teacher_subject_enrollments;
analyze students;
