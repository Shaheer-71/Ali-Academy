// components/StudentAnalyticsView.tsx
// A student's own performance snapshot: a navy "report card" hero (grade
// gauge + attendance / quiz-completion bars), grade and attendance trends,
// and a per-subject breakdown. Attendance is month-to-date (weekdays,
// unmarked = absent); grades / quiz completion are all-time.
import React from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions, Animated } from 'react-native';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useStudentAnalytics } from '@/src/hooks/useStudentAnalytics';
import { useScreenAnimation } from '@/src/utils/animations';
import { TrendingUp, TrendingDown, Activity, AlertCircle, Award } from 'lucide-react-native';
import { SkeletonBox } from '@/src/components/common/Skeleton';
import { TrendChart, GradeRow, RingProgress, StatBar, gradeColor, gradeLetter, analyticsCardShadow } from '@/src/components/analytics/charts';
import { TextSizes } from '@/src/styles/TextSizes';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BODY_PADDING = 20;
const CARD_PADDING = 16;

const ON_NAVY = '#FFFFFF';
const ON_NAVY_DIM = 'rgba(255,255,255,0.62)';
const ON_NAVY_TRACK = 'rgba(255,255,255,0.16)';
const ON_NAVY_PILL = 'rgba(255,255,255,0.12)';

