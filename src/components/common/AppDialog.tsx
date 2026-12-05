import React from 'react';
import {
    Modal,
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { AlertCircle, CheckCircle, AlertTriangle, Info, HelpCircle, LucideIcon } from 'lucide-react-native';
import { LinearGradient } from '@/src/compat/linear-gradient';
import { useTheme } from '@/src/contexts/ThemeContext';
import { DialogType } from '@/src/contexts/DialogContext';
import { TextSizes } from '@/src/styles/TextSizes';

interface AppDialogProps {
    visible: boolean;
    type: DialogType;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    destructive?: boolean;
    /** Overrides the default per-type icon (e.g. LogOut for a sign-out confirm). */
    icon?: LucideIcon;
    onClose: () => void;
    onConfirm: () => void;
    onCancel: () => void;
    /** Render as absolute overlay inside an existing Modal instead of its own Modal */
    inline?: boolean;
}

const TYPE_ICON = {
    error: AlertCircle,
    success: CheckCircle,
    warning: AlertTriangle,
    info: Info,
    confirm: HelpCircle,
};

export const AppDialog: React.FC<AppDialogProps> = ({
    visible,
    type,
    title,
    message,
    confirmText = 'OK',
    cancelText = 'Cancel',
    destructive = false,
    icon,
    onClose,
    onConfirm,
    onCancel,
    inline = false,
}) => {
    const { colors, isDark } = useTheme();
    const Icon = icon ?? TYPE_ICON[type];
    const isConfirm = type === 'confirm';

    // The default dark cardBackground (#0E1A1D) sits too close to the dark
    // screen background (#04090B) behind the dimmed overlay — the card
    // barely separates from what's behind it. A dedicated surface just for
    // this dialog fixes that without touching the shared cardBackground
    // token every other card in the app relies on.
    const surfaceColor = isDark ? '#0F1D21' : colors.cardBackground;

    // Brand teal gradient, tuned per theme. Dark mode fades primary into a
    // deep teal that stays clearly lighter than the card surface behind it
    // (so the button doesn't disappear into it). Light mode pairs primary
    // with the *dark theme's* primary (#3E6D73) as a lighter teal stop —
    // both are real brand tones, but it avoids dropping to near-black,
    // which read as a heavy dark blob instead of a lively brand gradient.
    const brandGradient: [string, string] = isDark
        ? [colors.primary, '#1C3236']
        : ['#3E6D73', colors.primary];

    const content = (
        <View style={styles.overlay}>
            <View style={[styles.card, { backgroundColor: surfaceColor, borderColor: colors.border }]}>
                <View style={styles.body}>
                    {/* Icon */}
                    <LinearGradient
                        colors={brandGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.iconWrap}
                    >
                        <Icon size={26} color="#FFFFFF" />
                    </LinearGradient>

                    {/* Title */}
                    <Text allowFontScaling={false} style={[styles.title, { color: colors.text }]}>
                        {title}
                    </Text>

                    {/* Message */}
                    <Text allowFontScaling={false} style={[styles.message, { color: colors.textSecondary }]}>
                        {message}
                    </Text>

                    {/* Buttons */}
                    {isConfirm ? (
                        <View style={styles.buttonRow}>
                            <TouchableOpacity
                                style={[styles.flexOne, styles.cancelBorder, { borderColor: colors.primary, backgroundColor: `${colors.primary}14` }]}
                                onPress={onCancel}
                                activeOpacity={0.75}
                            >
                                <Text allowFontScaling={false} style={[styles.cancelText, { color: colors.primary }]}>
                                    {cancelText}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.flexOne} onPress={onConfirm} activeOpacity={0.85}>
                                <LinearGradient
                                    colors={brandGradient}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.btn}
                                >
                                    <Text allowFontScaling={false} style={styles.confirmText}>
                                        {confirmText}
                                    </Text>
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <TouchableOpacity style={styles.fullWidth} onPress={onClose} activeOpacity={0.85}>
                            <LinearGradient
                                colors={brandGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.singleBtn}
                            >
                                <Text allowFontScaling={false} style={styles.confirmText}>
                                    {confirmText === 'Confirm' ? 'OK' : confirmText}
                                </Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </View>
    );

    if (inline) {
        if (!visible) return null;
        return (
            <View style={[StyleSheet.absoluteFillObject, { zIndex: 999 }]}>
                {content}
            </View>
        );
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={isConfirm ? onCancel : onClose}
        >
            {content}
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.72)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 32,
    },
    card: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 24,
        borderWidth: 1,
        overflow: 'hidden',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.2,
        shadowRadius: 20,
    },
    body: {
        paddingTop: 28,
        paddingBottom: 22,
        paddingHorizontal: 24,
        alignItems: 'center',
    },
    iconWrap: {
        width: 56,
        height: 56,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        shadowColor: '#173239',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    title: {
        fontSize: TextSizes.modalTitle,
        fontFamily: 'Inter-SemiBold',
        textAlign: 'center',
        letterSpacing: -0.2,
        marginBottom: 8,
    },
    message: {
        fontSize: TextSizes.modalText,
        fontFamily: 'Inter-Regular',
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 24,
    },
    buttonRow: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
    },
    flexOne: {
        flex: 1,
    },
    fullWidth: {
        width: '100%',
    },
    btn: {
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#173239',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 3,
    },
    cancelBorder: {
        height: 48,
        borderRadius: 14,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    singleBtn: {
        width: '100%',
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#173239',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 3,
    },
    cancelText: {
        fontSize: TextSizes.buttonText,
        fontFamily: 'Inter-Medium',
    },
    confirmText: {
        fontSize: TextSizes.buttonText,
        fontFamily: 'Inter-SemiBold',
        color: '#ffffff',
    },
});
