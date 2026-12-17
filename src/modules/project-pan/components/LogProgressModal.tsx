import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useForm, useWatch } from 'react-hook-form';
import { ConfirmationModal } from '../../../shared/components/ConfirmationModal';
import { colors, spacing } from '../../../shared/ui/theme';
import { clampProgressPercentage, ProgressInput } from './ProgressInput';
import type { CreateProgressLogInput } from '../services/progressLogService';

interface LogProgressModalProps {
  visible: boolean;
  itemId: string;
  itemName: string;
  currentProgress: number;
  onClose: () => void;
  onFinished: () => void;
  onSave: (input: CreateProgressLogInput) => Promise<void>;
}

export function LogProgressModal({
  visible,
  itemId,
  itemName,
  currentProgress,
  onClose,
  onFinished,
  onSave,
}: LogProgressModalProps) {
  const insets = useSafeAreaInsets();
  const progressForm = useForm<{ progress: number }>({
    defaultValues: {
      progress: clampProgressPercentage(currentProgress),
    },
  });
  const progress = useWatch({
    control: progressForm.control,
    name: 'progress',
  });
  const [notes, setNotes] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelConfirmationVisible, setCancelConfirmationVisible] =
    useState(false);
  const [finishConfirmationVisible, setFinishConfirmationVisible] =
    useState(false);
  const [notesFocused, setNotesFocused] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      progressForm.reset({
        progress: clampProgressPercentage(currentProgress),
      });
      setNotes('');
      setImageUri(null);
      setImageLoading(false);
      setError(null);
      setCancelConfirmationVisible(false);
      setFinishConfirmationVisible(false);
    }
  }, [currentProgress, visible]);

  function cancelForm() {
    if (saving) return;

    const hasUnsavedChanges =
      progress !== clampProgressPercentage(currentProgress) ||
      Boolean(notes.trim()) ||
      imageUri !== null;

    if (!hasUnsavedChanges) {
      onClose();
      return;
    }

    setCancelConfirmationVisible(true);
  }

  function discardForm() {
    setCancelConfirmationVisible(false);
    progressForm.reset({
      progress: clampProgressPercentage(currentProgress),
    });
    setNotes('');
    setImageUri(null);
    setError(null);
    onClose();
  }

  async function takePhoto() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Denied',
          'Camera access is required to take product photos. Please enable it in your device settings.',
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setImageLoading(true);
        setImageUri(result.assets[0].uri);
        setError(null);
      }
    } catch (cause) {
      Alert.alert(
        'Unable to open camera',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    }
  }

  async function uploadPhoto() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Denied',
          'Photo library access is required to upload a progress photo. Please enable it in your device settings.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setImageLoading(true);
        setImageUri(result.assets[0].uri);
        setError(null);
      }
    } catch (cause) {
      Alert.alert(
        'Unable to open photo library',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    }
  }

  async function submit(confirmedFinish = false) {
    if (saving) return;
    if (!imageUri) {
      setError('Add a photo to save this progress update.');
      return;
    }

    const completingProduct = progress === 100 && currentProgress < 100;
    if (completingProduct && !confirmedFinish) {
      setFinishConfirmationVisible(true);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave({
        vanityItemId: itemId,
        progressPercentage: progress,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        imageUri,
      });
      Keyboard.dismiss();
      onClose();
      if (completingProduct) {
        onFinished();
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to save this progress update. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  const sheetMaxHeight = Math.max(
    0,
    Dimensions.get('window').height - keyboardHeight - insets.top - 24,
  );

  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (finishConfirmationVisible) {
          setFinishConfirmationVisible(false);
        } else {
          cancelForm();
        }
      }}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.keyboardArea,
            { marginBottom: keyboardHeight, maxHeight: sheetMaxHeight },
          ]}
        >
          <SafeAreaView
            edges={['bottom']}
            style={styles.sheet}
          >
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Log progress</Text>
              </View>
              <Pressable
                accessibilityLabel="Close progress form"
                accessibilityRole="button"
                disabled={saving}
                onPress={cancelForm}
                style={styles.closeButton}
              >
                <Ionicons color={colors.neutralIcon} name="close" size={22} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              style={styles.contentScroll}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.section}>
                <View style={styles.sectionHeading}>
                  <Text style={styles.label}>Progress after use</Text>
                  <Text style={styles.progressValue}>{progress}%</Text>
                </View>
                <ProgressInput
                  accessibilityLabel="Progress after use"
                  control={progressForm.control}
                  name="progress"
                />
              </View>

              <View style={styles.section}>
                <Text style={styles.label}>Progress photo</Text>
                {imageUri ? (
                  <View style={styles.photoPreviewCard}>
                    <View style={styles.previewContainer}>
                      <Image
                        accessibilityLabel="Progress photo preview"
                        onError={() => setImageLoading(false)}
                        onLoad={() => setImageLoading(false)}
                        onLoadStart={() => setImageLoading(true)}
                        source={{ uri: imageUri }}
                        style={styles.preview}
                      />
                      {imageLoading ? (
                        <View style={styles.previewLoading}>
                          <ActivityIndicator color={colors.brand} size="small" />
                          <Text style={styles.previewLoadingText}>Loading photo...</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.previewActions}>
                      <Text style={styles.photoHint}>Progress photo preview</Text>
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() => void takePhoto()}
                        style={styles.previewActionButton}
                      >
                        <Ionicons
                          color={colors.neutralIcon}
                          name="camera-outline"
                          size={17}
                        />
                        <Text style={styles.secondaryButtonText}>Retake</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() => void uploadPhoto()}
                        style={styles.previewActionButton}
                      >
                        <Ionicons
                          color={colors.neutralIcon}
                          name="images-outline"
                          size={17}
                        />
                        <Text style={styles.secondaryButtonText}>Upload</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() => {
                          setImageUri(null);
                          setImageLoading(false);
                        }}
                        style={[styles.previewActionButton, styles.removeActionButton]}
                      >
                        <Ionicons
                          color={colors.error}
                          name="trash-outline"
                          size={17}
                        />
                        <Text style={styles.removeButtonText}>Remove photo</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.photoPickerActions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={saving}
                      onPress={() => void takePhoto()}
                      style={({ pressed }) => [
                        styles.photoPickerButton,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Ionicons color={colors.brand} name="camera-outline" size={22} />
                      <Text style={styles.photoPickerText}>Take Photo</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      disabled={saving}
                      onPress={() => void uploadPhoto()}
                      style={({ pressed }) => [
                        styles.photoPickerButton,
                        pressed && styles.buttonPressed,
                      ]}
                    >
                      <Ionicons color={colors.brand} name="images-outline" size={22} />
                      <Text style={styles.photoPickerText}>Upload Photo</Text>
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={styles.section}>
                <Text style={styles.label}>Notes (optional)</Text>
                <TextInput
                  editable={!saving}
                  maxLength={500}
                  multiline
                  onBlur={() => setNotesFocused(false)}
                  onChangeText={setNotes}
                  onFocus={() => setNotesFocused(true)}
                  placeholder="Add a note about your progress..."
                  placeholderTextColor={colors.mutedText}
                  style={[
                    styles.notesInput,
                    notesFocused && styles.notesInputFocused,
                  ]}
                  textAlignVertical="top"
                  value={notes}
                />
              </View>

              {error ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              ) : null}

              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={cancelForm}
                  style={[styles.actionButton, styles.cancelButton]}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void submit()}
                  style={[
                    styles.actionButton,
                    styles.saveButton,
                    saving && styles.disabledButton,
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator color={colors.backgroundPrimary} />
                  ) : (
                    <Text style={styles.saveText}>Save update</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
        <ConfirmationModal
          cancelText="Keep editing"
          confirmText="Discard"
          loading={saving}
          message="Your progress update will be lost."
          onCancel={() => setCancelConfirmationVisible(false)}
          onConfirm={discardForm}
          title="Discard progress update?"
          variant="destructive"
          visible={cancelConfirmationVisible}
        />
        <ConfirmationModal
          cancelText="Keep editing"
          confirmText="Finish product"
          loading={saving}
          message={`This marks ${itemName} as finished. If 100% was entered by mistake, you can correct the latest progress entry.`}
          onCancel={() => setFinishConfirmationVisible(false)}
          onConfirm={() => {
            setFinishConfirmationVisible(false);
            void submit(true);
          }}
          title="Mark product as finished?"
          visible={finishConfirmationVisible}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  keyboardArea: {
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '100%',
    flexShrink: 1,
    overflow: 'hidden',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.backgroundPrimary,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  headerText: {
    flex: 1,
    marginRight: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 21,
    fontWeight: '700',
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.backgroundSecondary,
  },
  content: {
    gap: spacing.md,
    paddingBottom: 24,
  },
  contentScroll: {
    flexShrink: 1,
  },
  section: {
    gap: spacing.xs,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  progressValue: {
    color: colors.brand,
    fontSize: 16,
    fontWeight: '700',
  },
  photoPickerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  photoPickerButton: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.warmWhite,
  },
  photoPickerText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  photoPreviewCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.warmWhite,
  },
  previewContainer: {
    width: 84,
    height: 96,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
  preview: {
    width: '100%',
    height: '100%',
  },
  previewLoading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
  },
  previewLoadingText: {
    color: colors.mutedText,
    fontSize: 9,
    fontWeight: '600',
  },
  previewActions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  photoHint: {
    width: '100%',
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  previewActionButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.backgroundPrimary,
  },
  secondaryButtonText: {
    color: colors.neutralIcon,
    fontSize: 12,
    fontWeight: '600',
  },
  removeActionButton: {
    borderColor: colors.errorSurface,
  },
  removeButtonText: {
    color: colors.error,
    fontSize: 12,
    fontWeight: '600',
  },
  notesInput: {
    minHeight: 78,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.backgroundPrimary,
    color: colors.text,
    fontSize: 14,
  },
  notesInputFocused: {
    borderColor: colors.textPrimary,
  },
  error: {
    color: colors.error,
    padding: spacing.sm,
    backgroundColor: colors.errorSurface,
    borderRadius: 8,
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actionButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.warmWhite,
  },
  cancelText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    flex: 3,
    backgroundColor: colors.brand,
  },
  saveText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.65,
  },
  buttonPressed: {
    opacity: 0.8,
  },
});
