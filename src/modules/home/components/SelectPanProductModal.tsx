import { Ionicons } from '@expo/vector-icons';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../../shared/ui/theme';
import type { VanityItem } from '../../../types';
import { getCurrentProgressPercentage } from '../../project-pan/progress';
import { ProgressBar } from '../../project-pan/components/ProgressBar';

interface SelectPanProductModalProps {
  visible: boolean;
  products: VanityItem[];
  onClose: () => void;
  onSelect: (product: VanityItem) => void;
  onAddProduct: () => void;
}

function getProgress(product: VanityItem): number {
  return Math.max(
    0,
    Math.min(
      100,
      getCurrentProgressPercentage(product, product.progress_logs?.[0]),
    ),
  );
}

export function SelectPanProductModal({
  visible,
  products,
  onClose,
  onSelect,
  onAddProduct,
}: SelectPanProductModalProps) {
  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close product picker"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.backdrop}
        />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>
                {products.length ? 'Choose a product' : 'Ready to start?'}
              </Text>
              <Text style={styles.subtitle}>
                {products.length
                  ? 'Pick the product you used today.'
                  : 'Add a product to your Project Pan before logging progress.'}
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Close product picker"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Ionicons color={colors.neutralIcon} name="close" size={22} />
            </Pressable>
          </View>

          {products.length ? (
            <ScrollView
              contentContainerStyle={styles.productList}
              showsVerticalScrollIndicator={false}
            >
              {products.map((product) => {
                const progress = getProgress(product);
                return (
                  <Pressable
                    accessibilityLabel={`Select ${product.name}, ${progress}% complete`}
                    accessibilityRole="button"
                    key={product.id}
                    onPress={() => onSelect(product)}
                    style={({ pressed }) => [
                      styles.product,
                      pressed && styles.productPressed,
                    ]}
                  >
                    <View style={styles.productHeader}>
                      <View style={styles.productText}>
                        <Text numberOfLines={1} style={styles.productName}>
                          {product.name}
                        </Text>
                        <View style={styles.categoryBadge}>
                          <Text numberOfLines={1} style={styles.categoryText}>
                            {product.category}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.progressValue}>{progress}%</Text>
                    </View>
                    <ProgressBar progress={progress} />
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  color={colors.brand}
                  name="cube-outline"
                  size={25}
                />
              </View>
              <Text style={styles.emptyTitle}>
                No active products in rotation
              </Text>
              <Text style={styles.emptyText}>
                Add something you own to start tracking its progress.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={onAddProduct}
                style={({ pressed }) => [
                  styles.addButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Ionicons
                  color={colors.backgroundPrimary}
                  name="add"
                  size={20}
                />
                <Text style={styles.addButtonText}>Add a Project Pan product</Text>
              </Pressable>
            </View>
          )}
        </SafeAreaView>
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
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    maxHeight: '82%',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 18,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.warmWhite,
  },
  productList: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  product: {
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
  },
  productPressed: {
    backgroundColor: colors.brandSurface,
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  productText: {
    flex: 1,
    gap: spacing.xs,
  },
  productName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.warmWhite,
    borderRadius: 9,
  },
  categoryText: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '600',
  },
  progressValue: {
    color: colors.brand,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: colors.brandSurface,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  addButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.brand,
    borderRadius: 12,
  },
  addButtonText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.84,
  },
});
