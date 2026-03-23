import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  compact?: boolean;
}

const QCORE_URL = 'https://www.qcorespa.com/';

export default function AppFooter({ compact = false }: Props) {
  const openQcore = () => {
    Linking.openURL(QCORE_URL).catch(() => {});
  };

  return (
    <View style={[s.wrap, compact && s.wrapCompact]}>
      <Pressable style={s.link} onPress={openQcore}>
        <View style={s.logoBox}>
          <Text style={s.logoText}>Q</Text>
        </View>
        <Text style={s.text}>
          Producto de <Text style={s.brandStrong}>QCORE SPA</Text> © 2026
        </Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    marginTop: 32,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#1c1714',
    alignItems: 'center',
  },
  wrapCompact: {
    marginTop: 20,
    paddingTop: 14,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
  },
  logoText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a89a8c',
    lineHeight: 17,
  },
  brandStrong: {
    color: '#d7dce8',
    fontWeight: '800',
  },
});