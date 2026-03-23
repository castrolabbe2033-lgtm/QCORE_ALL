import { Image, View, Text, StyleSheet } from 'react-native';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

const SIZES = {
  sm: { icon: 24, text: 16, tagline: 7, gap: 6 },
  md: { icon: 34, text: 22, tagline: 9, gap: 8 },
  lg: { icon: 48, text: 36, tagline: 11, gap: 10 },
};

const faviconImg = require('../assets/favicon.png');

export default function Logo({ size = 'md', showTagline = false }: Props) {
  const s = SIZES[size];
  return (
    <View style={styles.row}>
      <Image source={faviconImg} style={{ width: s.icon, height: s.icon, borderRadius: s.icon * 0.22 }} />
      <View style={{ marginLeft: s.gap }}>
        <Text style={[styles.brand, { fontSize: s.text, lineHeight: s.text + 4 }]}>LUXIUM</Text>
        {showTagline && (
          <Text style={[styles.tagline, { fontSize: s.tagline }]}>BELLEZA & ESTILO</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  brand: { fontWeight: '900', color: '#f5a623', letterSpacing: 2 },
  tagline: { fontWeight: '600', color: '#a89a8c', letterSpacing: 3, marginTop: -1 },
});