export const StudentAnalyticsView = () => {
    const { profile } = useAuth();
    const { colors, isDark } = useTheme();
    const { analytics, loading, error } = useStudentAnalytics(profile?.email);
    const screenStyle = useScreenAnimation();

    const getTrendMeta = (trend: 'up' | 'down' | 'stable') => {
        switch (trend) {
            case 'up': return { icon: TrendingUp, label: 'Improving' };
            case 'down': return { icon: TrendingDown, label: 'Declining' };
            default: return { icon: Activity, label: 'Steady' };
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={{ paddingHorizontal: BODY_PADDING, paddingTop: 18 }}>
                    <SkeletonBox height={288} borderRadius={24} style={{ marginBottom: 22 }} />
                    <SkeletonBox height={132} borderRadius={20} style={{ marginBottom: 16 }} />
                    <SkeletonBox height={132} borderRadius={20} style={{ marginBottom: 22 }} />
                    <SkeletonBox width={120} height={18} borderRadius={6} style={{ marginBottom: 14 }} />
                    <SkeletonBox height={80} borderRadius={18} style={{ marginBottom: 10 }} />
                    <SkeletonBox height={80} borderRadius={18} />
                </View>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.errorContainer}>
                <AlertCircle size={40} color={colors.textSecondary} style={{ marginBottom: 12 }} />
                <Text allowFontScaling={false} style={[styles.errorText, { color: colors.text }]}>Something went wrong</Text>
                <Text allowFontScaling={false} style={[styles.errorSubtext, { color: colors.textSecondary }]}>{error}</Text>
            </View>
        );
    }

    if (!analytics) {
        return (
            <View style={styles.errorContainer}>
                <AlertCircle size={40} color={colors.textSecondary} style={{ marginBottom: 12 }} />
                <Text allowFontScaling={false} style={[styles.errorText, { color: colors.text }]}>No data yet</Text>
                <Text allowFontScaling={false} style={[styles.errorSubtext, { color: colors.textSecondary }]}>
                    Your performance will show up here once results come in.
                </Text>
            </View>
        );
    }

    const trend = getTrendMeta(analytics.improvement_trend);
    const TrendIcon = trend.icon;
    const chartWidth = SCREEN_WIDTH - BODY_PADDING * 2 - CARD_PADDING * 2;
    const completionPct = analytics.total_assignments > 0
        ? Math.round((analytics.assignments_completed / analytics.total_assignments) * 100)
        : 0;
    const gradeC = gradeColor(analytics.average_grade, isDark);
    const gradesForChart = [...analytics.recent_grades].reverse(); // oldest → newest
    const sortedSubjects = [...analytics.subjects].sort((a, b) => b.grade - a.grade);

    return (
        <Animated.View style={[styles.container, screenStyle, { backgroundColor: colors.background }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 44 }}>
                <View style={styles.content}>

                    {/* ── Navy report-card hero ─────────────────────────────── */}
                    <View style={[styles.hero, { backgroundColor: colors.primary }, analyticsCardShadow]}>
                        <Text allowFontScaling={false} style={styles.heroCaption}>MY PERFORMANCE</Text>

                        <View style={styles.heroRingWrap}>
                            <RingProgress
                                size={132}
                                strokeWidth={11}
                                progress={analytics.average_grade}
                                color={colors.secondary}
                                trackColor="rgba(255,255,255,0.16)"
                            >
                                <View style={styles.ringCenter}>
                                    <Text allowFontScaling={false} style={styles.ringValue}>{analytics.average_grade}%</Text>
                                    <Text allowFontScaling={false} style={styles.ringLabel}>GRADE {gradeLetter(analytics.average_grade)}</Text>
                                </View>
                            </RingProgress>
                        </View>

                        <View style={styles.pillRow}>
                            <View style={styles.pill}>
                                <TrendIcon size={13} color={analytics.improvement_trend === 'up' ? colors.secondary : ON_NAVY_DIM} />
                                <Text allowFontScaling={false} style={styles.pillText}>{trend.label}</Text>
                            </View>
                            <View style={styles.pill}>
                                <Award size={13} color={ON_NAVY_DIM} />
                                <Text allowFontScaling={false} style={styles.pillText}>
                                    Rank {analytics.rank_in_class} / {analytics.total_students}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.heroDivider} />

                        <View style={styles.heroMetrics}>
                            <StatBar
                                label="Attendance · this month" value={`${analytics.attendance_rate}%`} percent={analytics.attendance_rate}
                                color={ON_NAVY} trackColor={ON_NAVY_TRACK}
                                labelColor={ON_NAVY_DIM} valueColor={ON_NAVY}
                            />
                            <StatBar
                                label="Quiz completion"
                                value={`${analytics.assignments_completed}/${analytics.total_assignments}`}
                                percent={completionPct}
                                color={ON_NAVY} trackColor={ON_NAVY_TRACK}
                                labelColor={ON_NAVY_DIM} valueColor={ON_NAVY}
                            />
                        </View>
                    </View>

                    {/* ── Grade trend ──────────────────────────────────────── */}
                    <View style={[styles.chartCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }, analyticsCardShadow]}>
                        <View style={styles.chartHeader}>
                            <View style={styles.chartTitleWrap}>
                                <View style={[styles.accent, { backgroundColor: gradeC }]} />
                                <Text allowFontScaling={false} style={[styles.chartTitle, { color: colors.text }]}>Grade trend</Text>
                            </View>
                            {gradesForChart.length > 0 && (
                                <View style={styles.trendBadge}>
                                    <TrendIcon size={12} color={analytics.improvement_trend === 'up' ? colors.primary : colors.textSecondary} />
                                    <Text allowFontScaling={false} style={[styles.trendBadgeText, { color: analytics.improvement_trend === 'up' ? colors.primary : colors.textSecondary }]}>{trend.label}</Text>
                                </View>
                            )}
                        </View>
                        {gradesForChart.length > 0 ? (
                            <TrendChart data={gradesForChart} width={chartWidth} height={96} color={gradeC} gridColor={colors.border} />
                        ) : (
                            <Text allowFontScaling={false} style={[styles.emptyText, { color: colors.textSecondary }]}>No quiz results yet</Text>
                        )}
                    </View>

                    {/* ── Attendance trend ─────────────────────────────────── */}
                    <View style={[styles.chartCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }, analyticsCardShadow]}>
                        <View style={[styles.chartTitleWrap, styles.chartTitleSpaced]}>
                            <View style={[styles.accent, { backgroundColor: colors.secondary }]} />
                            <Text allowFontScaling={false} style={[styles.chartTitle, { color: colors.text }]}>Attendance</Text>
                            <Text allowFontScaling={false} style={[styles.chartTitleMeta, { color: colors.textSecondary }]}>last 8 weeks</Text>
                        </View>
                        {analytics.attendance_trend.some(v => v > 0) ? (
                            <TrendChart data={analytics.attendance_trend} width={chartWidth} height={96} color={colors.secondary} gridColor={colors.border} />
                        ) : (
                            <Text allowFontScaling={false} style={[styles.emptyText, { color: colors.textSecondary }]}>Not enough attendance data yet</Text>
                        )}
                    </View>

                    {/* ── Subjects ─────────────────────────────────────────── */}
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.chartTitleWrap}>
                            <View style={[styles.accent, { backgroundColor: colors.primary }]} />
                            <Text allowFontScaling={false} style={[styles.sectionTitle, { color: colors.text }]}>Subjects</Text>
                        </View>
                        <Text allowFontScaling={false} style={[styles.sectionCount, { color: colors.textSecondary }]}>
                            {sortedSubjects.length} subject{sortedSubjects.length === 1 ? '' : 's'}
                        </Text>
                    </View>

                    {sortedSubjects.length === 0 ? (
                        <Text allowFontScaling={false} style={[styles.emptyText, { color: colors.textSecondary }]}>
                            No subject data yet.
                        </Text>
                    ) : (
                        sortedSubjects.map((subject, index) => (
                            <GradeRow
                                key={index}
                                title={subject.name}
                                subtitle={`${subject.assignments_completed}/${subject.total_assignments} quizzes done`}
                                grade={subject.grade}
                                bg={colors.cardBackground}
                                borderColor={colors.border}
                                titleColor={colors.text}
                                subtitleColor={colors.textSecondary}
                            />
                        ))
                    )}
                </View>
            </ScrollView>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    errorContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
    },
    errorText: {
        fontSize: TextSizes.header + 2,
        fontFamily: 'Inter-SemiBold',
        marginBottom: 4,
    },
    errorSubtext: {
        fontSize: TextSizes.normal,
        fontFamily: 'Inter-Regular',
        textAlign: 'center',
        lineHeight: 18,
    },
    content: {
        paddingHorizontal: BODY_PADDING,
        paddingTop: 18,
    },
    // ── Hero ───────────────────────────────────────────────────────
    hero: {
        borderRadius: 24,
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 20,
        alignItems: 'center',
        marginBottom: 22,
    },
    heroCaption: {
        fontSize: TextSizes.tiny,
        fontFamily: 'Inter-SemiBold',
        letterSpacing: 0.8,
        color: 'rgba(255,255,255,0.55)',
    },
    heroRingWrap: {
        marginTop: 16,
        marginBottom: 14,
    },
    ringCenter: {
        alignItems: 'center',
    },
    ringValue: {
        fontSize: 30,
        fontFamily: 'Inter-Bold',
        letterSpacing: -0.8,
        color: '#FFFFFF',
    },
    ringLabel: {
        fontSize: TextSizes.tiny,
        fontFamily: 'Inter-Bold',
        letterSpacing: 0.6,
        color: 'rgba(255,255,255,0.7)',
        marginTop: 2,
    },
    pillRow: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: 18,
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: ON_NAVY_PILL,
        borderRadius: 999,
        paddingHorizontal: 11,
        paddingVertical: 6,
    },
    pillText: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-SemiBold',
        color: '#FFFFFF',
        letterSpacing: 0.2,
    },
    heroDivider: {
        height: 1,
        alignSelf: 'stretch',
        backgroundColor: 'rgba(255,255,255,0.14)',
        marginBottom: 16,
    },
    heroMetrics: {
        alignSelf: 'stretch',
        gap: 14,
    },
    // ── Chart card ─────────────────────────────────────────────────
    chartCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: CARD_PADDING,
        marginBottom: 16,
    },
    chartHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    chartTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    chartTitleSpaced: {
        marginBottom: 14,
    },
    accent: {
        width: 3,
        height: 15,
        borderRadius: 2,
    },
    chartTitle: {
        fontSize: TextSizes.header + 1,
        fontFamily: 'Inter-Bold',
        letterSpacing: -0.2,
    },
    chartTitleMeta: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-Medium',
    },
    trendBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    trendBadgeText: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-SemiBold',
    },
    // ── Section header ─────────────────────────────────────────────
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 6,
        marginBottom: 12,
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
    emptyText: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-Regular',
        paddingVertical: 8,
    },
});
