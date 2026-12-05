// Shared helper: turn raw attendance rows into a weekly present-rate series
// for the last N weeks (oldest → newest), matching the bucketing the teacher
// analytics hook already uses.
export interface AttendanceRow {
    status: string | null;
    date: string | null;
}

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

export const weeklyAttendanceTrend = (rows: AttendanceRow[], weeks = 8): number[] => {
    const now = Date.now();
    const buckets = Array.from({ length: weeks }, () => ({ total: 0, present: 0 }));

    rows.forEach((r) => {
        if (!r.date) return;
        const t = new Date(r.date).getTime();
        if (Number.isNaN(t)) return;
        const weeksAgo = Math.floor((now - t) / MS_PER_WEEK);
        const idx = weeks - 1 - weeksAgo;
        if (idx < 0 || idx >= weeks) return;
        buckets[idx].total++;
        if (r.status === 'present') buckets[idx].present++;
    });

    return buckets.map((b) => (b.total > 0 ? Math.round((b.present / b.total) * 100) : 0));
};
