import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface RemoteImageProps {
  uri?: string | null;
  style: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  iconSize?: number;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
  backgroundColor?: string;
}

type ImageStatus = 'loading' | 'loaded' | 'error';

export function RemoteImage({
  uri,
  style,
  accessibilityLabel,
  iconSize = 30,
  resizeMode = 'cover',
  backgroundColor = '#F4F2EE',
}: RemoteImageProps) {
  const [status, setStatus] = useState<ImageStatus>(
    uri?.trim() ? 'loading' : 'error',
  );
  const opacity = useRef(new Animated.Value(0)).current;
  const flattenedStyle = StyleSheet.flatten(style);

  useEffect(() => {
    opacity.setValue(0);
    setStatus(uri?.trim() ? 'loading' : 'error');
  }, [uri, opacity]);

  useEffect(() => {
    if (!uri?.trim()) return;
    opacity.setValue(0);
  }, [uri, opacity]);

  const hasUri = Boolean(uri?.trim());

  return (
    <View
      key={uri ?? 'no-image'}
      style={[
        style,
        styles.container,
        {
          backgroundColor,
          borderRadius: flattenedStyle?.borderRadius,
        },
      ]}
    >
      {status !== 'loaded' || !hasUri ? (
        <View style={styles.placeholder}>
          <Ionicons
            color="#8A8A8A"
            name="image-outline"
            size={iconSize}
          />
        </View>
      ) : null}
      {hasUri ? (
        <Animated.Image
          accessibilityLabel={accessibilityLabel}
          onError={(event) => {
            console.error('RemoteImage failed to load', {
              uri,
              error: event.nativeEvent,
            });
            setStatus('error');
          }}
          onLoad={() => {
            opacity.setValue(1);
            setStatus('loaded');
          }}
          onLoadStart={() => {
            opacity.setValue(0);
            setStatus('loading');
          }}
          resizeMode={resizeMode}
          source={{ uri: uri as string }}
          style={[
            styles.image,
            {
              borderRadius: flattenedStyle?.borderRadius,
              opacity: status === 'loaded' ? 1 : 0,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  placeholder: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
});
