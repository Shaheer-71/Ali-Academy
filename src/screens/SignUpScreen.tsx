import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    ActivityIndicator,
    Keyboard,
    TouchableWithoutFeedback,
    Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/src/contexts/AuthContext';
import { useRouter } from '@/src/navigation/router';
import { validateStudentEmail, completeStudentRegistration } from '@/src/lib/auth';
import { GraduationCap, Lock, Eye, EyeOff, CheckCircle, User, BookOpen, Mail, Check, Circle } from 'lucide-react-native';
import { useScreenAnimation, useButtonAnimation } from '@/src/utils/animations';
import { ErrorModal } from '@/src/components/common/ErrorModal';
import {
    handleEmailValidationError,
    handlePasswordSetError,
    handleSignInAfterRegistrationError,
    getEmailValidationError,
    getPasswordValidationError,
} from '@/src/utils/errorHandler/signUpErrorHandler';

interface StudentData {
    id: string;
    full_name: string;
    roll_number: string;
    email: string;
    classes: {
        name: string;
    };
}

function RequirementRow({ met, label }: { met: boolean; label: string }) {
    return (
        <View style={styles.requirementRow}>
            {met ? (
                <View style={styles.requirementCheckWrap}>
                    <Check size={11} color="#ffffff" />
                </View>
            ) : (
                <Circle size={16} color="#D1D5DB" />
            )}
            <Text
                allowFontScaling={false}
                style={[styles.requirementItem, met && styles.requirementItemMet]}
            >
                {label}
            </Text>
        </View>
    );
}

