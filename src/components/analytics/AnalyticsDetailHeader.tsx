// components/analytics/AnalyticsDetailHeader.tsx
// The navy hero header used by the Class and Student analytics screens.
// Mirrors TopSections' gradient treatment so a drilled-in screen still
// reads as part of the same app.
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Rect } from 'react-native-svg';
import { ChevronLeft } from 'lucide-react-native';
import { StatusBar } from '@/src/compat/status-bar';
import { useTheme } from '@/src/contexts/ThemeContext';
import { TextSizes } from '@/src/styles/TextSizes';

interface Props {
    title: string;
    subtitle?: string;
    onBack: () => void;
    /** Optional trailing pill text, e.g. "A · 87%". Rendered in a neutral
     *  glass pill so it always reads on the navy header. */
    trailing?: string | null;
}

export const AnalyticsDetailHeader = ({ title, subtitle, onBack, trailing }: Props) => {
    const { colors } = useTheme();
    const [size, setSize] = useState({ width: 0, height: 0 });

    return (
        <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top', 'left', 'right']}>
            <StatusBar style="light" backgroundColor={colors.primary} />
            <View
                style={styles.hero}
                onLayout={(e) => {
                    const { width, height } = e.nativeEvent.layout;
                    setSize({ width, height });
                }}
            >
                {size.width > 0 && size.height > 0 && (
                    <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFillObject} pointerEvents="none">
                        <Defs>
                            <SvgLinearGradient id="analyticsHeaderGradient" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0" stopColor={colors.primary} />
                                <Stop offset="1" stopColor="#0A1F33" />
                            </SvgLinearGradient>
                        </Defs>
                        <Rect x={0} y={0} width={size.width} height={size.height} fill="url(#analyticsHeaderGradient)" />
                    </Svg>
                )}

                <View style={styles.row}>
                    <TouchableOpacity
                        style={styles.backBtn}
                        onPress={onBack}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <ChevronLeft color="#ffffff" size={22} />
                    </TouchableOpacity>

                    <View style={styles.textCol}>
                        <Text allowFontScaling={false} numberOfLines={1} style={styles.title}>{title}</Text>
                        {!!subtitle && (
                            <Text allowFontScaling={false} numberOfLines={1} style={styles.subtitle}>{subtitle}</Text>
                        )}
                    </View>

                    {!!trailing && (
                        <View style={styles.pill}>
                            <Text allowFontScaling={false} style={styles.pillText}>{trailing}</Text>
                        </View>
                    )}
                </View>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    hero: {
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 44,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    backBtn: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.14)',
    },
    textCol: {
        flex: 1,
        gap: 3,
    },
    title: {
        fontSize: TextSizes.xlarge + 6,
        fontFamily: 'Inter-SemiBold',
        color: '#FFFFFF',
        letterSpacing: -0.3,
    },
    subtitle: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Regular',
        color: 'rgba(255,255,255,0.65)',
    },
    pill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        backgroundColor: 'rgba(255,255,255,0.14)',
        borderColor: 'rgba(255,255,255,0.22)',
    },
    pillText: {
        fontSize: TextSizes.filterLabel,
        fontFamily: 'Inter-Bold',
        letterSpacing: 0.3,
        color: '#ffffff',
    },
});
