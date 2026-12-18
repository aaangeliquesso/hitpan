import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RemoteImage } from './RemoteImage';

interface PhotoViewerModalProps {
  visible: boolean;
  uri?: string | null;
  caption?: string;
  onClose: () => void;
}

export function PhotoViewerModal({
  visible,
  uri,
  caption,
  onClose,
}: PhotoViewerModalProps) {
  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <Pressable onPress={onClose} style={styles.backdrop}>
        <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
          <View style={styles.imageStage}>
            <Pressable
              onPress={(event) => event.stopPropagation()}
              style={styles.imageFrame}
            >
              <RemoteImage
                backgroundColor="transparent"
                iconSize={48}
                resizeMode="contain"
                style={styles.image}
                uri={uri}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="Close photo viewer"
              accessibilityRole="button"
              hitSlop={12}
              onPress={(event) => {
                event.stopPropagation();
                onClose();
              }}
              style={styles.closeButton}
            >
              <Ionicons color="#FFFFFF" name="close" size={26} />
            </Pressable>
          </View>
          {caption ? (
            <Pressable
              onPress={(event) => event.stopPropagation()}
              style={styles.captionContainer}
            >
              <Text numberOfLines={2} style={styles.caption}>
                {caption}
              </Text>
            </Pressable>
          ) : null}
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 8,
  },
  closeButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 2,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    borderRadius: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 5,
  },
  imageStage: {
    flex: 1,
    width: '100%',
  },
  imageFrame: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
  },
  image: {
    height: '100%',
    width: '100%',
    borderRadius: 18,
    overflow: 'hidden',
  },
  captionContainer: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  caption: {
    color: '#FFFFFF',
    fontSize: 13,
    textAlign: 'center',
  },
});
