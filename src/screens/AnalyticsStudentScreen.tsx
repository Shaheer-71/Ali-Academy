// screens/AnalyticsStudentScreen.tsx
// Analytics → class → student. Teacher picks a month (dropdown) and sees
// that student's month at a glance: headline figures, then Attendance,
// Quizzes and Assignments as an accordion (one section open at a time,
// Attendance open by default). The page scrolls with the open section.
//
// Attendance % rule: weekdays in the month up to today, any un-present
// weekday counted absent.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ChevronDown, ChevronUp, Check } from 'lucide-react-native';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useStudentMonthDetail } from '@/src/hooks/useStudentMonthDetail';
import { AnalyticsDetailLayout } from '@/src/components/analytics/AnalyticsDetailLayout';
import { SkeletonBox } from '@/src/components/common/Skeleton';
import { RingProgress, StatBar, gradeColor, gradeLetter, analyticsCardShadow } from '@/src/components/analytics/charts';
import { monthAttendanceRate, weekdaysInMonthSoFar } from '@/src/utils/monthToDate';
import { modalForm } from '@/src/styles/creationModalStyles';
import { TextSizes } from '@/src/styles/TextSizes';
import type { StudentPerformance } from '@/src/types/analytics';

// Springy-but-settled expand/collapse for the accordion sections.
// Longer duration = a slower, more relaxed open/close.
const OPEN_SPRING = { dampingRatio: 0.68, duration: 780 } as const;

const BODY_PADDING = 20;
// Quiz / assignment lists show ~5 rows, then scroll inside the card.
const LIST_MAX_ROWS = 5;
const LIST_MAX_HEIGHT = 244;
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
// Small enough that 6 week-rows always clear the fold on any phone.
const SMALL_SCREEN = Dimensions.get('window').height < 720;
const CELL = Math.min(SMALL_SCREEN ? 28 : 32, Math.floor((Dimensions.get('window').width - BODY_PADDING * 2 - 24) / 7) - 3);

type Params = { student: StudentPerformance; classId: string };
const pad2 = (n: number) => String(n).padStart(2, '0');
// Uniform header stat: "done / total", or a dash when there's nothing to count.
const frac = (n: number, d: number) => (d > 0 ? `${n}/${d}` : '—');
const fmtDue = (d: string | null) => {
    if (!d) return 'No date';
    const [, m, day] = d.split('-').map(Number);
    return `${day} ${MONTHS_LONG[m - 1]?.slice(0, 3) ?? ''}`.trim();
};

type DayKind = 'present' | 'late' | 'leave' | 'absent' | 'unmarked' | 'off';

