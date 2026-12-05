// screens/AnalyticsClassScreen.tsx
// Drilled-in view for a single class. Reached from the Analytics overview;
// its own screen so the class name owns the header. All data is handed in
// via navigation params (already loaded on the overview) — no refetch.
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '@/src/contexts/ThemeContext';
import { AnalyticsDetailLayout } from '@/src/components/analytics/AnalyticsDetailLayout';
import { GradeRow, RingProgress, StatBar, gradeColor, gradeLetter, analyticsCardShadow } from '@/src/components/analytics/charts';
import { TextSizes } from '@/src/styles/TextSizes';
import type { ClassAnalytics, StudentPerformance } from '@/src/types/analytics';

const BODY_PADDING = 20;

type Params = {
    classData: ClassAnalytics;
    students: StudentPerformance[];
};

export default function AnalyticsClassScreen() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const { classData, students } = (useRoute().params ?? {}) as Params;

    const sortedStudents = [...(students ?? [])].sort((a, b) => b.average_grade - a.average_grade);
    const onTrack = sortedStudents.filter(s => s.average_grade >= 60 && s.attendance_rate >= 75).length;
    const total = sortedStudents.length;
    const onTrackPct = total > 0 ? Math.round((onTrack / total) * 100) : 0;

    const avgGrade = classData?.average_grade ?? 0;
    const avgAttendance = classData?.average_attendance ?? 0;
    const gradeC = gradeColor(avgGrade, isDark);

    return (
        <AnalyticsDetailLayout
            title={classData?.class_name ?? 'Class'}
            subtitle={`${classData?.total_students ?? 0} student${classData?.total_students === 1 ? '' : 's'}`}
            trailing={classData ? `${gradeLetter(avgGrade)} · ${avgGrade}%` : null}
            onBack={() => navigation.goBack()}
        >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: BODY_PADDING, paddingBottom: 48 }}>
                <View style={[styles.summaryCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }, analyticsCardShadow]}>
                    <View style={styles.ringCol}>
                        <RingProgress size={96} strokeWidth={9} progress={avgGrade} color={gradeC} trackColor={colors.border}>
                            <View style={styles.ringCenter}>
                                <Text allowFontScaling={false} style={[styles.ringValue, { color: colors.text }]}>{avgGrade}%</Text>
                                <Text allowFontScaling={false} style={[styles.ringLabel, { color: gradeC }]}>GRADE {gradeLetter(avgGrade)}</Text>
                            </View>
                        </RingProgress>
                        <Text allowFontScaling={false} style={[styles.ringCaption, { color: colors.textSecondary }]}>
                            Class average
                        </Text>
                    </View>

                    <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />

                    <View style={styles.summaryMetrics}>
                        <StatBar
                            label="Attendance · this month" value={`${avgAttendance}%`} percent={avgAttendance}
                            color={colors.secondary} trackColor={`${colors.secondary}26`}
                            labelColor={colors.textSecondary} valueColor={colors.text}
                        />
                        <StatBar
                            label="On track" value={`${onTrack}/${total}`} percent={onTrackPct}
                            color={colors.primary} trackColor={`${colors.primary}22`}
                            labelColor={colors.textSecondary} valueColor={colors.text}
                        />
                    </View>
                </View>

                <View style={styles.sectionRow}>
                    <View style={styles.sectionTitleWrap}>
                        <View style={[styles.sectionAccent, { backgroundColor: colors.primary }]} />
                        <Text allowFontScaling={false} style={[styles.sectionTitle, { color: colors.text }]}>Student ranking</Text>
                    </View>
                    <Text allowFontScaling={false} style={[styles.sectionCount, { color: colors.textSecondary }]}>
                        {total} student{total === 1 ? '' : 's'}
                    </Text>
                </View>

                {total === 0 ? (
                    <Text allowFontScaling={false} style={[styles.empty, { color: colors.textSecondary }]}>
                        No student data for this class yet.
                    </Text>
                ) : (
                    sortedStudents.map((student, i) => (
                        <GradeRow
                            key={student.id}
                            rank={i + 1}
                            title={student.full_name}
                            subtitle={`Roll ${student.roll_number} · ${student.attendance_rate}% attendance`}
                            grade={student.average_grade}
                            bg={colors.cardBackground}
                            borderColor={colors.border}
                            titleColor={colors.text}
                            subtitleColor={colors.textSecondary}
                            onPress={() => navigation.navigate('AnalyticsStudent', { student, classId: classData.class_id })}
                        />
                    ))
                )}
            </ScrollView>
        </AnalyticsDetailLayout>
    );
}

const styles = StyleSheet.create({
    // ── Summary card ────────────────────────────────────────────────
    summaryCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 22,
        borderWidth: 1,
        padding: 18,
        gap: 16,
        marginBottom: 22,
    },
    ringCol: {
        alignItems: 'center',
        gap: 10,
    },
    ringCenter: {
        alignItems: 'center',
    },
    ringValue: {
        fontSize: 20,
        fontFamily: 'Inter-Bold',
        letterSpacing: -0.5,
    },
    ringLabel: {
        fontSize: TextSizes.tiny,
        fontFamily: 'Inter-Bold',
        letterSpacing: 0.5,
        marginTop: 1,
    },
    ringCaption: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-Medium',
        textAlign: 'center',
    },
    summaryDivider: {
        width: 1,
        alignSelf: 'stretch',
        marginVertical: 4,
    },
    summaryMetrics: {
        flex: 1,
        gap: 16,
    },
    // ── Section header ─────────────────────────────────────────────
    sectionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    sectionTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
    },
    sectionAccent: {
        width: 3,
        height: 16,
        borderRadius: 2,
    },
    sectionTitle: {
        fontSize: 19,
        fontFamily: 'Inter-Bold',
        letterSpacing: -0.3,
    },
    sectionCount: {
        fontSize: TextSizes.filterLabel,
        fontFamily: 'Inter-Medium',
    },
    empty: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-Regular',
        paddingVertical: 8,
    },
});