export default function SignUpScreen() {
    const [step, setStep] = useState(1); // 1: Email, 2: Password, 3: Success
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [studentData, setStudentData] = useState<StudentData | null>(null);
    const [errorModal, setErrorModal] = useState({
        visible: false,
        title: '',
        message: '',
    });
    const { signIn } = useAuth();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const screenStyle = useScreenAnimation();
    const primaryButtonAnim = useButtonAnimation();
    const secondaryButtonAnim = useButtonAnimation();
    const linkAnim = useButtonAnimation();

    // Same logo compress-and-slide-up behavior as Sign In, so the keyboard
    // opening/closing feels identical across both screens.
    const keyboardAnim = useRef(new Animated.Value(0)).current;
    const [keyboardVisible, setKeyboardVisible] = useState(false);

    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const animateTo = (toValue: number, duration?: number) => {
            Animated.timing(keyboardAnim, {
                toValue,
                duration: duration ?? 220,
                useNativeDriver: false,
            }).start();
        };

        const showSub = Keyboard.addListener(showEvent, (e) => { setKeyboardVisible(true); animateTo(1, e?.duration); });
        const hideSub = Keyboard.addListener(hideEvent, (e) => { setKeyboardVisible(false); animateTo(0, e?.duration); });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, [keyboardAnim]);

    const logoWidth = keyboardAnim.interpolate({ inputRange: [0, 1], outputRange: [210, 108] });
    const logoHeight = keyboardAnim.interpolate({ inputRange: [0, 1], outputRange: [200, 103] });

    const showError = (title: string, message: string) => {
        setErrorModal({
            visible: true,
            title,
            message,
        });
    };

    const closeErrorModal = () => {
        setErrorModal({
            visible: false,
            title: '',
            message: '',
        });
    };

    const handleEmailValidation = async () => {
        // Validate email format first
        const validationError = getEmailValidationError(email);
        if (validationError) {
            showError(validationError.title, validationError.message);
            return;
        }

        setLoading(true);
        try {
            const result = await validateStudentEmail(email.toLowerCase().trim());

            if (result.isValid && result.student) {
                setStudentData(result?.student);
                setStep(2);
            } else {
                showError('Email Not Found', result.message);
            }
        } catch (error: any) {
            const userError = handleEmailValidationError(error);
            showError(userError.title, userError.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordSet = async () => {
        // Validate password fields
        const validationError = getPasswordValidationError(password, confirmPassword);
        if (validationError) {
            showError(validationError.title, validationError.message);
            return;
        }

        setLoading(true);
        try {
            const result = await completeStudentRegistration(email, password);

            if (result.success) {
                setStep(3);
            } else {
                const userError = handlePasswordSetError({ message: result.message });
                showError(userError.title, userError.message);
            }
        } catch (error: any) {
            const userError = handlePasswordSetError(error);
            showError(userError.title, userError.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSignIn = async () => {
        try {
            setLoading(true);
            await signIn(email, password);
        } catch (error: any) {
            const userError = handleSignInAfterRegistrationError(error);
            showError(userError.title, userError.message);
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setStep(1);
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setStudentData(null);
        setShowPassword(false);
        setShowConfirmPassword(false);
    };

    const renderEmailStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.welcomeRow}>
                <View style={styles.avatarCircle}>
                    <GraduationCap size={22} color="#0D2C4C" />
                </View>
                <View style={styles.welcomeTextBlock}>
                    <Text allowFontScaling={false} style={styles.welcomeTitle}>Student Registration</Text>
                    <Text allowFontScaling={false} style={styles.welcomeSub}>Enter the email your teacher gave you</Text>
                </View>
            </View>

            <View style={styles.inputGroup}>
                <Text allowFontScaling={false} style={styles.label}>EMAIL ADDRESS</Text>
                <View style={styles.inputRow}>
                    <Mail size={18} color="#6B7280" style={styles.inputIcon} />
                    <TextInput
                        allowFontScaling={false}
                        style={styles.input}
                        value={email}
                        onChangeText={setEmail}
                        placeholder="your.email@example.com"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        onSubmitEditing={handleEmailValidation}
                        returnKeyType="next"
                    />
                </View>
            </View>

            <Animated.View style={primaryButtonAnim.style}>
                <TouchableOpacity
                    style={[styles.button, loading && styles.buttonDisabled]}
                    onPress={handleEmailValidation}
                    onPressIn={primaryButtonAnim.onPressIn}
                    onPressOut={primaryButtonAnim.onPressOut}
                    disabled={loading}
                    activeOpacity={0.85}
                >
                    {loading ? (
                        <ActivityIndicator color="#ffffff" />
                    ) : (
                        <Text allowFontScaling={false} style={styles.buttonText}>Continue</Text>
                    )}
                </TouchableOpacity>
            </Animated.View>

            <View style={styles.signInRow}>
                <Text allowFontScaling={false} style={styles.signInLabel}>Already have an account? </Text>
                <Animated.View style={linkAnim.style}>
                    <TouchableOpacity
                        onPress={() => router.back()}
                        onPressIn={linkAnim.onPressIn}
                        onPressOut={linkAnim.onPressOut}
                    >
                        <Text allowFontScaling={false} style={styles.signInLink}>Sign in</Text>
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </View>
    );

    const hasMinLength = password.length >= 6;
    const hasNumber = /[0-9]/.test(password);
    const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

    const renderPasswordStep = () => (
        <View style={styles.stepContainer}>
            {/* Student Info Display */}
            {studentData && (
                <View style={styles.studentInfoCard}>
                    <View style={styles.studentInfoAvatar}>
                        <User size={18} color="#0D2C4C" />
                    </View>
                    <View style={styles.flexOne}>
                        <Text allowFontScaling={false} style={styles.studentName}>{studentData.full_name}</Text>
                        <Text allowFontScaling={false} style={styles.studentEmail}>{studentData.email}</Text>
                    </View>
                </View>
            )}

            <View style={styles.inputGroup}>
                <Text allowFontScaling={false} style={styles.label}>PASSWORD</Text>
                <View style={styles.inputRow}>
                    <Lock size={18} color="#6B7280" style={styles.inputIcon} />
                    <TextInput
                        allowFontScaling={false}
                        style={styles.input}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Enter password"
                        placeholderTextColor="#9CA3AF"
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        returnKeyType="next"
                    />
                    <TouchableOpacity onPress={() => setShowPassword(v => !v)} style={styles.eyeBtn}>
                        {showPassword
                            ? <EyeOff size={18} color="#6B7280" />
                            : <Eye size={18} color="#6B7280" />}
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.inputGroup}>
                <Text allowFontScaling={false} style={styles.label}>CONFIRM PASSWORD</Text>
                <View style={styles.inputRow}>
                    <Lock size={18} color="#6B7280" style={styles.inputIcon} />
                    <TextInput
                        allowFontScaling={false}
                        style={styles.input}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        placeholder="Confirm password"
                        placeholderTextColor="#9CA3AF"
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                        returnKeyType="done"
                        onSubmitEditing={handlePasswordSet}
                    />
                    <TouchableOpacity onPress={() => setShowConfirmPassword(v => !v)} style={styles.eyeBtn}>
                        {showConfirmPassword
                            ? <EyeOff size={18} color="#6B7280" />
                            : <Eye size={18} color="#6B7280" />}
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.passwordRequirements}>
                <Text allowFontScaling={false} style={styles.requirementsTitle}>Password requirements</Text>
                <RequirementRow met={hasMinLength} label="At least 6 characters" />
                <RequirementRow met={hasNumber} label="Includes a number" />
                <RequirementRow met={hasSpecialChar} label="Includes a special character" />
            </View>

            <View style={styles.buttonRowSplit}>
                <Animated.View style={secondaryButtonAnim.style}>
                    <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={() => setStep(1)}
                        onPressIn={secondaryButtonAnim.onPressIn}
                        onPressOut={secondaryButtonAnim.onPressOut}
                        activeOpacity={0.75}
                    >
                        <Text allowFontScaling={false} style={styles.secondaryButtonText}>Back</Text>
                    </TouchableOpacity>
                </Animated.View>

                <Animated.View style={[primaryButtonAnim.style, styles.flexOne]}>
                    <TouchableOpacity
                        style={[styles.button, loading && styles.buttonDisabled]}
                        onPress={handlePasswordSet}
                        onPressIn={primaryButtonAnim.onPressIn}
                        onPressOut={primaryButtonAnim.onPressOut}
                        disabled={loading}
                        activeOpacity={0.85}
                    >
                        {loading ? (
                            <ActivityIndicator color="#ffffff" />
                        ) : (
                            <Text allowFontScaling={false} style={styles.buttonText}>Set Password</Text>
                        )}
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </View>
    );

    const renderSuccessStep = () => (
        <View style={styles.stepContainer}>
            <View style={styles.successIconWrap}>
                <CheckCircle size={40} color="#7A9400" />
            </View>
            <Text allowFontScaling={false} style={styles.successTitle}>Registration Complete!</Text>
            <Text allowFontScaling={false} style={styles.successSubtitle}>Your account has been set up successfully</Text>

            {studentData && (
                <View style={styles.successCard}>
                    <BookOpen size={28} color="#0D2C4C" />
                    <Text allowFontScaling={false} style={styles.successName}>Welcome, {studentData.full_name}!</Text>
                    <Text allowFontScaling={false} style={styles.successDetails}>
                        You can now access your student portal
                    </Text>
                </View>
            )}

            <Animated.View style={primaryButtonAnim.style}>
                <TouchableOpacity
                    style={[styles.button, loading && styles.buttonDisabled]}
                    onPress={handleSignIn}
                    onPressIn={primaryButtonAnim.onPressIn}
                    onPressOut={primaryButtonAnim.onPressOut}
                    disabled={loading}
                    activeOpacity={0.85}
                >
                    {loading ? (
                        <ActivityIndicator color="#ffffff" />
                    ) : (
                        <Text allowFontScaling={false} style={styles.buttonText}>Sign In Now</Text>
                    )}
                </TouchableOpacity>
            </Animated.View>

            <Animated.View style={secondaryButtonAnim.style}>
                <TouchableOpacity
                    style={[styles.secondaryButton, styles.fullWidth]}
                    onPress={resetForm}
                    onPressIn={secondaryButtonAnim.onPressIn}
                    onPressOut={secondaryButtonAnim.onPressOut}
                    activeOpacity={0.75}
                >
                    <Text allowFontScaling={false} style={styles.secondaryButtonText}>Register Another Student</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );

    return (
        <Animated.View style={[styles.root, screenStyle]}>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.keyboardView}
                >
                    <ScrollView
                        style={styles.flexOne}
                        contentContainerStyle={[
                            styles.scrollContent,
                            {
                                justifyContent: keyboardVisible ? 'flex-start' : 'center',
                                paddingTop: insets.top + 24,
                                paddingBottom: insets.bottom + 24,
                            },
                        ]}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                        overScrollMode="never"
                    >
                        {/* Header */}
                        <Animated.View style={styles.header}>
                            <Animated.Image
                                source={require('@/src/assets/icons/logo-nbg.png')}
                                style={[styles.logo, { width: logoWidth, height: logoHeight }]}
                            />
                        </Animated.View>

                        {/* Card */}
                        <View style={styles.card}>
                            {/* Progress Indicator */}
                            {!keyboardVisible && (
                            <View style={styles.progressContainer}>
                                <View style={styles.progressSteps}>
                                    <View style={styles.progressCol}>
                                        <View style={[styles.progressStep, { backgroundColor: step >= 1 ? '#0D2C4C' : '#E5E7EB' }]}>
                                            <Text allowFontScaling={false} style={[styles.progressStepText, { color: step >= 1 ? '#ffffff' : '#9CA3AF' }]}>1</Text>
                                        </View>
                                        <Text allowFontScaling={false} style={styles.progressLabel}>Email</Text>
                                    </View>
                                    <View style={[styles.progressLine, { backgroundColor: step >= 2 ? '#0D2C4C' : '#E5E7EB' }]} />
                                    <View style={styles.progressCol}>
                                        <View style={[styles.progressStep, { backgroundColor: step >= 2 ? '#0D2C4C' : '#E5E7EB' }]}>
                                            <Text allowFontScaling={false} style={[styles.progressStepText, { color: step >= 2 ? '#ffffff' : '#9CA3AF' }]}>2</Text>
                                        </View>
                                        <Text allowFontScaling={false} style={styles.progressLabel}>Password</Text>
                                    </View>
                                    <View style={[styles.progressLine, { backgroundColor: step >= 3 ? '#0D2C4C' : '#E5E7EB' }]} />
                                    <View style={styles.progressCol}>
                                        <View style={[styles.progressStep, { backgroundColor: step >= 3 ? '#0D2C4C' : '#E5E7EB' }]}>
                                            <Text allowFontScaling={false} style={[styles.progressStepText, { color: step >= 3 ? '#ffffff' : '#9CA3AF' }]}>3</Text>
                                        </View>
                                        <Text allowFontScaling={false} style={styles.progressLabel}>Complete</Text>
                                    </View>
                                </View>
                            </View>
                            )}

                            {/* Step Content */}
                            {step === 1 && renderEmailStep()}
                            {step === 2 && renderPasswordStep()}
                            {step === 3 && renderSuccessStep()}
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </TouchableWithoutFeedback>

            {/* Error Modal */}
            <ErrorModal
                visible={errorModal.visible}
                title={errorModal.title}
                message={errorModal.message}
                onClose={closeErrorModal}
            />
        </Animated.View>
    );
}

import { TextSizes } from '@/src/styles/TextSizes';

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#F4F7F8',
    },
    keyboardView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
    },
    header: {
        alignItems: 'center',
        marginBottom: 16,
    },
    logo: {
        width: 140,
        height: 130,
        resizeMode: 'contain',
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 28,
        marginHorizontal: 24,
        paddingHorizontal: 22,
        paddingTop: 24,
        paddingBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
    },
    progressContainer: {
        marginBottom: 24,
    },
    progressSteps: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'center',
    },
    progressCol: {
        alignItems: 'center',
        width: 64,
    },
    progressStep: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressStepText: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-SemiBold',
    },
    progressLine: {
        width: 32,
        height: 2,
        marginTop: 13,
    },
    progressLabel: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Medium',
        color: '#6B7280',
        marginTop: 6,
    },
    stepContainer: {
        flex: 1,
    },
    welcomeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20,
    },
    avatarCircle: {
        width: 54,
        height: 54,
        borderRadius: 27,
        backgroundColor: 'rgba(13,44,76,0.08)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    welcomeTextBlock: {
        flex: 1,
    },
    welcomeTitle: {
        fontSize: 20,
        fontFamily: 'Inter-SemiBold',
        color: '#0D2C4C',
        marginBottom: 2,
    },
    welcomeSub: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
    },
    inputGroup: {
        marginBottom: 16,
    },
    label: {
        fontSize: 11,
        fontFamily: 'Inter-SemiBold',
        color: '#9CA3AF',
        letterSpacing: 0.8,
        marginBottom: 8,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ffffff',
        borderWidth: 1.5,
        borderColor: '#E5E7EB',
        borderRadius: 12,
        paddingHorizontal: 14,
        height: 50,
    },
    inputIcon: {
        marginRight: 10,
    },
    input: {
        flex: 1,
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-Regular',
        color: '#111827',
        height: '100%',
    },
    eyeBtn: {
        paddingLeft: 10,
        paddingVertical: 4,
    },
    studentInfoCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: 'rgba(13,44,76,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(13,44,76,0.14)',
        borderRadius: 14,
        padding: 12,
        marginBottom: 16,
    },
    studentInfoAvatar: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(13,44,76,0.08)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    studentName: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-SemiBold',
        color: '#0D2C4C',
        marginBottom: 2,
    },
    studentEmail: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
    },
    passwordRequirements: {
        marginBottom: 20,
    },
    requirementsTitle: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Medium',
        color: '#374151',
        marginBottom: 8,
    },
    requirementRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    requirementCheckWrap: {
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: '#7FB8D9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    requirementItem: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Regular',
        color: '#9CA3AF',
    },
    requirementItemMet: {
        fontFamily: 'Inter-SemiBold',
        color: '#0D2C4C',
    },
    button: {
        height: 50,
        backgroundColor: '#0D2C4C',
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0D2C4C',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
        elevation: 4,
        marginTop: 4,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: '#ffffff',
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-SemiBold',
        letterSpacing: 0.5,
    },
    buttonRowSplit: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 4,
    },
    flexOne: {
        flex: 1,
    },
    fullWidth: {
        width: '100%',
    },
    secondaryButton: {
        height: 50,
        backgroundColor: '#ffffff',
        borderWidth: 1.5,
        borderColor: '#0D2C4C',
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 88,
        marginTop: 4,
    },
    secondaryButtonText: {
        color: '#0D2C4C',
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-SemiBold',
    },
    signInRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 20,
    },
    signInLabel: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
    },
    signInLink: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-SemiBold',
        color: '#0D2C4C',
    },
    successIconWrap: {
        alignSelf: 'center',
        width: 72,
        height: 72,
        borderRadius: 24,
        backgroundColor: 'rgba(164,196,0,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    successTitle: {
        fontSize: 20,
        fontFamily: 'Inter-SemiBold',
        color: '#0D2C4C',
        textAlign: 'center',
        marginBottom: 6,
    },
    successSubtitle: {
        fontSize: TextSizes.small,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
        textAlign: 'center',
        marginBottom: 24,
    },
    successCard: {
        backgroundColor: 'rgba(13,44,76,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(13,44,76,0.14)',
        borderRadius: 16,
        padding: 22,
        alignItems: 'center',
        marginBottom: 20,
    },
    successName: {
        fontSize: TextSizes.large,
        fontFamily: 'Inter-SemiBold',
        color: '#0D2C4C',
        marginTop: 12,
        marginBottom: 6,
        textAlign: 'center',
    },
    successDetails: {
        fontSize: TextSizes.medium,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
        textAlign: 'center',
    },
});