function CollapsibleSection({
    title,
    meta,
    open,
    onToggle,
    colors,
    children,
}: {
    title: string;
    meta: string;
    open: boolean;
    onToggle: () => void;
    colors: any;
    children: React.ReactNode;
}) {
    // The body is always rendered, absolutely positioned so it keeps its
    // natural height no matter what the clip height is — that keeps onLayout
    // reliable. `anim` springs 0↔1 on the UI thread; height = anim * measured.
    const measuredH = useSharedValue(0);
    const anim = useSharedValue(open ? 1 : 0);
    const didMount = React.useRef(false);

    useEffect(() => {
        if (didMount.current) {
            anim.value = withSpring(open ? 1 : 0, OPEN_SPRING);
        } else {
            anim.value = open ? 1 : 0; // no animation for the initial state
            didMount.current = true;
        }
    }, [open, anim]);

    const bodyStyle = useAnimatedStyle(() => ({
        height: Math.max(0, anim.value) * measuredH.value,
    }));

    const chevronStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${Math.max(0, Math.min(1, anim.value)) * 180}deg` }],
    }));

    return (
        <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }, analyticsCardShadow]}>
            <TouchableOpacity activeOpacity={0.6} style={styles.cardHead} onPress={onToggle}>
                <View style={styles.cardHeadLeft}>
                    <View style={[styles.accent, { backgroundColor: colors.primary }]} />
                    <Text allowFontScaling={false} style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
                </View>
                <View style={styles.cardHeadRight}>
                    <View style={[styles.metaPill, { backgroundColor: colors.border }]}>
                        <Text allowFontScaling={false} numberOfLines={1} style={[styles.cardMeta, { color: colors.textSecondary }]}>{meta}</Text>
                    </View>
                    <View style={[styles.chevronWrap, { backgroundColor: colors.border }]}>
                        <Reanimated.View style={chevronStyle}>
                            <ChevronDown size={15} color={colors.textSecondary} />
                        </Reanimated.View>
                    </View>
                </View>
            </TouchableOpacity>

            <Reanimated.View style={[styles.bodyClip, bodyStyle]}>
                <View
                    style={styles.bodyMeasure}
                    onLayout={e => { measuredH.value = e.nativeEvent.layout.height; }}
                >
                    <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />
                    <View style={styles.cardBody}>{children}</View>
                </View>
            </Reanimated.View>
        </View>
    );
}

// A row list that caps at ~5 items, then scrolls inside the card.
function ScrollableList({ count, children }: { count: number; children: React.ReactNode }) {
    if (count <= LIST_MAX_ROWS) return <View>{children}</View>;
    return (
        <ScrollView style={styles.scrollList} nestedScrollEnabled showsVerticalScrollIndicator>
            {children}
        </ScrollView>
    );
}

export default function AnalyticsStudentScreen() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const { student, classId } = (useRoute().params ?? {}) as Params;

    const months = useMemo(() => {
        const out: { year: number; monthIndex: number }[] = [];
        const d = new Date();
        for (let i = 0; i < 12; i++) {
            out.push({ year: d.getFullYear(), monthIndex: d.getMonth() });
            d.setMonth(d.getMonth() - 1);
        }
        return out;
    }, []);
    const [selIdx, setSelIdx] = useState(0);
    const [pickerOpen, setPickerOpen] = useState(false);
    // Accordion — one card open at a time; attendance starts open.
    const [openCard, setOpenCard] = useState<'attendance' | 'quizzes' | 'assignments' | null>('attendance');
    const toggleCard = (c: 'attendance' | 'quizzes' | 'assignments') =>
        setOpenCard(prev => (prev === c ? null : c));
    const attendanceOpen = openCard === 'attendance';
    const quizzesOpen = openCard === 'quizzes';
    const assignmentsOpen = openCard === 'assignments';
    const sel = months[selIdx];
    const monthLabel = (m: { year: number; monthIndex: number }) => `${MONTHS_LONG[m.monthIndex]} ${m.year}`;

    const { data, loading } = useStudentMonthDetail(student?.id ?? null, classId ?? null, sel.year, sel.monthIndex);

    // ── Figures ────────────────────────────────────────────────────
    const attendanceRate = monthAttendanceRate(data.attendance.map(r => ({ status: r.status, date: r.date })), sel.year, sel.monthIndex);
    const weekdays = weekdaysInMonthSoFar(sel.year, sel.monthIndex);
    const presentCount = data.attendance.filter(r => r.status.toLowerCase() === 'present').length;

    const assigned = data.quizzes.length;
    const done = data.quizzes.filter(q => q.result != null).length;
    const completion = assigned > 0 ? Math.round((done / assigned) * 100) : 0;
    const scored = data.quizzes.map(q => q.result?.percentage).filter((p): p is number => typeof p === 'number');
    const monthGrade = scored.length > 0 ? Math.round(scored.reduce((s, v) => s + v, 0) / scored.length) : 0;
    const gc = gradeColor(monthGrade, isDark);

    const assignmentCount = data.assignments.length;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const overdueCount = data.assignments.filter(a => a.dueDate != null && a.dueDate < todayStr).length;

    // ── Calendar grid ──────────────────────────────────────────────
    const weeks = useMemo(() => {
        const statusBy = new Map(data.attendance.map(r => [r.date, r.status.toLowerCase()]));
        const first = new Date(sel.year, sel.monthIndex, 1);
        const daysInMonth = new Date(sel.year, sel.monthIndex + 1, 0).getDate();
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
        const cells: ({ day: number; kind: DayKind; today: boolean } | null)[] = [];
        for (let i = 0; i < first.getDay(); i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${sel.year}-${pad2(sel.monthIndex + 1)}-${pad2(d)}`;
            const dow = new Date(sel.year, sel.monthIndex, d).getDay();
            const weekend = dow === 0 || dow === 6;
            const marked = statusBy.get(dateStr);
            let kind: DayKind;
            if (marked === 'present') kind = 'present';
            else if (marked === 'late') kind = 'late';
            else if (marked === 'leave' || marked === 'excused') kind = 'leave';
            else if (marked) kind = 'absent';
            else if (weekend || dateStr > todayStr) kind = 'off';
            else kind = 'unmarked';
            cells.push({ day: d, kind, today: dateStr === todayStr });
        }
        while (cells.length % 7 !== 0) cells.push(null);
        const out: (typeof cells)[] = [];
        for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
        return out;
    }, [data.attendance, sel.year, sel.monthIndex]);

    const cellStyle = (kind: DayKind) => {
        switch (kind) {
            case 'present': return { bg: colors.secondary, fg: '#0A2233', bd: 'transparent' };
            case 'late': return { bg: colors.primary, fg: '#FFFFFF', bd: 'transparent' };
            case 'leave': return { bg: `${colors.primary}22`, fg: colors.primary, bd: 'transparent' };
            case 'absent': return { bg: `${colors.textSecondary}26`, fg: colors.textSecondary, bd: 'transparent' };
            case 'unmarked': return { bg: 'transparent', fg: colors.textSecondary, bd: `${colors.textSecondary}55` };
            default: return { bg: 'transparent', fg: colors.border, bd: 'transparent' };
        }
    };

    const cardBase = { backgroundColor: colors.cardBackground, borderColor: colors.border };
    const legend = [
        { key: 'p', fill: colors.secondary, text: 'Present' },
        { key: 'a', fill: `${colors.textSecondary}55`, text: 'Absent' },
        { key: 'n', fill: 'transparent', text: 'Not marked' },
    ];

    return (
        <AnalyticsDetailLayout
            title={student?.full_name ?? 'Student'}
            subtitle={student ? `Roll ${student.roll_number} · ${student.class_name}` : undefined}
            onBack={() => navigation.goBack()}
        >
            <ScrollView
                style={styles.page}
                contentContainerStyle={styles.pageContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                    {/* Month dropdown */}
                    <View style={styles.pickerWrap}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            style={[modalForm.pickerRow, styles.picker, { backgroundColor: colors.cardBackground, borderColor: pickerOpen ? colors.primary : colors.border }]}
                            onPress={() => setPickerOpen(o => !o)}
                        >
                            <Text allowFontScaling={false} style={[modalForm.pickerValue, { color: colors.text, fontFamily: 'Inter-SemiBold' }]}>{monthLabel(sel)}</Text>
                            {pickerOpen ? <ChevronUp size={18} color={colors.textSecondary} /> : <ChevronDown size={18} color={colors.textSecondary} />}
                        </TouchableOpacity>
                        {pickerOpen && (
                            <View style={[modalForm.dropdown, styles.dropdown, { borderColor: colors.border, backgroundColor: colors.cardBackground }]}>
                                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 300 }}>
                                    {months.map((m, i) => (
                                        <TouchableOpacity
                                            key={`${m.year}-${m.monthIndex}`}
                                            style={[modalForm.dropdownOption, { borderBottomColor: colors.border, backgroundColor: i === selIdx ? colors.primary + '18' : 'transparent' }]}
                                            onPress={() => { setSelIdx(i); setPickerOpen(false); }}
                                        >
                                            <Text allowFontScaling={false} style={[modalForm.dropdownOptionText, { color: colors.text }]}>{monthLabel(m)}</Text>
                                            {i === selIdx && <Check size={16} color={colors.primary} />}
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}
                    </View>

                    {/* Summary */}
                    <View style={[styles.summaryCard, cardBase, analyticsCardShadow]}>
                        <RingProgress size={76} strokeWidth={8} progress={monthGrade} color={gc} trackColor={colors.border}>
                            <View style={styles.ringCenter}>
                                <Text allowFontScaling={false} style={[styles.ringValue, { color: colors.text }]}>{scored.length > 0 ? `${monthGrade}%` : '—'}</Text>
                                <Text allowFontScaling={false} style={[styles.ringLabel, { color: scored.length > 0 ? gc : colors.textSecondary }]}>{scored.length > 0 ? gradeLetter(monthGrade) : 'N/A'}</Text>
                            </View>
                        </RingProgress>
                        <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.summaryMetrics}>
                            <StatBar label="Attendance" value={`${attendanceRate}%`} percent={attendanceRate}
                                color={colors.secondary} trackColor={`${colors.secondary}26`} labelColor={colors.textSecondary} valueColor={colors.text} />
                            <StatBar label="Quizzes done" value={`${done}/${assigned}`} percent={completion}
                                color={colors.primary} trackColor={`${colors.primary}22`} labelColor={colors.textSecondary} valueColor={colors.text} />
                        </View>
                    </View>

                    {/* Attendance calendar (collapsible) */}
                    <CollapsibleSection
                        title="Attendance"
                        meta={frac(presentCount, weekdays)}
                        open={attendanceOpen}
                        onToggle={() => toggleCard('attendance')}
                        colors={colors}
                    >
                        {loading ? (
                            <SkeletonBox height={CELL * 6 + 44} borderRadius={12} />
                        ) : (
                            <>
                                <View style={styles.grid}>
                                    {DOW.map((d, i) => (
                                        <Text key={i} allowFontScaling={false} style={[styles.dow, { color: colors.textSecondary, width: CELL }]}>{d}</Text>
                                    ))}
                                </View>
                                {weeks.map((week, wi) => (
                                    <View key={wi} style={styles.grid}>
                                        {week.map((c, ci) => {
                                            if (!c) return <View key={ci} style={{ width: CELL, height: CELL }} />;
                                            const s = cellStyle(c.kind);
                                            return (
                                                <View key={ci} style={[styles.cell, { width: CELL, height: CELL, backgroundColor: s.bg, borderColor: c.today ? colors.primary : s.bd, borderWidth: c.today ? 1.5 : (s.bd === 'transparent' ? 0 : 1) }]}>
                                                    <Text allowFontScaling={false} style={[styles.cellText, { color: s.fg }]}>{c.day}</Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                ))}
                                <View style={styles.legend}>
                                    {legend.map((x) => (
                                        <View key={x.key} style={styles.legendItem}>
                                            <View style={[styles.legendDot, { backgroundColor: x.fill, borderColor: `${colors.textSecondary}55`, borderWidth: 1 }]} />
                                            <Text allowFontScaling={false} style={[styles.legendText, { color: colors.textSecondary }]}>{x.text}</Text>
                                        </View>
                                    ))}
                                </View>
                            </>
                        )}
                    </CollapsibleSection>

                    {/* Quizzes (collapsible) */}
                    <CollapsibleSection
                        title="Quizzes"
                        meta={frac(done, assigned)}
                        open={quizzesOpen}
                        onToggle={() => toggleCard('quizzes')}
                        colors={colors}
                    >
                        {loading ? (
                            <SkeletonBox height={64} borderRadius={12} />
                        ) : data.quizzes.length === 0 ? (
                            <Text allowFontScaling={false} style={[styles.empty, { color: colors.textSecondary }]}>No quizzes assigned this month.</Text>
                        ) : (
                            <ScrollableList count={data.quizzes.length}>
                                {data.quizzes.map((q, i) => {
                                    const pct = q.result?.percentage;
                                    const hasPct = typeof pct === 'number';
                                    const qc = hasPct ? gradeColor(pct as number, isDark) : colors.textSecondary;
                                    const label = q.result == null ? 'Pending' : hasPct ? `${Math.round(pct as number)}%` : 'Done';
                                    return (
                                        <View key={q.id} style={[styles.qRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                                            <View style={{ flex: 1, paddingRight: 10 }}>
                                                <Text allowFontScaling={false} numberOfLines={1} style={[styles.qTitle, { color: colors.text }]}>{q.title}</Text>
                                                {!!q.subject && (
                                                    <Text allowFontScaling={false} numberOfLines={1} style={[styles.qSub, { color: colors.textSecondary }]}>{q.subject}</Text>
                                                )}
                                            </View>
                                            <View style={[styles.qChip, { backgroundColor: `${qc}1F` }]}>
                                                <Text allowFontScaling={false} style={[styles.qChipText, { color: qc }]}>{label}</Text>
                                            </View>
                                        </View>
                                    );
                                })}
                            </ScrollableList>
                        )}
                    </CollapsibleSection>

                    {/* Assignments (collapsible) */}
                    <CollapsibleSection
                        title="Assignments"
                        meta={frac(assignmentCount - overdueCount, assignmentCount)}
                        open={assignmentsOpen}
                        onToggle={() => toggleCard('assignments')}
                        colors={colors}
                    >
                        {loading ? (
                            <SkeletonBox height={64} borderRadius={12} />
                        ) : data.assignments.length === 0 ? (
                            <Text allowFontScaling={false} style={[styles.empty, { color: colors.textSecondary }]}>No assignments due this month.</Text>
                        ) : (
                            <ScrollableList count={data.assignments.length}>
                                {data.assignments.map((a, i) => {
                                    const overdue = a.dueDate != null && a.dueDate < todayStr;
                                    const ac = overdue ? gradeColor(30, isDark) : colors.textSecondary;
                                    return (
                                        <View key={a.id} style={[styles.qRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                                            <View style={{ flex: 1, paddingRight: 10 }}>
                                                <Text allowFontScaling={false} numberOfLines={1} style={[styles.qTitle, { color: colors.text }]}>{a.title}</Text>
                                                <Text allowFontScaling={false} numberOfLines={1} style={[styles.qSub, { color: colors.textSecondary }]}>
                                                    {a.subject}{a.personal ? ' · for this student' : ''}
                                                </Text>
                                            </View>
                                            <View style={[styles.qChip, { backgroundColor: `${ac}1F` }]}>
                                                <Text allowFontScaling={false} style={[styles.qChipText, { color: ac }]}>{fmtDue(a.dueDate)}</Text>
                                            </View>
                                        </View>
                                    );
                                })}
                            </ScrollableList>
                        )}
                    </CollapsibleSection>
            </ScrollView>
        </AnalyticsDetailLayout>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, paddingHorizontal: BODY_PADDING },
    pageContent: { paddingTop: 14, paddingBottom: 24 },
    pickerWrap: { zIndex: 10, marginBottom: 12 },
    picker: { height: 44 },
    dropdown: { position: 'absolute', top: 48, left: 0, right: 0, zIndex: 20, elevation: 8 },
    // summary
    summaryCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: 14, gap: 14, marginBottom: 12 },
    ringCenter: { alignItems: 'center' },
    ringValue: { fontSize: 17, fontFamily: 'Inter-Bold', letterSpacing: -0.4 },
    ringLabel: { fontSize: TextSizes.tiny, fontFamily: 'Inter-Bold', letterSpacing: 0.5, marginTop: 1 },
    summaryDivider: { width: 1, alignSelf: 'stretch', marginVertical: 2 },
    summaryMetrics: { flex: 1, gap: 11 },
    // collapsible section cards
    card: { borderRadius: 18, borderWidth: 1, padding: 14, marginBottom: 12 },
    cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    cardHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 0 },
    cardHeadRight: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
    cardTitle: { fontSize: TextSizes.header + 1, fontFamily: 'Inter-Bold', letterSpacing: -0.2 },
    cardMeta: { fontSize: TextSizes.tiny + 1, fontFamily: 'Inter-SemiBold', letterSpacing: 0.2 },
    accent: { width: 3, height: 14, borderRadius: 2 },
    metaPill: { minWidth: 34, height: 22, paddingHorizontal: 8, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    chevronWrap: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    bodyClip: { overflow: 'hidden' },
    bodyMeasure: { position: 'absolute', left: 0, right: 0, top: 0 },
    scrollList: { maxHeight: LIST_MAX_HEIGHT },
    cardDivider: { height: StyleSheet.hairlineWidth, marginTop: 12, marginBottom: 12 },
    cardBody: { paddingBottom: 2 },
    // calendar
    grid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
    dow: { textAlign: 'center', fontSize: TextSizes.tiny, fontFamily: 'Inter-SemiBold' },
    cell: { borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    cellText: { fontSize: TextSizes.tiny, fontFamily: 'Inter-SemiBold' },
    legend: { flexDirection: 'row', gap: 14, marginTop: 8 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendDot: { width: 9, height: 9, borderRadius: 3 },
    legendText: { fontSize: TextSizes.tiny, fontFamily: 'Inter-Medium' },
    // quiz rows
    qRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 9, gap: 10 },
    qTitle: { fontSize: TextSizes.medium, fontFamily: 'Inter-SemiBold' },
    qSub: { fontSize: TextSizes.tiny + 1, fontFamily: 'Inter-Regular', marginTop: 2 },
    qChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
    qChipText: { fontSize: TextSizes.tiny + 1, fontFamily: 'Inter-Bold' },
    empty: { fontSize: TextSizes.medium, fontFamily: 'Inter-Regular', paddingVertical: 6 },
});
