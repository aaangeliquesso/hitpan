import { Image, StyleSheet, View } from 'react-native';

interface BrandWordmarkProps {
  color?: 'burgundy' | 'white';
  width?: number;
  align?: 'left' | 'center';
}

const logos = {
  burgundy: require('../../../logo/burgundy-primary-logo.png'),
  white: require('../../../logo/white-primary-logo.png'),
};

export function BrandWordmark({
  color = 'burgundy',
  width = 112,
  align = 'center',
}: BrandWordmarkProps) {
  return (
    <View
      style={[
        styles.container,
        align === 'left' ? styles.left : styles.center,
        { width, height: width * 0.28 },
      ]}
    >
      <Image
        accessibilityLabel="hitpan"
        resizeMode="contain"
        source={logos[color]}
        style={styles.image}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
  },
  left: {
    alignSelf: 'flex-start',
  },
  center: {
    alignSelf: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
