// src/components/common/AccountPickerModal.tsx
import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, FlatList } from 'react-native';
import { ChevronRight, CheckCircle2, Circle, Trash2, Users } from 'lucide-react-native';
import { LinearGradient } from '@/src/compat/linear-gradient';
import { TextSizes } from '@/src/styles/TextSizes';
import { useTheme } from '@/src/contexts/ThemeContext';

// avatar (36) + row's vertical padding (12 top + 12 bottom) + hairline border
const ROW_HEIGHT = 61;
const VISIBLE_ROWS = 3;

interface AccountPickerModalProps {
  visible: boolean;
  accounts: string[];
  selectionMode: boolean;
  selectedForRemoval: string[];
  onPickAccount: (email: string) => void;
  onToggleSelectionMode: () => void;
  onToggleSelected: (email: string) => void;
  onRemoveSelected: () => void;
  onClose: () => void;
}

export const AccountPickerModal: React.FC<AccountPickerModalProps> = ({
  visible,
  accounts,
  selectionMode,
  selectedForRemoval,
  onPickAccount,
  onToggleSelectionMode,
  onToggleSelected,
  onRemoveSelected,
  onClose,
}) => {
  const { colors } = useTheme();
  const brandGradient: [string, string] = [colors.gradientLight, colors.gradientDark];
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerTextBlock}>
              <View style={styles.titleRow}>
                <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.titleIconWrap}>
                  <Users size={16} color="#ffffff" />
                </LinearGradient>
                <Text allowFontScaling={false} style={[styles.title, { color: colors.primary }]}>Saved Accounts</Text>
              </View>
              <Text allowFontScaling={false} style={styles.subtitle}>Sign in instantly with a saved account</Text>
            </View>

            {accounts.length > 0 && (
              <TouchableOpacity
                style={[styles.managePill, { backgroundColor: selectionMode ? 'rgba(31,63,74,0.08)' : 'rgba(239,68,68,0.08)' }]}
                onPress={onToggleSelectionMode}
                activeOpacity={0.75}
              >
                <Text allowFontScaling={false} style={[styles.manageText, { color: selectionMode ? colors.primary : '#EF4444' }]}>
                  {selectionMode ? 'Cancel' : 'Remove'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.divider} />

          <FlatList
            data={accounts}
            keyExtractor={item => item}
            style={[styles.list, { height: ROW_HEIGHT * VISIBLE_ROWS }]}
            showsVerticalScrollIndicator={accounts.length > VISIBLE_ROWS}
            renderItem={({ item }) => {
              const isSelected = selectedForRemoval.includes(item);
              return (
                <TouchableOpacity
                  style={styles.row}
                  activeOpacity={0.7}
                  onPress={() => selectionMode ? onToggleSelected(item) : onPickAccount(item)}
                >
                  <LinearGradient colors={brandGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
                    <Text allowFontScaling={false} style={styles.avatarLetter}>
                      {item.charAt(0).toUpperCase()}
                    </Text>
                  </LinearGradient>
                  <Text allowFontScaling={false} style={styles.email} numberOfLines={1}>{item}</Text>
                  {selectionMode ? (
                    isSelected
                      ? <CheckCircle2 size={20} color="#EF4444" />
                      : <Circle size={20} color="#D1D5DB" />
                  ) : (
                    <ChevronRight size={16} color="#9CA3AF" />
                  )}
                </TouchableOpacity>
              );
            }}
          />

          <View style={styles.footer}>
            {selectionMode ? (
              <TouchableOpacity
                style={[styles.footerButton, { backgroundColor: selectedForRemoval.length === 0 ? '#F3F4F6' : '#EF4444' }]}
                disabled={selectedForRemoval.length === 0}
                onPress={onRemoveSelected}
                activeOpacity={0.85}
              >
                <Trash2 size={16} color={selectedForRemoval.length === 0 ? '#9CA3AF' : '#ffffff'} />
                <Text allowFontScaling={false} style={[styles.footerButtonText, { color: selectedForRemoval.length === 0 ? '#9CA3AF' : '#ffffff' }]}>
                  {`Remove (${selectedForRemoval.length})`}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.footerButtonOutline} onPress={onClose} activeOpacity={0.75}>
                <Text allowFontScaling={false} style={[styles.footerButtonText, { color: colors.primary }]}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EEF1F2',
    paddingTop: 20,
    paddingBottom: 16,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  headerTextBlock: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  titleIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: TextSizes.modalTitle,
    fontFamily: 'Inter-SemiBold',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: TextSizes.small,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
  },
  managePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  manageText: {
    fontSize: TextSizes.small,
    fontFamily: 'Inter-SemiBold',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F3F4',
    marginBottom: 4,
  },
  list: {
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F1F3F4',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: TextSizes.medium,
    fontFamily: 'Inter-SemiBold',
    color: '#ffffff',
  },
  email: {
    flex: 1,
    fontSize: TextSizes.medium,
    fontFamily: 'Inter-Medium',
    color: '#111827',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 12,
  },
  footerButtonOutline: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
  },
  footerButtonText: {
    fontSize: TextSizes.medium,
    fontFamily: 'Inter-SemiBold',
  },
});
