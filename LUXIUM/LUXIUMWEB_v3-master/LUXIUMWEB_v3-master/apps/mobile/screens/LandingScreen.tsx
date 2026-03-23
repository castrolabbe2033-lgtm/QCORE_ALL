import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Logo from '../components/Logo';
import AppFooter from '../components/AppFooter';

interface Props {
  onNavigate: (screen: string) => void;
}

const STATS = [
  { value: '2.400+', label: 'Profesionales verificados' },
  { value: '98%', label: 'Satisfaccion de clientes' },
  { value: '< 90s', label: 'Tiempo promedio de match' },
  { value: '24/7', label: 'Disponibilidad operativa' },
];

const SERVICES = [
  { icon: '✂️', name: 'Corte', price: 'Desde $8.000' },
  { icon: '🧔', name: 'Barba', price: 'Desde $5.000' },
  { icon: '💇‍♀️', name: 'Alisado', price: 'Desde $25.000' },
  { icon: '💅', name: 'Manicure', price: 'Desde $12.000' },
  { icon: '🎨', name: 'Tintura', price: 'Desde $35.000' },
  { icon: '💆', name: 'Tratamiento capilar', price: 'Desde $18.000' },
];

const STEPS = [
  { num: '01', title: 'Elige tu servicio', desc: 'Explora el catalogo, compara precios y elige al profesional que mas te guste.' },
  { num: '02', title: 'Reserva o pide ahora', desc: 'Agenda hora en salon o solicita atencion inmediata a domicilio.' },
  { num: '03', title: 'Seguimiento en vivo', desc: 'Sigue al profesional con GPS en tiempo real hasta tu puerta.' },
  { num: '04', title: 'Paga y evalua', desc: 'Pago seguro integrado, comprobante automatico y sistema de resenas.' },
];

