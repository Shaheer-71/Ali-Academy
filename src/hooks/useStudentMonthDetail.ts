// hooks/useStudentMonthDetail.ts
// Everything a teacher needs about ONE student for ONE month: every
// attendance record, every quiz assigned that month (with the student's
// result, if any), and every diary assignment due that month (class-wide
// or targeted at the student). Powers the Analytics → class → student screen.
import { useState, useEffect } from 'react';
import { supabase } from '@/src/lib/supabase';
import { monthDateStr } from '@/src/utils/monthToDate';

export interface MonthAttendanceRecord {
    date: string;   // YYYY-MM-DD
    status: string;  // 'present' | 'absent' | 'late' | 'leave' | …
}

export interface MonthQuiz {
    id: string;
    title: string;
    subject: string;
    date: string | null;          // scheduled_date (fallbacks to created_at)
    totalMarks: number | null;
    result: { percentage: number | null; marks: number | null } | null;
}

export interface MonthAssignment {
    id: string;
    title: string;
    subject: string;
    dueDate: string | null;   // YYYY-MM-DD
    personal: boolean;        // true = targeted at this student, false = class-wide
}

export interface StudentMonthDetail {
    attendance: MonthAttendanceRecord[]; // marked records only, oldest → newest
    quizzes: MonthQuiz[];                 // assigned in the month, oldest → newest
    assignments: MonthAssignment[];       // due in the month, by due date
}

const EMPTY: StudentMonthDetail = { attendance: [], quizzes: [], assignments: [] };

export const useStudentMonthDetail = (
    studentId: string | null,
    classId: string | null,
    year: number,
    monthIndex: number,
) => {
    const [data, setData] = useState<StudentMonthDetail>(EMPTY);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!studentId || !classId) {
            setData(EMPTY);
            return;
        }

        let cancelled = false;
        setLoading(true);

        const run = async () => {
            const startStr = monthDateStr(year, monthIndex);
            const nextStr = monthDateStr(monthIndex === 11 ? year + 1 : year, (monthIndex + 1) % 12);

            try {
                const [
                    { data: attendanceRows, error: attErr },
                    { data: enrollmentRows, error: enrollErr },
                    { data: quizRows, error: quizErr },
                    { data: resultRows, error: resErr },
                    { data: personalAssignmentRows, error: personalAssignErr },
                    { data: classAssignmentRows, error: classAssignErr },
                ] = await Promise.all([
                    supabase
                        .from('attendance')
                        .select('date, status')
                        .eq('student_id', studentId)
                        .eq('class_id', classId)
                        .gte('date', startStr)
                        .lt('date', nextStr)
                        .order('date', { ascending: true }),
                    supabase
                        .from('student_subject_enrollments')
                        .select('subject_id')
                        .eq('student_id', studentId)
                        .eq('class_id', classId)
                        .eq('is_active', true),
                    supabase
                        .from('quizzes')
                        .select('id, title, subject_id, scheduled_date, created_at, total_marks, subjects!inner(name)')
                        .eq('class_id', classId)
                        .gte('scheduled_date', startStr)
                        .lt('scheduled_date', nextStr),
                    supabase
                        .from('quiz_results')
                        .select('quiz_id, percentage, marks_obtained')
                        .eq('student_id', studentId),
                    supabase
                        .from('diary_assignments')
                        .select('id, title, due_date, subjects(name)')
                        .contains('student_ids', [studentId])
                        .eq('is_deleted', false)
                        .gte('due_date', startStr)
                        .lt('due_date', nextStr),
                    supabase
                        .from('diary_assignments')
                        .select('id, title, due_date, subjects(name)')
                        .eq('class_id', classId)
                        .is('student_id', null)
                        .eq('is_deleted', false)
                        .filter('student_ids', 'eq', '{}')
                        .gte('due_date', startStr)
                        .lt('due_date', nextStr),
                ]);

                if (attErr) console.warn('useStudentMonthDetail attendance error:', attErr);
                if (enrollErr) console.warn('useStudentMonthDetail enrollment error:', enrollErr);
                if (quizErr) console.warn('useStudentMonthDetail quiz error:', quizErr);
                if (resErr) console.warn('useStudentMonthDetail result error:', resErr);
                if (personalAssignErr) console.warn('useStudentMonthDetail personal assignment error:', personalAssignErr);
                if (classAssignErr) console.warn('useStudentMonthDetail class assignment error:', classAssignErr);

                const enrolled = new Set(
                    (enrollmentRows || []).map((r: any) => r.subject_id).filter(Boolean),
                );
                const resultByQuiz = new Map<string, { percentage: number | null; marks: number | null }>();
                (resultRows || []).forEach((r: any) => {
                    resultByQuiz.set(r.quiz_id, { percentage: r.percentage, marks: r.marks_obtained });
                });

                const quizzes: MonthQuiz[] = (quizRows || [])
                    .filter((q: any) => enrolled.size === 0 || enrolled.has(q.subject_id))
                    .map((q: any) => ({
                        id: q.id,
                        title: q.title || 'Untitled quiz',
                        subject: q.subjects?.name || '—',
                        date: q.scheduled_date || (q.created_at ? String(q.created_at).slice(0, 10) : null),
                        totalMarks: q.total_marks ?? null,
                        result: resultByQuiz.get(q.id) ?? null,
                    }))
                    .sort((a: MonthQuiz, b: MonthQuiz) => (a.date || '').localeCompare(b.date || ''));

                const attendance: MonthAttendanceRecord[] = (attendanceRows || []).map((r: any) => ({
                    date: String(r.date).slice(0, 10),
                    status: r.status || 'absent',
                }));

                const seenAssignment = new Set<string>();
                const assignments: MonthAssignment[] = [
                    ...(personalAssignmentRows || []).map((a: any) => ({ row: a, personal: true })),
                    ...(classAssignmentRows || []).map((a: any) => ({ row: a, personal: false })),
                ]
                    .filter(({ row }) => {
                        if (seenAssignment.has(row.id)) return false;
                        seenAssignment.add(row.id);
                        return true;
                    })
                    .map(({ row, personal }) => ({
                        id: row.id,
                        title: row.title || 'Untitled assignment',
                        subject: row.subjects?.name || '—',
                        dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
                        personal,
                    }))
                    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

                if (!cancelled) setData({ attendance, quizzes, assignments });
            } catch (err) {
                console.warn('useStudentMonthDetail error:', err);
                if (!cancelled) setData(EMPTY);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        run();
        return () => { cancelled = true; };
    }, [studentId, classId, year, monthIndex]);

    return { data, loading };
};
