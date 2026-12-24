import React from 'react';
import { Image, View } from 'react-native';
import { Text } from './ui';

/** App mark and name, used on the sign-in screens. */
export function Logo() {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="TrivioQ" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Image source={require('../../assets/logo.png')} style={{ width: 44, height: 44, borderRadius: 11 }} />
      <Text variant="h1">TrivioQ</Text>
    </View>
  );
}
