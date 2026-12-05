// hooks/useStudentAnalytics.ts - DEFINITIVE TYPE FIX
import { useState, useEffect } from 'react';
import { supabase } from '@/src/lib/supabase';
import { StudentAnalytics } from '../types/analytics';
import { weeklyAttendanceTrend } from '@/src/utils/attendanceTrend';
import { monthToDateAttendanceRate } from '@/src/utils/monthToDate';

type QuizResultWithSubject = {
    percentage: number | null;
    marks_obtained: number | null;
    total_marks: number;
    created_at: string;
    quizzes: {
        title: string;
        subject_id: string;
        class_id: string;
        subjects: {
            name: string;
        };
    };
};

type SubjectQuizData = {
    subject_id: string;
    subjects: {
        name: string;
    };
};

export const useStudentAnalytics = (email: string | undefined) => {
    const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!email) {
            setLoading(false);
            return;
        }

        const fetchStudentAnalytics = async () => {
            try {
                setLoading(true);
                setError(null);

                // Find student record by email (consistent with the rest of the app)
                const { data: studentData, error: studentError } = await supabase
                    .from('students')
                    .select(`
                        id,
                        full_name,
                        class_id,
                        email,
                        classes!inner(id, name)
                    `)
                    .eq('email', email.toLowerCase().trim())
                    .eq('is_deleted', false)
                    .single();


                if (studentError) {
                    console.warn('Student error:', studentError);
                    throw new Error('Your student record could not be found. Please contact your class teacher or administrator.');
                }

                const student = studentData;

                if (!student.class_id) {
                    throw new Error('You are not assigned to any class yet. Please contact your administrator.');
                }

                // ── Windows ─────────────────────────────────────────────────
                // Attendance = MONTH-TO-DATE, weekdays only, unmarked weekdays
                // counted absent. Quiz completion & grade = ALL-TIME.

                // Attendance only needs the last ~10 weeks (8-week trend + this
                // month's rate) — not the student's whole history.
                const attSince = new Date();
                attSince.setDate(attSince.getDate() - 75);
                const attSinceStr = attSince.toISOString().slice(0, 10);

                // Fetch everything that doesn't depend on the enrolled-subjects list
                // in one round trip.
                const [
                    { data: attendanceData, error: attendanceError },
                    { data: enrollmentRows, error: enrollErr },
                    { data: classStudents, error: classStudentsError },
                    { data: allClassResults, error: rankingError },
                ] = await Promise.all([
                    supabase.from('attendance').select('status, date').eq('student_id', student.id).gte('date', attSinceStr),
                    supabase.from('student_subject_enrollments').select('subject_id').eq('student_id', student.id).eq('class_id', student.class_id).eq('is_active', true),
                    supabase.from('students').select('id').eq('class_id', student.class_id).eq('is_deleted', false),
                    supabase.from('quiz_results').select('student_id, percentage, quizzes!inner(class_id)').eq('quizzes.class_id', student.class_id).limit(20000),
                ]);

                if (attendanceError) console.warn('Attendance error:', attendanceError);
                if (enrollErr) console.warn('Enrollment error:', enrollErr);
                if (classStudentsError) console.warn('Class students error:', classStudentsError);
                if (rankingError) console.warn('Ranking error:', rankingError);

                const enrolledSubjectIds = [...new Set((enrollmentRows || []).map((r: any) => r.subject_id).filter(Boolean))];

                const attendance_trend = weeklyAttendanceTrend(attendanceData || []);
                const attendance_rate = monthToDateAttendanceRate(attendanceData || []);

                // Student's quiz results + the class's quiz list, in parallel —
                // both scoped to the subjects the student is enrolled in.
                let quizResultsQuery = supabase
                    .from('quiz_results')
                    .select(`
                        percentage,
                        marks_obtained,
                        total_marks,
                        created_at,
                        quizzes!inner(
                            title,
                            subject_id,
                            class_id,
                            subjects!inner(name)
                        )
                    `)
                    .eq('student_id', student.id)
                    .eq('quizzes.class_id', student.class_id)
                    .order('created_at', { ascending: false })
                    .limit(5000);
                let classQuizzesQuery = supabase
                    .from('quizzes')
                    .select('id, subject_id, subjects!inner(name)')
                    .eq('class_id', student.class_id)
                    .limit(5000);
                if (enrolledSubjectIds.length > 0) {
                    quizResultsQuery = quizResultsQuery.in('quizzes.subject_id', enrolledSubjectIds);
                    classQuizzesQuery = classQuizzesQuery.in('subject_id', enrolledSubjectIds);
                }
                const [
                    { data: quizResultsRaw, error: quizError },
                    { data: classQuizzesRaw, error: classQuizzesError },
                ] = await Promise.all([quizResultsQuery, classQuizzesQuery]);

                if (quizError) console.warn('Quiz results error:', quizError);
                if (classQuizzesError) console.warn('Class quizzes error:', classQuizzesError);

                // CRITICAL FIX: Cast the data properly to override TypeScript inference
                const typedQuizResults = (quizResultsRaw as any[])?.map((result: any) => ({
                    percentage: result.percentage,
                    marks_obtained: result.marks_obtained,
                    total_marks: result.total_marks,
                    created_at: result.created_at,
                    quizzes: {
                        title: result.quizzes.title,
                        subject_id: result.quizzes.subject_id,
                        class_id: result.quizzes.class_id,
                        subjects: {
                            name: result.quizzes.subjects.name
                        }
                    }
                })) || [] as QuizResultWithSubject[];

                // Calculate average grade from percentages
                const percentages = typedQuizResults.map(result => result.percentage || 0);
                const average_grade = percentages.length > 0 ?
                    Math.round(percentages.reduce((sum, percentage) => sum + percentage, 0) / percentages.length) : 0;

                // Get recent grades (last 5)
                const recent_grades = percentages.slice(0, 5);

                // Calculate improvement trend
                let improvement_trend: 'up' | 'down' | 'stable' = 'stable';
                if (recent_grades.length >= 3) {
                    const firstHalf = recent_grades.slice(0, Math.floor(recent_grades.length / 2));
                    const secondHalf = recent_grades.slice(Math.floor(recent_grades.length / 2));
                    if (firstHalf.length > 0 && secondHalf.length > 0) {
                        const firstAvg = firstHalf.reduce((sum, grade) => sum + grade, 0) / firstHalf.length;
                        const secondAvg = secondHalf.reduce((sum, grade) => sum + grade, 0) / secondHalf.length;

                        if (secondAvg > firstAvg + 5) improvement_trend = 'up';
                        else if (secondAvg < firstAvg - 5) improvement_trend = 'down';
                    }
                }

                // Quizzes assigned to this student = class quizzes in the
                // student's enrolled subjects (from the parallel fetch above).
                const classQuizzes = (classQuizzesRaw as any[]) || [];
                const total_assignments = classQuizzes.length;
                const assignments_completed = total_assignments > 0
                    ? Math.min(typedQuizResults.length, total_assignments)
                    : typedQuizResults.length;

                // Group results by subject - NOW THIS WILL WORK
                const subjectGroups: Record<string, { name: string; percentages: number[]; completed: number }> = {};

                typedQuizResults.forEach(result => {
                    // This now works because we properly cast the data structure
                    const subjectName = result.quizzes.subjects.name;
                    if (subjectName) {
                        if (!subjectGroups[subjectName]) {
                            subjectGroups[subjectName] = {
                                name: subjectName,
                                percentages: [],
                                completed: 0
                            };
                        }
                        subjectGroups[subjectName].percentages.push(result.percentage || 0);
                        subjectGroups[subjectName].completed += 1;
                    }
                });

                // Total quizzes per subject (reuse the class-quiz list fetched above)
                const subjectQuizzes: SubjectQuizData[] = classQuizzes.map((quiz: any) => ({
                    subject_id: quiz.subject_id,
                    subjects: { name: quiz.subjects?.name },
                }));

                const subjectTotals: Record<string, number> = {};
                subjectQuizzes.forEach((quiz) => {
                    const subjectName = quiz.subjects.name;
                    if (subjectName) {
                        subjectTotals[subjectName] = (subjectTotals[subjectName] || 0) + 1;
                    }
                });

                const subjects = Object.keys(subjectGroups).map(subjectName => ({
                    name: subjectName,
                    grade: subjectGroups[subjectName].percentages.length > 0 ?
                        Math.round(subjectGroups[subjectName].percentages.reduce((sum, p) => sum + p, 0) / subjectGroups[subjectName].percentages.length) : 0,
                    assignments_completed: subjectGroups[subjectName].completed,
                    total_assignments: subjectTotals[subjectName] || 0
                }));

                const total_students = classStudents?.length || 0;

                // ── Student ranking within the class (from the batch fetch above) ──
                const studentAverages: Record<string, number[]> = {};
                (allClassResults || []).forEach((result: any) => {
                    if (!studentAverages[result.student_id]) {
                        studentAverages[result.student_id] = [];
                    }
                    studentAverages[result.student_id].push(result.percentage || 0);
                });

                const rankings = Object.entries(studentAverages)
                    .map(([id, percentages]) => ({
                        student_id: id,
                        average: percentages.reduce((sum, p) => sum + p, 0) / percentages.length
                    }))
                    .sort((a, b) => b.average - a.average);

                const rank_in_class = rankings.findIndex(r => r.student_id === student.id) + 1 || 1;

                const analyticsResult: StudentAnalytics = {
                    attendance_rate,
                    average_grade,
                    assignments_completed,
                    total_assignments,
                    rank_in_class,
                    total_students,
                    improvement_trend,
                    recent_grades,
                    attendance_trend,
                    subjects
                };

                setAnalytics(analyticsResult);

            } catch (err) {
                console.warn('Error fetching student analytics:', err);
                setError(err instanceof Error ? err.message : 'Unable to load your performance data. Please check your internet connection and try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchStudentAnalytics();
    }, [email]);

    return { analytics, loading, error };
};