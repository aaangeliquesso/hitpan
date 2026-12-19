import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { spacing } from '../ui/theme';

const FIELD_WARNING_COLOR = '#B7791F';

export function FieldWarning({ message }: { message: string }) {
  return (
    <View style={styles.warning}>
      <Ionicons
        color={FIELD_WARNING_COLOR}
        name="information-circle-outline"
        size={14}
      />
      <Text accessibilityRole="alert" style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 4,
  },
  text: {
    flexShrink: 1,
    color: FIELD_WARNING_COLOR,
    fontSize: 12,
  },
});
