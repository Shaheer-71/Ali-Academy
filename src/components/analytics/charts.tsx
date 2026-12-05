// components/analytics/charts.tsx
// Small shared primitives for the analytics screens: a smooth trend
// chart, a horizontal progress bar, and letter-grade helpers.
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Path, Circle, Line } from 'react-native-svg';
import { ChevronRight } from 'lucide-react-native';
import { TextSizes } from '@/src/styles/TextSizes';
import { useTheme } from '@/src/contexts/ThemeContext';

interface Point {
    x: number;
    y: number;
}

// Catmull-Rom → cubic Bezier conversion, so the line reads as a smooth
// curve instead of sharp polyline segments.
const smoothPath = (points: Point[]): string => {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x},${points[0].y}`;

    let d = `M ${points[0].x},${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] || points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] || p2;
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return d;
};

interface TrendChartProps {
    data: number[];
    width: number;
    height: number;
    color: string;
    gridColor?: string;
}

export const TrendChart = ({ data, width, height, color, gridColor = 'rgba(128,128,128,0.15)' }: TrendChartProps) => {
    if (data.length === 0) return null;

    const padding = 8;
    const plotHeight = height - padding * 2;
    const max = Math.max(...data, 100);
    const min = Math.min(...data, 0);
    const range = max - min || 1;
    const stepX = data.length > 1 ? width / (data.length - 1) : 0;

    const points: Point[] = data.map((v, i) => ({
        x: data.length > 1 ? i * stepX : width / 2,
        y: padding + plotHeight - ((v - min) / range) * plotHeight,
    }));

    const linePath = smoothPath(points);
    const areaPath = points.length > 1
        ? `${linePath} L ${points[points.length - 1].x},${height} L ${points[0].x},${height} Z`
        : '';

    return (
        <Svg width={width} height={height}>
            <Defs>
                <LinearGradient id="trendGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <Stop offset="0%" stopColor={color} stopOpacity={0.22} />
                    <Stop offset="100%" stopColor={color} stopOpacity={0} />
                </LinearGradient>
            </Defs>
            {[0.25, 0.5, 0.75].map(f => (
                <Line key={f} x1={0} y1={height * f} x2={width} y2={height * f} stroke={gridColor} strokeWidth={1} />
            ))}
            {!!areaPath && <Path d={areaPath} fill="url(#trendGradient)" />}
            <Path d={linePath} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            {points.map((p, i) => {
                const isLast = i === points.length - 1;
                return (
                    <Circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={isLast ? 4.5 : 3}
                        fill={isLast ? color : '#FFFFFF'}
                        stroke={color}
                        strokeWidth={isLast ? 0 : 2}
                    />
                );
            })}
        </Svg>
    );
};

interface MiniBarProps {
    percentage: number;
    color: string;
    trackColor: string;
    height?: number;
}

export const MiniBar = ({ percentage, color, trackColor, height = 8 }: MiniBarProps) => (
    <View style={{ height, borderRadius: height / 2, backgroundColor: trackColor, overflow: 'hidden' }}>
        <View
            style={{
                height: '100%',
                width: `${Math.max(0, Math.min(100, percentage))}%`,
                borderRadius: height / 2,
                backgroundColor: color,
            }}
        />
    </View>
);

// ── RingProgress: an SVG donut gauge. Children render centred inside it
//    (typically the value + a small caption). ──
interface RingProgressProps {
    size: number;
    strokeWidth: number;
    progress: number; // 0–100
    color: string;
    trackColor: string;
    children?: React.ReactNode;
}

