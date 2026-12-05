// components/analytics/AnalyticsDetailLayout.tsx
// Shared shell for the drilled-in analytics screens (class, student):
// the navy gradient header + a rounded sheet that overlaps it, plus the
// standard screen entrance animation. Screens supply the header props and
// their own scrolling content.
import React from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useScreenAnimation } from '@/src/utils/animations';
import { AnalyticsDetailHeader } from './AnalyticsDetailHeader';

interface Props {
    title: string;
    subtitle?: string;
    /** Optional trailing pill on the header, e.g. "A · 87%". */
    trailing?: string | null;
    onBack: () => void;
    children: React.ReactNode;
}

export const AnalyticsDetailLayout = ({ title, subtitle, trailing, onBack, children }: Props) => {
    const { colors } = useTheme();
    const screenStyle = useScreenAnimation();

    return (
        <View style={{ flex: 1, backgroundColor: colors.primary }}>
            <AnalyticsDetailHeader title={title} subtitle={subtitle} trailing={trailing} onBack={onBack} />
            <View style={[styles.sheet, { backgroundColor: colors.background }]}>
                <Animated.View style={[{ flex: 1 }, screenStyle]}>
                    {children}
                </Animated.View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    sheet: { flex: 1, marginTop: -24, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
});
