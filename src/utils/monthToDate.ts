// Month attendance helpers.
//
// Policy (agreed with product):
//  • Attendance % denominator = the number of WEEKDAYS (Mon–Fri) in the
//    selected month, up to today (so the current month is month-to-date and
//    past months use every weekday of that month). Weekends are ignored.
//  • Any counted weekday without a `present` record for the student is an
//    absence — whether the class skipped marking or marked them absent.
//  • Holidays cannot be detected, so they count against attendance.

const isWeekday = (d: Date): boolean => {
    const day = d.getDay(); // 0 = Sun … 6 = Sat
    return day !== 0 && day !== 6;
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** First day of the current calendar month, local time, at 00:00. */
export const monthStart = (now: Date = new Date()): Date =>
    new Date(now.getFullYear(), now.getMonth(), 1);

/** `YYYY-MM-DD` for the 1st of the current month (for `.gte('date', …)`). */
export const monthStartDateStr = (now: Date = new Date()): string =>
    `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-01`;

/** `YYYY-MM-DD` for the 1st of an arbitrary month. */
export const monthDateStr = (year: number, monthIndex: number): string =>
    `${year}-${pad2(monthIndex + 1)}-01`;

/**
 * Weekdays (Mon–Fri) in a month, counted from the 1st through whichever comes
 * first: today, or the last day of that month.
 */
export const weekdaysInMonthSoFar = (year: number, monthIndex: number, now: Date = new Date()): number => {
    const start = new Date(year, monthIndex, 1);
    const lastOfMonth = new Date(year, monthIndex + 1, 0);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = today < lastOfMonth ? today : lastOfMonth;
    if (end < start) return 0; // month is entirely in the future

    let count = 0;
    const cursor = new Date(start);
    while (cursor <= end) {
        if (isWeekday(cursor)) count++;
        cursor.setDate(cursor.getDate() + 1);
    }
    return count;
};

/** Count of weekdays from the 1st of THIS month through today, inclusive. */
export const weekdaysElapsedThisMonth = (now: Date = new Date()): number =>
    weekdaysInMonthSoFar(now.getFullYear(), now.getMonth(), now);

/**
 * Attendance rate for one student in a given month.
 * Present counted weekdays ÷ counted weekdays (see policy above).
 */
export const monthAttendanceRate = (
    rows: { status: string | null; date: string | null }[],
    year: number,
    monthIndex: number,
    now: Date = new Date(),
): number => {
    const denom = weekdaysInMonthSoFar(year, monthIndex, now);
    if (denom === 0) return 0;

    const startStr = monthDateStr(year, monthIndex);
    const nextMonthStart = new Date(year, monthIndex + 1, 1);
    const present = new Set<string>();

    rows.forEach((r) => {
        if (r.status !== 'present' || !r.date) return;
        const day = String(r.date).slice(0, 10);
        if (day < startStr) return;
        const parsed = new Date(day + 'T00:00:00');
        if (Number.isNaN(parsed.getTime()) || parsed >= nextMonthStart) return;
        if (!isWeekday(parsed) || parsed > now) return;
        present.add(day);
    });

    return Math.min(100, Math.round((present.size / denom) * 100));
};

/** Month-to-date attendance rate for the current calendar month. */
export const monthToDateAttendanceRate = (
    rows: { status: string | null; date: string | null }[],
    now: Date = new Date(),
): number => monthAttendanceRate(rows, now.getFullYear(), now.getMonth(), now);