export const RingProgress = ({ size, strokeWidth, progress, color, trackColor, children }: RingProgressProps) => {
    const r = (size - strokeWidth) / 2;
    const circ = 2 * Math.PI * r;
    const dash = (Math.max(0, Math.min(100, progress)) / 100) * circ;
    const mid = size / 2;
    return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
                <Circle cx={mid} cy={mid} r={r} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
                <Circle
                    cx={mid} cy={mid} r={r}
                    stroke={color} strokeWidth={strokeWidth} fill="none"
                    strokeDasharray={`${dash} ${circ - dash}`}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${mid} ${mid})`}
                />
            </Svg>
            {children}
        </View>
    );
};

// ── StatBar: a labelled metric with a slim progress bar underneath. ──
interface StatBarProps {
    label: string;
    value: string;
    percent: number;
    color: string;
    trackColor: string;
    labelColor: string;
    valueColor: string;
}

export const StatBar = ({ label, value, percent, color, trackColor, labelColor, valueColor }: StatBarProps) => (
    <View style={{ gap: 7 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text allowFontScaling={false} numberOfLines={1} style={[barStyles.label, { color: labelColor, flex: 1 }]}>{label}</Text>
            <Text allowFontScaling={false} style={[barStyles.value, { color: valueColor, marginLeft: 8 }]}>{value}</Text>
        </View>
        <MiniBar percentage={percent} color={color} trackColor={trackColor} height={6} />
    </View>
);

const barStyles = StyleSheet.create({
    label: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-SemiBold',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    value: {
        fontSize: TextSizes.statValue - 1,
        fontFamily: 'Inter-Bold',
        letterSpacing: -0.3,
    },
});

// A soft, brand-tinted elevation shared by every analytics card so they
// lift cleanly off the white background instead of reading as flat fills.
export const analyticsCardShadow = {
    shadowColor: '#0D2C4C',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
} as const;

interface StatTileProps {
    label: string;
    value: string;
    caption?: string;
    bg: string;
    labelColor: string;
    valueColor: string;
    captionColor: string;
    borderColor?: string;
    /** 0–100; draws a thin progress rail along the bottom of the tile. */
    progress?: number;
    /** Accent for the progress rail / label dot. Defaults to the value color. */
    accent?: string;
    /** Slim single-row variant: smaller value, no caption/rail, tighter padding. */
    compact?: boolean;
    style?: object;
}

export const StatTile = ({
    label, value, caption, bg, labelColor, valueColor, captionColor,
    borderColor, progress, accent, compact, style,
}: StatTileProps) => {
    const railColor = accent ?? valueColor;
    const hasProgress = typeof progress === 'number' && !compact;
    return (
        <View style={[
            tileStyles.tile,
            compact && tileStyles.tileCompact,
            { backgroundColor: bg, borderColor: borderColor ?? 'transparent', borderWidth: borderColor ? 1 : 0 },
            analyticsCardShadow,
            style,
        ]}>
            <View style={tileStyles.labelRow}>
                <View style={[tileStyles.dot, { backgroundColor: railColor }]} />
                <Text allowFontScaling={false} numberOfLines={1} style={[tileStyles.label, { color: labelColor }]}>{label}</Text>
            </View>
            <Text allowFontScaling={false} numberOfLines={1} style={[tileStyles.value, compact && tileStyles.valueCompact, { color: valueColor }]}>{value}</Text>
            {!compact && !!caption && <Text allowFontScaling={false} numberOfLines={1} style={[tileStyles.caption, { color: captionColor }]}>{caption}</Text>}
            {hasProgress && (
                <View style={[tileStyles.rail, { backgroundColor: `${railColor}22` }]}>
                    <View style={[tileStyles.railFill, { width: `${Math.max(0, Math.min(100, progress as number))}%`, backgroundColor: railColor }]} />
                </View>
            )}
        </View>
    );
};

const tileStyles = StyleSheet.create({
    tile: {
        // 2-up grid: two tiles per row. Parent uses justifyContent:'space-between'
        // + rowGap for the vertical spacing (see tileGrid in the analytics views).
        width: '48%',
        borderRadius: 20,
        padding: 16,
        gap: 5,
    },
    tileCompact: {
        width: undefined,
        flex: 1,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 18,
        gap: 6,
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    label: {
        flex: 1,
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-SemiBold',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    value: {
        fontSize: 26,
        fontFamily: 'Inter-Bold',
        letterSpacing: -0.5,
    },
    valueCompact: {
        fontSize: 19,
    },
    caption: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-Medium',
    },
    rail: {
        height: 4,
        borderRadius: 2,
        overflow: 'hidden',
        marginTop: 4,
    },
    railFill: {
        height: '100%',
        borderRadius: 2,
    },
});

// ── GradeRow: a tappable list row (class / student / subject). Shows a
//    leading badge (rank number when ranked, otherwise the letter grade),
//    title, meta, a grade rail, and a right-aligned score block. ──
interface GradeRowProps {
    title: string;
    subtitle?: string;
    grade: number;
    /** 1-based position in a ranked list — shown in the leading badge. */
    rank?: number;
    /** Overrides the right-aligned score text; defaults to `${grade}%`. */
    valueText?: string;
    bg: string;
    borderColor: string;
    titleColor: string;
    subtitleColor: string;
    onPress?: () => void;
}

export const GradeRow = ({
    title, subtitle, grade, rank, valueText, bg, borderColor, titleColor, subtitleColor, onPress,
}: GradeRowProps) => {
    const { isDark } = useTheme();
    const c = gradeColor(grade, isDark);
    const letter = gradeLetter(grade);
    const Wrapper: any = onPress ? TouchableOpacity : View;
    return (
        <Wrapper
            activeOpacity={0.7}
            onPress={onPress}
            style={[rowStyles.card, { backgroundColor: bg, borderColor }, analyticsCardShadow]}
        >
            <View style={[rowStyles.accent, { backgroundColor: c }]} />
            <View style={[rowStyles.badge, { backgroundColor: `${c}1A` }]}>
                <Text allowFontScaling={false} style={[rowStyles.badgeText, { color: c }]}>
                    {rank != null ? rank : letter}
                </Text>
            </View>
            <View style={rowStyles.info}>
                <Text allowFontScaling={false} numberOfLines={1} style={[rowStyles.title, { color: titleColor }]}>{title}</Text>
                {!!subtitle && (
                    <Text allowFontScaling={false} numberOfLines={1} style={[rowStyles.subtitle, { color: subtitleColor }]}>{subtitle}</Text>
                )}
                <View style={[rowStyles.rail, { backgroundColor: `${c}22` }]}>
                    <View style={[rowStyles.railFill, { width: `${Math.max(2, Math.min(100, grade))}%`, backgroundColor: c }]} />
                </View>
            </View>
            <View style={rowStyles.scoreCol}>
                <Text allowFontScaling={false} style={[rowStyles.value, { color: c }]}>{valueText ?? `${grade}%`}</Text>
                {rank != null && (
                    <Text allowFontScaling={false} style={[rowStyles.scoreCaption, { color: subtitleColor }]}>Grade {letter}</Text>
                )}
            </View>
            {!!onPress && <ChevronRight size={18} color={subtitleColor} />}
        </Wrapper>
    );
};

const rowStyles = StyleSheet.create({
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 18,
        borderWidth: 1,
        paddingVertical: 14,
        paddingLeft: 18,
        paddingRight: 12,
        marginBottom: 10,
        gap: 12,
        overflow: 'hidden',
    },
    accent: {
        position: 'absolute',
        left: 0,
        top: 10,
        bottom: 10,
        width: 3,
        borderTopRightRadius: 3,
        borderBottomRightRadius: 3,
    },
    badge: {
        width: 42,
        height: 42,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        fontSize: 16,
        fontFamily: 'Inter-Bold',
    },
    info: {
        flex: 1,
        gap: 4,
    },
    title: {
        fontSize: TextSizes.bannerTitle + 1,
        fontFamily: 'Inter-SemiBold',
    },
    subtitle: {
        fontSize: TextSizes.tiny + 1,
        fontFamily: 'Inter-Regular',
    },
    rail: {
        height: 4,
        borderRadius: 2,
        overflow: 'hidden',
        marginTop: 2,
    },
    railFill: {
        height: '100%',
        borderRadius: 2,
    },
    scoreCol: {
        alignItems: 'flex-end',
        gap: 2,
    },
    value: {
        fontSize: TextSizes.statValue,
        fontFamily: 'Inter-Bold',
    },
    scoreCaption: {
        fontSize: TextSizes.tiny,
        fontFamily: 'Inter-Medium',
    },
});

// ── Letter-grade helpers: turn a raw percentage into a scannable badge ──
export const gradeLetter = (pct: number): string => {
    if (pct >= 90) return 'A';
    if (pct >= 80) return 'B';
    if (pct >= 70) return 'C';
    if (pct >= 60) return 'D';
    return 'F';
};

// Grade → colour. Deliberately stays inside the brand's navy→sky family in
// both themes: no red / amber / green "pass–fail" signalling, just a calm
// intensity ramp (stronger = higher). Low grades read muted, never alarmed.
export const gradeColor = (pct: number, isDark = false): string => {
    if (isDark) {
        if (pct >= 75) return '#9AD0EA';   // bright sky
        if (pct >= 55) return '#6FA9CC';   // mid blue
        return '#8CA6B8';                  // muted slate-blue
    }
    if (pct >= 75) return '#0D2C4C';       // deep navy
    if (pct >= 55) return '#2E6E97';       // mid navy-blue
    return '#5B7C93';                      // muted slate-blue
};
