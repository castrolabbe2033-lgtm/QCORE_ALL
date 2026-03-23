import { useState, useEffect } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import * as api from '../services/api';
import Logo from '../components/Logo';
import AppFooter from '../components/AppFooter';

interface Props { onLogout: () => void; }

const INVENTORY = [
  { id: 'i1', name: 'Shampoo profesional', stock: 3, min: 2, unit: 'unidades' },
  { id: 'i2', name: 'Crema para peinar', stock: 5, min: 2, unit: 'unidades' },
  { id: 'i3', name: 'Tinte negro', stock: 1, min: 3, unit: 'tubos' },
  { id: 'i4', name: 'Agua oxigenada 20v', stock: 2, min: 2, unit: 'litros' },
  { id: 'i5', name: 'Capa desechable', stock: 12, min: 10, unit: 'unidades' },
  { id: 'i6', name: 'Gel fijador', stock: 4, min: 2, unit: 'unidades' },
];

type Tab = 'inicio' | 'agenda' | 'ganancias' | 'inventario' | 'perfil';

export default function ProDashboard({ onLogout }: Props) {
  const [tab, setTab] = useState<Tab>('inicio');
  const [online, setOnline] = useState(true);
  const [inv, setInv] = useState(INVENTORY);
  const [profile, setProfile] = useState<any>(null);
  const [bookings, setBookings] = useState<api.BookingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getMe().then(setProfile).catch(() => {}),
      api.getProBookings().then(setBookings).catch(() => setBookings([])),
    ]).finally(() => setLoading(false));
  }, []);

  const reload = () => { api.getProBookings().then(setBookings).catch(() => {}); };

  const pendingRequests = bookings.filter(b => b.status === 'pending');
  const confirmedToday = bookings.filter(b => ['confirmed', 'in_progress'].includes(b.status));
  const completed = bookings.filter(b => b.status === 'completed');

  const totalEarnings = completed.reduce((sum, b) => sum + b.priceClp, 0);
  const formatPrice = (n: number) => `$${n.toLocaleString('es-CL')}`;
  const formatTime = (d: string) => new Date(d).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  const formatDate = (d: string) => new Date(d).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const handleAccept = async (id: string) => {
    try { await api.updateBookingStatus(id, 'confirmed'); reload(); } catch {}
  };
  const handleDecline = async (id: string) => {
    try { await api.updateBookingStatus(id, 'cancelled'); reload(); } catch {}
  };
  const useItem = (id: string) => setInv(prev => prev.map(i => i.id === id ? { ...i, stock: Math.max(0, i.stock - 1) } : i));

  if (loading) return <View style={s.root}><ActivityIndicator size="large" color="#f5a623" style={{ flex: 1 }} /></View>;

  const proName = profile ? profile.firstName : 'Profesional';
  const proInitial = proName[0]?.toUpperCase() || 'P';

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Logo size="sm" />
          <View>
            <Text style={s.greeting}>Hola, {proName} ✂️</Text>
            <Text style={s.location}>📍 Santiago</Text>
          </View>
        </View>
        <View style={s.onlineRow}>
          <Text style={s.onlineLabel}>{online ? 'Disponible' : 'Offline'}</Text>
          <Switch value={online} onValueChange={setOnline} trackColor={{ false: '#2a2118', true: '#14532d' }} thumbColor={online ? '#22c55e' : '#5a4d40'} />
        </View>
      </View>

      <ScrollView style={s.body} contentContainerStyle={s.bodyContent}>
        {/* ─── TAB: Inicio ─── */}
        {tab === 'inicio' && (
          <>
            {/* Status card */}
            <View style={[s.statusCard, online ? s.statusOnline : s.statusOffline]}>
              <View style={s.statusDot} />
              <Text style={s.statusText}>{online ? 'Estas recibiendo solicitudes' : 'Estas desconectado. Activa tu disponibilidad.'}</Text>
            </View>

            {/* Incoming requests */}
            {online && pendingRequests.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Solicitudes entrantes</Text>
                {pendingRequests.map(r => (
                  <View key={r.id} style={s.requestCard}>
                    <View style={s.requestTop}>
                      <Text style={s.requestClient}>{r.client?.firstName} {r.client?.lastName}</Text>
                      <Text style={s.requestPrice}>{formatPrice(r.priceClp)}</Text>
                    </View>
                    <Text style={s.requestMeta}>{r.serviceName} · {r.mode === 'delivery' ? 'Domicilio' : 'En salón'}</Text>
                    <View style={s.requestActions}>
                      <Pressable style={s.acceptBtn} onPress={() => handleAccept(r.id)}><Text style={s.acceptTxt}>Aceptar</Text></Pressable>
                      <Pressable style={s.declineBtn} onPress={() => handleDecline(r.id)}><Text style={s.declineTxt}>Rechazar</Text></Pressable>
                    </View>
                  </View>
                ))}
              </>
            )}
            {online && pendingRequests.length === 0 && (
              <View style={s.emptyCard}>
                <Text style={s.emptyIcon}>✅</Text>
                <Text style={s.emptyText}>Sin solicitudes pendientes</Text>
                <Text style={s.emptySub}>Las nuevas solicitudes aparecerán aquí automáticamente.</Text>
              </View>
            )}

            {/* Today summary */}
            <Text style={s.sectionTitle}>Resumen</Text>
            <View style={s.summaryGrid}>
              <View style={s.summaryCard}><Text style={s.summaryValue}>{formatPrice(totalEarnings)}</Text><Text style={s.summaryLabel}>Ganancias</Text></View>
              <View style={s.summaryCard}><Text style={s.summaryValue}>{confirmedToday.length}</Text><Text style={s.summaryLabel}>Citas activas</Text></View>
              <View style={s.summaryCard}><Text style={s.summaryValue}>{completed.length}</Text><Text style={s.summaryLabel}>Completados</Text></View>
              <View style={s.summaryCard}><Text style={s.summaryValue}>{pendingRequests.length}</Text><Text style={s.summaryLabel}>Pendientes</Text></View>
            </View>

            {/* Next appointment */}
            {confirmedToday.length > 0 && (
              <>
                <Text style={s.sectionTitle}>Próxima cita</Text>
                <View style={s.nextCard}>
                  <Text style={s.nextTime}>{formatTime(confirmedToday[0].scheduledAt)}</Text>
                  <View style={s.nextInfo}>
                    <Text style={s.nextClient}>{confirmedToday[0].client?.firstName} {confirmedToday[0].client?.lastName}</Text>
                    <Text style={s.nextService}>{confirmedToday[0].serviceName} · {confirmedToday[0].mode === 'delivery' ? 'Domicilio' : 'Salón'}</Text>
                  </View>
                  <Pressable style={s.navBtn}><Text style={s.navBtnTxt}>Navegar 🗺️</Text></Pressable>
                </View>
              </>
            )}
          </>
        )}

        {/* ─── TAB: Agenda ─── */}
        {tab === 'agenda' && (
          <>
            <Text style={s.pageTitle}>Agenda</Text>
            {[...confirmedToday, ...pendingRequests].length === 0 && <Text style={{ color: '#6b5e52', fontStyle: 'italic' }}>Sin citas programadas.</Text>}
            {[...confirmedToday, ...pendingRequests].map(appt => (
              <View key={appt.id} style={s.apptCard}>
                <View style={s.apptLeft}>
                  <Text style={s.apptTime}>{formatTime(appt.scheduledAt)}</Text>
                  <View style={[s.apptLine, appt.status === 'pending' && s.apptLinePending]} />
                </View>
                <View style={s.apptRight}>
                  <Text style={s.apptClient}>{appt.client?.firstName} {appt.client?.lastName}</Text>
                  <Text style={s.apptService}>{appt.serviceName}</Text>
                  <Text style={s.apptMode}>{appt.mode === 'delivery' ? 'Domicilio' : 'En salón'}</Text>
                  <View style={[s.apptBadge, appt.status === 'confirmed' ? s.apptBadgeOk : s.apptBadgePend]}>
                    <Text style={s.apptBadgeText}>{appt.status === 'confirmed' ? 'Confirmada' : 'Pendiente'}</Text>
                  </View>
                </View>
              </View>
            ))}
            <Pressable style={s.addBlockBtn}><Text style={s.addBlockTxt}>+ Bloquear horario</Text></Pressable>
          </>
        )}

        {/* ─── TAB: Ganancias ─── */}
        {tab === 'ganancias' && (
          <>
            <Text style={s.pageTitle}>Ganancias</Text>
            <View style={s.earningsHero}>
              <Text style={s.earningsLabel}>Total acumulado</Text>
              <Text style={s.earningsAmount}>{formatPrice(totalEarnings)}</Text>
              <Text style={s.earningsSub}>{completed.length} servicios completados</Text>
            </View>
            <View style={s.earningsGrid}>
              <View style={s.earnCard}><Text style={s.earnValue}>{completed.length}</Text><Text style={s.earnLabel}>Completados</Text></View>
              <View style={s.earnCard}><Text style={s.earnValue}>{pendingRequests.length}</Text><Text style={s.earnLabel}>Pendientes</Text></View>
              <View style={s.earnCard}><Text style={s.earnValue}>{confirmedToday.length}</Text><Text style={s.earnLabel}>Confirmados</Text></View>
              <View style={s.earnCard}><Text style={s.earnValue}>{bookings.length}</Text><Text style={s.earnLabel}>Total</Text></View>
            </View>
            <View style={s.payoutCard}>
              <Text style={s.payoutTitle}>Próximo pago estimado</Text>
              <Text style={s.payoutAmount}>{formatPrice(totalEarnings)}</Text>
              <Text style={s.payoutDate}>Liquidación según política de pagos</Text>
              <View style={s.payoutBar}><View style={[s.payoutFill, { width: completed.length > 0 ? '60%' : '0%' }]} /></View>
            </View>
          </>
        )}

        {/* ─── TAB: Inventario ─── */}
        {tab === 'inventario' && (
          <>
            <Text style={s.pageTitle}>Maletin movil</Text>
            <Text style={s.invSub}>Control de inventario de productos en tu maletín de trabajo.</Text>
            {inv.map(item => {
              const low = item.stock <= item.min;
              return (
                <View key={item.id} style={[s.invCard, low && s.invCardLow]}>
                  <View style={s.invInfo}>
                    <Text style={s.invName}>{item.name}</Text>
                    <Text style={[s.invStock, low && s.invStockLow]}>{item.stock} {item.unit} {low ? '⚠️ Stock bajo' : ''}</Text>
                  </View>
                  <View style={s.invActions}>
                    <Pressable style={s.useBtn} onPress={() => useItem(item.id)}><Text style={s.useBtnTxt}>Usar 1</Text></Pressable>
                  </View>
                </View>
              );
            })}
            <Pressable style={s.reorderBtn}><Text style={s.reorderTxt}>Solicitar reposicion</Text></Pressable>
          </>
        )}

        {/* ─── TAB: Perfil ─── */}
        {tab === 'perfil' && (
          <>
            <Text style={s.pageTitle}>Mi perfil profesional</Text>
            <View style={s.profileCard}>
              <View style={s.profileAvatar}><Text style={s.profileInit}>{proInitial}</Text></View>
              <Text style={s.profileName}>{profile ? `${profile.firstName} ${profile.lastName}` : 'Profesional'}</Text>
              <Text style={s.profileSpec}>{profile?.email || ''}</Text>
              <View style={s.profileStats}>
                <View style={s.profileStat}><Text style={s.profileStatVal}>{completed.length}</Text><Text style={s.profileStatLbl}>Servicios</Text></View>
                <View style={s.profileStat}><Text style={s.profileStatVal}>{bookings.length}</Text><Text style={s.profileStatLbl}>Total</Text></View>
                <View style={s.profileStat}><Text style={s.profileStatVal}>{formatPrice(totalEarnings)}</Text><Text style={s.profileStatLbl}>Ganado</Text></View>
              </View>
            </View>
            {['Datos y documentos', 'Zona de operacion', 'Servicios y precios', 'Horarios', 'Metodo de cobro', 'Soporte'].map(item => (
              <Pressable key={item} style={s.menuItem}><Text style={s.menuText}>{item}</Text><Text style={s.menuArrow}>›</Text></Pressable>
            ))}
            <Pressable style={s.logoutBtn} onPress={onLogout}><Text style={s.logoutTxt}>Cerrar sesion</Text></Pressable>
          </>
        )}

        <AppFooter compact />
      </ScrollView>

      {/* Bottom tabs */}
      <View style={s.tabBar}>
        {([
          ['inicio', '🏠', 'Inicio'],
          ['agenda', '📅', 'Agenda'],
          ['ganancias', '💰', 'Ganancias'],
          ['inventario', '🧳', 'Maletin'],
          ['perfil', '👤', 'Perfil'],
        ] as [Tab, string, string][]).map(([key, icon, label]) => (
          <Pressable key={key} style={s.tabItem} onPress={() => setTab(key)}>
            <Text style={[s.tabIcon, tab === key && s.tabOn]}>{icon}</Text>
            <Text style={[s.tabLabel, tab === key && s.tabLabelOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c0a09' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#1c1714' },
  greeting: { fontSize: 20, fontWeight: '800', color: '#faf6f1' },
  location: { fontSize: 13, color: '#a89a8c', marginTop: 2 },
  onlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  onlineLabel: { fontSize: 13, fontWeight: '700', color: '#a89a8c' },

  body: { flex: 1 },
  bodyContent: { padding: 20, paddingBottom: 24, gap: 16 },

  // Status
  statusCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, gap: 12 },
  statusOnline: { backgroundColor: '#14532d', borderWidth: 1, borderColor: '#166534' },
  statusOffline: { backgroundColor: '#2a2118', borderWidth: 1, borderColor: '#3a2f26' },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#22c55e' },
  statusText: { fontSize: 14, fontWeight: '600', color: '#d4c8bc', flex: 1 },

  // Requests
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#faf6f1', marginTop: 4 },
  requestCard: { padding: 18, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1.5, borderColor: '#f5a623', gap: 8 },
  requestTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  requestClient: { fontSize: 17, fontWeight: '800', color: '#faf6f1' },
  requestPrice: { fontSize: 17, fontWeight: '800', color: '#f5a623' },
  requestMeta: { fontSize: 13, color: '#a89a8c' },
  requestActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  acceptBtn: { flex: 1, height: 44, borderRadius: 14, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center' },
  acceptTxt: { fontSize: 15, fontWeight: '800', color: '#0c0a09' },
  declineBtn: { height: 44, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1, borderColor: '#5a4d40', alignItems: 'center', justifyContent: 'center' },
  declineTxt: { fontSize: 15, fontWeight: '600', color: '#a89a8c' },

  emptyCard: { padding: 28, borderRadius: 18, backgroundColor: '#1c1714', alignItems: 'center', gap: 8 },
  emptyIcon: { fontSize: 36 },
  emptyText: { fontSize: 16, fontWeight: '700', color: '#faf6f1' },
  emptySub: { fontSize: 13, color: '#a89a8c', textAlign: 'center' },

  // Summary
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: { flexGrow: 1, flexBasis: '45%', padding: 18, borderRadius: 16, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 4, alignItems: 'center' },
  summaryValue: { fontSize: 22, fontWeight: '900', color: '#f5a623' },
  summaryLabel: { fontSize: 12, fontWeight: '600', color: '#a89a8c' },

  // Next
  nextCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 14 },
  nextTime: { fontSize: 24, fontWeight: '900', color: '#f5a623' },
  nextInfo: { flex: 1, gap: 2 },
  nextClient: { fontSize: 16, fontWeight: '800', color: '#faf6f1' },
  nextService: { fontSize: 13, color: '#a89a8c' },
  navBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: '#2a2118' },
  navBtnTxt: { fontSize: 14, fontWeight: '700', color: '#f5a623' },

  // Agenda
  pageTitle: { fontSize: 24, fontWeight: '900', color: '#faf6f1' },
  apptCard: { flexDirection: 'row', gap: 14 },
  apptLeft: { alignItems: 'center', width: 50 },
  apptTime: { fontSize: 15, fontWeight: '800', color: '#f5a623' },
  apptLine: { flex: 1, width: 2, backgroundColor: '#2e251e', marginTop: 6, borderRadius: 1 },
  apptLinePending: { backgroundColor: '#5a4d40' },
  apptRight: { flex: 1, padding: 16, borderRadius: 16, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 4, marginBottom: 8 },
  apptClient: { fontSize: 16, fontWeight: '800', color: '#faf6f1' },
  apptService: { fontSize: 14, color: '#d4c8bc' },
  apptMode: { fontSize: 13, color: '#a89a8c' },
  apptBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginTop: 4 },
  apptBadgeOk: { backgroundColor: '#14532d' },
  apptBadgePend: { backgroundColor: '#78350f' },
  apptBadgeText: { fontSize: 12, fontWeight: '700', color: '#fde68a' },
  addBlockBtn: { alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: '#3a2f26', marginTop: 8 },
  addBlockTxt: { fontSize: 14, fontWeight: '700', color: '#f5a623' },

  // Ganancias
  earningsHero: { padding: 28, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#f5a623', alignItems: 'center', gap: 6 },
  earningsLabel: { fontSize: 14, fontWeight: '700', color: '#a89a8c' },
  earningsAmount: { fontSize: 40, fontWeight: '900', color: '#f5a623' },
  earningsSub: { fontSize: 14, color: '#a89a8c' },
  earningsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  earnCard: { flexGrow: 1, flexBasis: '45%', padding: 18, borderRadius: 16, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', alignItems: 'center', gap: 4 },
  earnValue: { fontSize: 20, fontWeight: '900', color: '#faf6f1' },
  earnLabel: { fontSize: 12, color: '#a89a8c' },
  payoutCard: { padding: 20, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 8 },
  payoutTitle: { fontSize: 16, fontWeight: '800', color: '#faf6f1' },
  payoutAmount: { fontSize: 24, fontWeight: '900', color: '#f5a623' },
  payoutDate: { fontSize: 13, color: '#a89a8c' },
  payoutBar: { height: 6, borderRadius: 3, backgroundColor: '#2a2118', marginTop: 4 },
  payoutFill: { height: 6, borderRadius: 3, backgroundColor: '#f5a623' },

  // Inventario
  invSub: { fontSize: 14, color: '#a89a8c' },
  invCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e' },
  invCardLow: { borderColor: '#92400e' },
  invInfo: { flex: 1, gap: 2 },
  invName: { fontSize: 15, fontWeight: '700', color: '#faf6f1' },
  invStock: { fontSize: 13, color: '#a89a8c' },
  invStockLow: { color: '#fbbf24' },
  invActions: { flexDirection: 'row', gap: 8 },
  useBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#2a2118' },
  useBtnTxt: { fontSize: 13, fontWeight: '700', color: '#f5a623' },
  reorderBtn: { alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16, backgroundColor: '#f5a623', marginTop: 8 },
  reorderTxt: { fontSize: 15, fontWeight: '800', color: '#0c0a09' },

  // Perfil
  profileCard: { padding: 24, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', alignItems: 'center', gap: 8 },
  profileAvatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center' },
  profileInit: { fontSize: 32, fontWeight: '900', color: '#0c0a09' },
  profileName: { fontSize: 20, fontWeight: '800', color: '#faf6f1' },
  profileSpec: { fontSize: 14, color: '#a89a8c' },
  profileStats: { flexDirection: 'row', gap: 24, marginTop: 12 },
  profileStat: { alignItems: 'center', gap: 2 },
  profileStatVal: { fontSize: 18, fontWeight: '900', color: '#f5a623' },
  profileStatLbl: { fontSize: 12, color: '#a89a8c' },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1c1714' },
  menuText: { fontSize: 16, fontWeight: '600', color: '#faf6f1' },
  menuArrow: { fontSize: 22, color: '#5a4d40' },
  logoutBtn: { height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: '#7f1d1d', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  logoutTxt: { fontSize: 15, fontWeight: '700', color: '#fca5a5' },

  // Tabs
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1c1714', backgroundColor: '#0c0a09', paddingBottom: 8, paddingTop: 8 },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { fontSize: 22 },
  tabOn: { transform: [{ scale: 1.15 }] },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#5a4d40' },
  tabLabelOn: { color: '#f5a623' },
});