export default function LandingScreen({ onNavigate }: Props) {
  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      {/* ─── Navbar ─── */}
      <View style={s.nav}>
        <Logo size="md" />
        <View style={s.navRight}>
          <Pressable onPress={() => onNavigate('login')}>
            <Text style={s.navLink}>Iniciar sesion</Text>
          </Pressable>
          <Pressable style={s.navCta} onPress={() => onNavigate('login')}>
            <Text style={s.navCtaText}>Registrate</Text>
          </Pressable>
        </View>
      </View>

      {/* ─── Hero ─── */}
      <View style={s.hero}>
        <View style={s.heroContent}>
          <Text style={s.badge}>Santiago de Chile</Text>
          <Text style={s.heroTitle}>Belleza y barberia profesional donde tu quieras</Text>
          <Text style={s.heroSub}>
            Reserva en salon o pide a domicilio. Profesionales verificados, pago seguro y seguimiento GPS en tiempo real.
          </Text>
          <View style={s.heroCtas}>
            <Pressable style={s.btnPrimary} onPress={() => onNavigate('login')}>
              <Text style={s.btnPrimaryText}>Reservar ahora</Text>
            </Pressable>
            <Pressable style={s.btnOutline} onPress={() => onNavigate('login')}>
              <Text style={s.btnOutlineText}>Soy profesional</Text>
            </Pressable>
          </View>
        </View>
        <View style={s.heroVisual}>
          <View style={s.heroCard}>
            <Text style={s.heroCardIcon}>💈</Text>
            <Text style={s.heroCardTitle}>Servicio en camino</Text>
            <View style={s.heroCardBar}><View style={s.heroCardProgress} /></View>
            <Text style={s.heroCardEta}>ETA: 8 min</Text>
          </View>
        </View>
      </View>

      {/* ─── Stats ─── */}
      <View style={s.statsRow}>
        {STATS.map((stat) => (
          <View key={stat.label} style={s.statItem}>
            <Text style={s.statValue}>{stat.value}</Text>
            <Text style={s.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>

      {/* ─── Servicios ─── */}
      <View style={s.section}>
        <Text style={s.sectionEyebrow}>Catalogo</Text>
        <Text style={s.sectionTitle}>Servicios disponibles</Text>
        <View style={s.servicesGrid}>
          {SERVICES.map((svc) => (
            <Pressable key={svc.name} style={s.serviceCard} onPress={() => onNavigate('login')}>
              <Text style={s.serviceIcon}>{svc.icon}</Text>
              <Text style={s.serviceName}>{svc.name}</Text>
              <Text style={s.servicePrice}>{svc.price}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* ─── Como funciona ─── */}
      <View style={s.section}>
        <Text style={s.sectionEyebrow}>Proceso</Text>
        <Text style={s.sectionTitle}>Como funciona</Text>
        <View style={s.stepsGrid}>
          {STEPS.map((step) => (
            <View key={step.num} style={s.stepCard}>
              <Text style={s.stepNum}>{step.num}</Text>
              <Text style={s.stepTitle}>{step.title}</Text>
              <Text style={s.stepDesc}>{step.desc}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* ─── CTA final ─── */}
      <View style={s.ctaBlock}>
        <Text style={s.ctaTitle}>Empieza hoy mismo</Text>
        <Text style={s.ctaSub}>Unete como cliente o profesional y descubre una nueva forma de gestionar belleza y barberia.</Text>
        <View style={s.heroCtas}>
          <Pressable style={s.btnPrimary} onPress={() => onNavigate('login')}>
            <Text style={s.btnPrimaryText}>Comenzar gratis</Text>
          </Pressable>
        </View>
      </View>

      <AppFooter />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c0a09' },
  content: { paddingBottom: 0 },

  // Nav
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 18 },
  navRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  navLink: { fontSize: 15, fontWeight: '600', color: '#d4c8bc' },
  navCta: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, backgroundColor: '#f5a623' },
  navCtaText: { fontSize: 14, fontWeight: '800', color: '#0c0a09' },

  // Hero
  hero: { flexDirection: 'row', flexWrap: 'wrap', gap: 28, paddingHorizontal: 24, paddingTop: 48, paddingBottom: 56, maxWidth: 1200, alignSelf: 'center', width: '100%' },
  heroContent: { flexGrow: 1, flexBasis: 480, gap: 20, justifyContent: 'center' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: '#2a2118', fontSize: 13, fontWeight: '700', color: '#f5a623', overflow: 'hidden' },
  heroTitle: { fontSize: 48, lineHeight: 54, fontWeight: '900', color: '#faf6f1' },
  heroSub: { fontSize: 18, lineHeight: 28, color: '#a89a8c', maxWidth: 520 },
  heroCtas: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  btnPrimary: { paddingHorizontal: 28, paddingVertical: 16, borderRadius: 16, backgroundColor: '#f5a623' },
  btnPrimaryText: { fontSize: 16, fontWeight: '800', color: '#0c0a09' },
  btnOutline: { paddingHorizontal: 28, paddingVertical: 16, borderRadius: 16, borderWidth: 1.5, borderColor: '#5a4d40' },
  btnOutlineText: { fontSize: 16, fontWeight: '700', color: '#e8ddd2' },
  heroVisual: { flexGrow: 1, flexBasis: 320, alignItems: 'center', justifyContent: 'center' },
  heroCard: { width: '100%', maxWidth: 340, padding: 28, borderRadius: 28, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#3a2f26', gap: 12 },
  heroCardIcon: { fontSize: 40 },
  heroCardTitle: { fontSize: 18, fontWeight: '800', color: '#faf6f1' },
  heroCardBar: { height: 8, borderRadius: 4, backgroundColor: '#2a2118' },
  heroCardProgress: { width: '72%', height: 8, borderRadius: 4, backgroundColor: '#f5a623' },
  heroCardEta: { fontSize: 14, fontWeight: '700', color: '#f5a623' },

  // Stats
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 1, backgroundColor: '#1c1714', marginHorizontal: 24, borderRadius: 20, overflow: 'hidden', maxWidth: 1200, alignSelf: 'center', width: '100%' },
  statItem: { flexGrow: 1, flexBasis: 160, alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, backgroundColor: '#151110' },
  statValue: { fontSize: 28, fontWeight: '900', color: '#f5a623' },
  statLabel: { fontSize: 13, fontWeight: '600', color: '#a89a8c', marginTop: 4, textAlign: 'center' },

  // Sections
  section: { paddingHorizontal: 24, paddingTop: 64, maxWidth: 1200, alignSelf: 'center', width: '100%' },
  sectionEyebrow: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5, color: '#f5a623', marginBottom: 8, textTransform: 'uppercase' },
  sectionTitle: { fontSize: 34, fontWeight: '900', color: '#faf6f1', marginBottom: 28 },

  // Services grid
  servicesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  serviceCard: { flexGrow: 1, flexBasis: 160, padding: 22, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 8, alignItems: 'flex-start' },
  serviceIcon: { fontSize: 32 },
  serviceName: { fontSize: 17, fontWeight: '800', color: '#faf6f1' },
  servicePrice: { fontSize: 14, fontWeight: '600', color: '#c9a96e' },

  // Steps
  stepsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  stepCard: { flexGrow: 1, flexBasis: 240, padding: 26, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 10 },
  stepNum: { fontSize: 36, fontWeight: '900', color: '#f5a623' },
  stepTitle: { fontSize: 19, fontWeight: '800', color: '#faf6f1' },
  stepDesc: { fontSize: 15, lineHeight: 23, color: '#a89a8c' },

  // CTA
  ctaBlock: { marginTop: 64, marginHorizontal: 24, padding: 40, borderRadius: 28, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', alignItems: 'center', gap: 16, maxWidth: 1200, alignSelf: 'center', width: '100%' },
  ctaTitle: { fontSize: 32, fontWeight: '900', color: '#faf6f1', textAlign: 'center' },
  ctaSub: { fontSize: 16, lineHeight: 24, color: '#a89a8c', textAlign: 'center', maxWidth: 540 },

});
