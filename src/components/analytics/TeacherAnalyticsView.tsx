// components/TeacherAnalyticsView.tsx
// Analytics overview for teachers / admins: headline figures, an attendance
// trend, and a tappable list of classes. Tapping a class opens its own
// screen (AnalyticsClass), and from there a student opens AnalyticsStudent —
// so the class / student name always owns the header.
import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, StyleSheet,
    Dimensions, RefreshControl, Animated, Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useTeacherAnalytics } from '@/src/hooks/useTeacherAnalytics';
import { useScreenAnimation } from '@/src/utils/animations';
import { Sparkles, ChevronRight, Check } from 'lucide-react-native';
import { SkeletonBox } from '@/src/components/common/Skeleton';
import { GradeRow, RingProgress, StatBar, gradeColor, gradeLetter, analyticsCardShadow } from '@/src/components/analytics/charts';
import { TextSizes } from '@/src/styles/TextSizes';

const { height } = Dimensions.get('window');
const BODY_PADDING = 20;

interface TeacherAnalyticsViewProps {
    filterVisible: boolean;
    onFilterClose: () => void;
    onFilterChange: (isFiltered: boolean) => void;
    isSuperAdmin?: boolean;
}

export const TeacherAnalyticsView = ({ filterVisible, onFilterClose, onFilterChange, isSuperAdmin = false }: TeacherAnalyticsViewProps) => {
    const { profile } = useAuth();
    const { colors, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const [selectedClass, setSelectedClass] = useState('all');
    const [selectedSubject, setSelectedSubject] = useState('all');
    const { studentPerformances, classAnalytics, classes, subjects, subjectsByClass, loading, error, refetch } = useTeacherAnalytics(profile?.id, selectedClass, selectedSubject, isSuperAdmin);

    // Reset subject filter whenever class changes
    useEffect(() => {
        setSelectedSubject('all');
    }, [selectedClass]);

    const openClass = (classId: string) => {
        const classData = classAnalytics.find(c => c.class_id === classId);
        if (!classData) return;
        const students = studentPerformances.filter(s => s.class_name === classData.class_name);
        navigation.navigate('AnalyticsClass', { classData, students });
    };

    // Inside modal: which step — 'class' or 'subject'
    const [expandedSection, setExpandedSection] = useState<'class' | 'subject' | null>(null);
    const [pendingClass, setPendingClass] = useState('all');
    const [pendingSubject, setPendingSubject] = useState('all');

    useEffect(() => {
        if (filterVisible) {
            setPendingClass(selectedClass);
            setPendingSubject(selectedSubject);
            setExpandedSection(null);
        }
    }, [filterVisible]);

    const toggleSection = (section: 'class' | 'subject') => {
        setExpandedSection(prev => prev === section ? null : section);
    };

    const handlePendingClassSelect = (id: string) => {
        setPendingClass(id);
        setPendingSubject('all');
        setExpandedSection(null);
    };

    const applyFilter = () => {
        setSelectedClass(pendingClass);
        setSelectedSubject(pendingSubject);
        onFilterChange(pendingClass !== 'all' || pendingSubject !== 'all');
        onFilterClose();
    };

    const resetFilter = () => {
        setPendingClass('all');
        setPendingSubject('all');
        setSelectedClass('all');
        setSelectedSubject('all');
        onFilterChange(false);
        onFilterClose();
    };

    const isFiltered = selectedClass !== 'all' || selectedSubject !== 'all';

    const screenStyle = useScreenAnimation();

    // ── Filter bottom sheet ──────────────────────────────────────────────────
    const renderFilterModal = () => {
        const selectedClassName = pendingClass === 'all' ? 'All Classes' : classes.find(c => c.id === pendingClass)?.name ?? 'All Classes';
        const pendingSubjects = pendingClass === 'all' ? subjects : (subjectsByClass[pendingClass] ?? []);
        const selectedSubjectName = pendingSubject === 'all' ? 'All Subjects' : pendingSubjects.find(s => s.id === pendingSubject)?.name ?? subjects.find(s => s.id === pendingSubject)?.name ?? 'All Subjects';

        return (
            <Modal visible={filterVisible} transparent animationType="fade" onRequestClose={onFilterClose} statusBarTranslucent={true}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onFilterClose} />
                <View style={[styles.bottomSheet, { backgroundColor: colors.cardBackground }]}>
                    <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />

                    <View style={styles.sheetHeader}>
                        <Text allowFontScaling={false} style={[styles.sheetTitle, { color: colors.text }]}>Filter Analytics</Text>
                        {isFiltered && (
                            <TouchableOpacity onPress={resetFilter}>
                                <Text allowFontScaling={false} style={[styles.resetText, { color: colors.primary }]}>Reset</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
                        {/* Class accordion */}
                        <TouchableOpacity style={[styles.accordionHeader, { borderBottomColor: colors.border }]} onPress={() => toggleSection('class')}>
                            <Text allowFontScaling={false} style={[styles.accordionLabel, { color: colors.textSecondary }]}>Class</Text>
                            <View style={styles.accordionRight}>
                                <Text allowFontScaling={false} style={[styles.accordionValue, { color: colors.text }]}>{selectedClassName}</Text>
                                <ChevronRight size={16} color={colors.textSecondary} style={{ marginLeft: 6, transform: [{ rotate: expandedSection === 'class' ? '270deg' : '90deg' }] }} />
                            </View>
                        </TouchableOpacity>
                        {expandedSection === 'class' && (
                            <View style={styles.accordionBody}>
                                <TouchableOpacity
                                    style={[styles.sheetOption, pendingClass === 'all' && { backgroundColor: `${colors.primary}12` }]}
                                    onPress={() => handlePendingClassSelect('all')}
                                >
                                    <Text allowFontScaling={false} style={[styles.sheetOptionText, { color: colors.text }]}>All Classes</Text>
                                    {pendingClass === 'all' && <Check size={16} color={colors.primary} />}
                                </TouchableOpacity>
                                {[...classes].sort((a, b) => a.name.localeCompare(b.name)).map(c => (
                                    <TouchableOpacity
                                        key={c.id}
                                        style={[styles.sheetOption, pendingClass === c.id && { backgroundColor: `${colors.primary}12` }]}
                                        onPress={() => handlePendingClassSelect(c.id)}
                                    >
                                        <Text allowFontScaling={false} style={[styles.sheetOptionText, { color: colors.text }]}>{c.name}</Text>
                                        {pendingClass === c.id && <Check size={16} color={colors.primary} />}
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {/* Subject accordion */}
                        <TouchableOpacity style={[styles.accordionHeader, { borderBottomColor: colors.border }]} onPress={() => toggleSection('subject')}>
                            <Text allowFontScaling={false} style={[styles.accordionLabel, { color: colors.textSecondary }]}>Subject</Text>
                            <View style={styles.accordionRight}>
                                <Text allowFontScaling={false} style={[styles.accordionValue, { color: colors.text }]}>{selectedSubjectName}</Text>
                                <ChevronRight size={16} color={colors.textSecondary} style={{ marginLeft: 6, transform: [{ rotate: expandedSection === 'subject' ? '270deg' : '90deg' }] }} />
                            </View>
                        </TouchableOpacity>
                        {expandedSection === 'subject' && (
                            <View style={styles.accordionBody}>
                                <TouchableOpacity
                                    style={[styles.sheetOption, pendingSubject === 'all' && { backgroundColor: `${colors.primary}12` }]}
                                    onPress={() => { setPendingSubject('all'); setExpandedSection(null); }}
                                >
                                    <Text allowFontScaling={false} style={[styles.sheetOptionText, { color: colors.text }]}>All Subjects</Text>
                                    {pendingSubject === 'all' && <Check size={16} color={colors.primary} />}
                                </TouchableOpacity>
                                {pendingSubjects.map(s => (
                                    <TouchableOpacity
                                        key={s.id}
                                        style={[styles.sheetOption, pendingSubject === s.id && { backgroundColor: `${colors.primary}12` }]}
                                        onPress={() => { setPendingSubject(s.id); setExpandedSection(null); }}
                                    >
                                        <Text allowFontScaling={false} style={[styles.sheetOptionText, { color: colors.text }]}>{s.name}</Text>
                                        {pendingSubject === s.id && <Check size={16} color={colors.primary} />}
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </ScrollView>

                    <TouchableOpacity style={[styles.applyBtn, { backgroundColor: colors.primary }]} onPress={applyFilter}>
                        <Text allowFontScaling={false} style={styles.applyBtnText}>Apply Filter</Text>
                    </TouchableOpacity>
                </View>
                </View>
            </Modal>
        );
    };

    // ── Error state ──────────────────────────────────────────────────────────
    if (error && !loading) {
        const isNoClasses = error.includes('No classes assigned');
        return (
            <View style={[styles.noClassesCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View style={[styles.noClassesIconCircle, { backgroundColor: `${colors.primary}14` }]}>
                    <Sparkles size={28} color={colors.primary} />
                </View>
                <Text allowFontScaling={false} style={[styles.noClassesTitle, { color: colors.text }]}>
                    {isNoClasses ? 'No Classes Assigned Yet' : 'Unable to Load Analytics'}
                </Text>
                <Text allowFontScaling={false} style={[styles.noClassesSubtext, { color: colors.textSecondary }]}>
                    {isNoClasses
                        ? "You haven't been assigned to any class or subject yet. Contact your administrator to get your classes set up."
                        : error}
                </Text>
                <TouchableOpacity
                    style={[styles.retryButton, { backgroundColor: colors.primary }]}
                    onPress={refetch}
                >
                    <Text allowFontScaling={false} style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // ── Skeleton ─────────────────────────────────────────────────────────────
    if (loading && classAnalytics.length === 0) {
        return (
            <Animated.View style={[styles.container, screenStyle, { backgroundColor: colors.background }]}>
                <View style={{ paddingHorizontal: BODY_PADDING, paddingTop: 20 }}>
                    <SkeletonBox height={134} borderRadius={22} style={{ marginBottom: 22 }} />
                    <SkeletonBox width={140} height={18} borderRadius={6} style={{ marginBottom: 14 }} />
                    <SkeletonBox height={80} borderRadius={18} style={{ marginBottom: 10 }} />
                    <SkeletonBox height={80} borderRadius={18} style={{ marginBottom: 10 }} />
                    <SkeletonBox height={80} borderRadius={18} />
                </View>
            </Animated.View>
        );
    }

    const totalStudents = classAnalytics.reduce((sum, c) => sum + c.total_students, 0);
    const avgAttendance = Math.round(classAnalytics.reduce((sum, c) => sum + c.average_attendance, 0) / classAnalytics.length || 0);
    const avgGrade = Math.round(classAnalytics.reduce((sum, c) => sum + c.average_grade, 0) / classAnalytics.length || 0);
    const totalCompleted = studentPerformances.reduce((sum, p) => sum + p.assignments_completed, 0);
    const totalPossible = studentPerformances.reduce((sum, p) => sum + p.total_assignments, 0);
    const completionPct = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;
    const gradeC = gradeColor(avgGrade, isDark);

    const sortedClasses = [...classAnalytics].sort((a, b) => b.average_grade - a.average_grade);

    return (
        <Animated.View style={[styles.container, screenStyle, { backgroundColor: colors.background }]}>
            {renderFilterModal()}

            {/* Fixed header: headline figures + section title stay put — only the
                class list below scrolls. */}
            <View style={styles.fixedHeader}>
                <View style={[styles.summaryCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }, analyticsCardShadow]}>
                    <View style={styles.ringCol}>
                        <RingProgress
                            size={96}
                            strokeWidth={9}
                            progress={avgGrade}
                            color={gradeC}
                            trackColor={colors.border}
                        >
                            <View style={styles.ringCenter}>
                                <Text allowFontScaling={false} style={[styles.ringValue, { color: colors.text }]}>{avgGrade}%</Text>
                                <Text allowFontScaling={false} style={[styles.ringLabel, { color: gradeC }]}>GRADE {gradeLetter(avgGrade)}</Text>
                            </View>
                        </RingProgress>
                        <Text allowFontScaling={false} style={[styles.ringCaption, { color: colors.textSecondary }]}>
                            {totalStudents} student{totalStudents === 1 ? '' : 's'}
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
                            label="Quiz completion" value={`${completionPct}%`} percent={completionPct}
                            color={colors.primary} trackColor={`${colors.primary}22`}
                            labelColor={colors.textSecondary} valueColor={colors.text}
                        />
                    </View>
                </View>

                <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionTitleWrap}>
                        <View style={[styles.sectionAccent, { backgroundColor: colors.primary }]} />
                        <Text allowFontScaling={false} style={[styles.sectionTitle, { color: colors.text }]}>Class ranking</Text>
                    </View>
                    <Text allowFontScaling={false} style={[styles.sectionCount, { color: colors.textSecondary }]}>
                        {classAnalytics.length} class{classAnalytics.length === 1 ? '' : 'es'}
                    </Text>
                </View>
            </View>

            <ScrollView
                style={styles.classList}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: BODY_PADDING, paddingBottom: 110 }}
                refreshControl={
                    <RefreshControl
                        refreshing={loading && classAnalytics.length > 0}
                        onRefresh={refetch}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
            >
                {sortedClasses.length === 0 ? (
                    <Text allowFontScaling={false} style={[styles.emptyText, { color: colors.textSecondary }]}>
                        No class data for the selected filter.
                    </Text>
                ) : (
                    sortedClasses.map((classData, i) => (
                        <GradeRow
                            key={classData.class_id}
                            rank={i + 1}
                            title={classData.class_name}
                            subtitle={`${classData.total_students} student${classData.total_students === 1 ? '' : 's'} · ${classData.average_attendance}% attendance`}
                            grade={classData.average_grade}
                            bg={colors.cardBackground}
                            borderColor={colors.border}
                            titleColor={colors.text}
                            subtitleColor={colors.textSecondary}
                            onPress={() => openClass(classData.class_id)}
                        />
                    ))
                )}
            </ScrollView>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    // ── Bottom sheet ────────────────────────────────────────────────
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'flex-end',
    },
    bottomSheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingTop: 12,
        paddingBottom: 32,
        height: height * 0.45,
        overflow: 'hidden',
    },
    sheetHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 12,
    },
    sheetHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 8 },
    sheetTitle: { flex: 1, fontSize: TextSizes.sectionTitle, fontFamily: 'Inter-SemiBold' },
    resetText: { fontSize: TextSizes.filterLabel, fontFamily: 'Inter-Medium' },
    sheetScroll: { flexGrow: 0 },
    accordionHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    accordionLabel: { fontSize: TextSizes.filterLabel, fontFamily: 'Inter-Medium', flex: 1 },
    accordionValue: { fontSize: TextSizes.filterLabel, fontFamily: 'Inter-SemiBold' },
    accordionRight: { flexDirection: 'row', alignItems: 'center' },
    accordionBody: { paddingHorizontal: 20 },
    sheetOption: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10,
    },
    sheetOptionText: { fontSize: TextSizes.medium, fontFamily: 'Inter-Regular', flex: 1 },
    applyBtn: { marginHorizontal: 20, marginTop: 8, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
    applyBtnText: { fontSize: TextSizes.medium, fontFamily: 'Inter-SemiBold', color: '#ffffff' },
    // ── Content ─────────────────────────────────────────────────────
    fixedHeader: {
        paddingHorizontal: BODY_PADDING,
        paddingTop: 20,
    },
    classList: {
        flex: 1,
    },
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
    sectionHeaderRow: {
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
    emptyText: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-Regular',
        paddingVertical: 16,
    },
    // ── Error card ──────────────────────────────────────────────────
    noClassesCard: {
        marginHorizontal: 16,
        marginVertical: 8,
        borderRadius: 16,
        borderWidth: 1,
        padding: 24,
        alignItems: 'center',
    },
    noClassesIconCircle: {
        width: 56,
        height: 56,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    noClassesTitle: {
        fontSize: TextSizes.sectionTitle,
        fontFamily: 'Inter-SemiBold',
        marginBottom: 8,
        textAlign: 'center',
    },
    noClassesSubtext: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Regular',
        textAlign: 'center',
        lineHeight: 20,
    },
    retryButton: {
        marginTop: 14,
        paddingHorizontal: 24,
        paddingVertical: 8,
        borderRadius: 8,
    },
    retryButtonText: {
        color: '#ffffff',
        fontSize: TextSizes.filterLabel,
        fontFamily: 'Inter-SemiBold',
    },
});
