import { useState, useEffect, useCallback } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as api from '../services/api';
import WebMap, { MapMarker } from '../components/WebMap';
import Logo from '../components/Logo';
import AppFooter from '../components/AppFooter';

interface Props { onLogout: () => void; }

type Tab = 'inicio' | 'buscar' | 'reservas' | 'historial' | 'perfil';
type SearchView = 'list' | 'map';

const SANTIAGO_CENTER = { lat: -33.4489, lng: -70.6693 };
const RADIUS_OPTIONS = [5, 10, 20, 50];

export default function ClientDashboard({ onLogout }: Props) {
  const [tab, setTab] = useState<Tab>('inicio');
  const [trackingOpen, setTrackingOpen] = useState(false);

  // Data
  const [categories, setCategories] = useState<api.ServiceCategory[]>([]);
  const [professionals, setProfessionals] = useState<api.Professional[]>([]);
  const [services, setServices] = useState<api.ServiceItem[]>([]);
  const [bookings, setBookings] = useState<api.BookingItem[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Nearby results (grouped services by professional)
  const [nearbyResults, setNearbyResults] = useState<api.NearbyProfessionalResult[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  // Search state
  const [searchView, setSearchView] = useState<SearchView>('list');
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [searchRadius, setSearchRadius] = useState(20);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPro, setSelectedPro] = useState<api.Professional | null>(null);
  const [selectedProServices, setSelectedProServices] = useState<api.NearbyProfessionalResult['services']>([]);

  // Booking modal state
  const [bookingModal, setBookingModal] = useState(false);
  const [bookPro, setBookPro] = useState<api.Professional | null>(null);
  const [bookService, setBookService] = useState<{ id: string; name: string; priceClp: number; durationMinutes: number } | null>(null);
  const [bookMode, setBookMode] = useState<'in_salon' | 'delivery'>('in_salon');
  const [bookDate, setBookDate] = useState('');
  const [bookTime, setBookTime] = useState('');
  const [bookAddress, setBookAddress] = useState('');
  const [bookNotes, setBookNotes] = useState('');
  const [bookLoading, setBookLoading] = useState(false);
  const [bookError, setBookError] = useState('');
  const [bookSuccess, setBookSuccess] = useState(false);

  // Pro detail modal
  const [proDetailModal, setProDetailModal] = useState(false);

  // Profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editFirst, setEditFirst] = useState('');
  const [editLast, setEditLast] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // Get user geolocation
  useEffect(() => {
    if (Platform.OS === 'web' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => setUserLocation(SANTIAGO_CENTER),
        { timeout: 5000 }
      );
    } else {
      setUserLocation(SANTIAGO_CENTER);
    }
  }, []);

  // Initial data load
  useEffect(() => {
    Promise.all([
      api.getCategories().then(setCategories),
      api.getServices().then(setServices),
      api.getClientBookings().then(setBookings).catch(() => {}),
      api.getMe().then(setProfile).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  // Load professionals (re-fetch when location or category changes)
  const loadProfessionals = useCallback(() => {
    const filters: any = {};
    if (selectedCat) {
      const catName = categories.find(c => c.id === selectedCat)?.name;
      if (catName) filters.specialty = catName;
    }
    if (userLocation) {
      filters.lat = userLocation.lat;
      filters.lng = userLocation.lng;
      filters.radius = searchRadius;
    }
    api.getProfessionals(filters).then(setProfessionals).catch(() => {});
  }, [selectedCat, userLocation, categories, searchRadius]);

  useEffect(() => { loadProfessionals(); }, [loadProfessionals]);

  // Load nearby services (grouped by professional)
  const loadNearbyServices = useCallback(() => {
    if (!userLocation) return;
    setNearbyLoading(true);
    api.getNearbyServices({
      lat: userLocation.lat,
      lng: userLocation.lng,
      radius: searchRadius,
      categoryId: selectedCat || undefined,
    }).then(setNearbyResults).catch(() => setNearbyResults([])).finally(() => setNearbyLoading(false));
  }, [userLocation, searchRadius, selectedCat]);

  useEffect(() => { loadNearbyServices(); }, [loadNearbyServices]);

  const reload = () => {
    api.getClientBookings().then(setBookings).catch(() => {});
    loadProfessionals();
    loadNearbyServices();
  };

  const upcoming = bookings.filter(b => ['pending', 'confirmed', 'in_progress'].includes(b.status));
  const history = bookings.filter(b => ['completed', 'cancelled'].includes(b.status));
  const activeBooking = bookings.find(b => b.status === 'in_progress');

  const formatPrice = (n: number) => `$${n.toLocaleString('es-CL')}`;
  const formatDate = (d: string) => new Date(d).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const statusLabel: Record<string, string> = { pending: 'Pendiente', confirmed: 'Confirmada', in_progress: 'En curso', completed: 'Completada', cancelled: 'Cancelada' };
  const statusColor: Record<string, string> = { pending: '#a16207', confirmed: '#15803d', in_progress: '#0369a1', completed: '#166534', cancelled: '#991b1b' };

  // Open pro detail with their nearby services
  const openProDetail = (pro: api.Professional, proSvcs?: api.NearbyProfessionalResult['services']) => {
    setSelectedPro(pro);
    // Use nearby services if provided, otherwise fallback to catalog
    if (proSvcs) {
      setSelectedProServices(proSvcs);
    } else {
      const fallback = services.filter(s => s.professional?.id === pro.id).map(s => ({
        id: s.id, name: s.name, description: s.description,
        priceClp: s.priceClp, durationMinutes: s.durationMinutes,
        categoryId: s.category?.id ?? null, categoryName: s.category?.name ?? null,
      }));
      setSelectedProServices(fallback);
    }
    setProDetailModal(true);
  };

  // Start booking flow
  const startBooking = (pro: api.Professional, svc: { id: string; name: string; priceClp: number; durationMinutes: number }) => {
    setBookPro(pro);
    setBookService(svc);
    setBookMode(pro.offersDelivery ? 'delivery' : 'in_salon');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setBookDate(tomorrow.toISOString().split('T')[0]);
    setBookTime('10:00');
    setBookAddress(pro.address || '');
    setBookNotes('');
    setBookError('');
    setBookSuccess(false);
    setProDetailModal(false);
    setBookingModal(true);
  };

  // Submit booking
  const submitBooking = async () => {
    if (!bookPro || !bookService) return;
    if (!bookDate || !bookTime) { setBookError('Selecciona fecha y hora'); return; }
    if (bookMode === 'delivery' && !bookAddress.trim()) { setBookError('Ingresa la dirección para el servicio a domicilio'); return; }
    setBookLoading(true);
    setBookError('');
    try {
      const scheduledAt = new Date(`${bookDate}T${bookTime}:00`).toISOString();
      await api.createBooking({
        professionalId: bookPro.id,
        serviceId: bookService.id,
        serviceName: bookService.name,
        priceClp: bookService.priceClp,
        mode: bookMode,
        scheduledAt,
        address: bookMode === 'delivery' ? bookAddress : bookPro.address || undefined,
        notes: bookNotes || undefined,
      });
      setBookSuccess(true);
      reload();
    } catch (err: any) {
      setBookError(err.message || 'Error al crear la reserva');
    } finally {
      setBookLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    try { await api.updateBookingStatus(id, 'cancelled'); reload(); } catch {}
  };

  // Save profile edits
  const saveProfile = async () => {
    setProfileSaving(true);
    setProfileMsg('');
    try {
      const updated = await api.updateProfile({
        firstName: editFirst,
        lastName: editLast,
        phone: editPhone,
      });
      setProfile(updated);
      setEditingProfile(false);
      setProfileMsg('Perfil actualizado');
      setTimeout(() => setProfileMsg(''), 3000);
    } catch (err: any) {
      setProfileMsg(err.message || 'Error al guardar');
    } finally {
      setProfileSaving(false);
    }
  };

  const openEditProfile = () => {
    setEditFirst(profile?.firstName || '');
    setEditLast(profile?.lastName || '');
    setEditPhone(profile?.phone || '');
    setProfileMsg('');
    setEditingProfile(true);
  };

  // Map markers from nearby results
  const mapMarkers: MapMarker[] = nearbyResults
    .filter(r => r.professional.latitude && r.professional.longitude)
    .map(r => ({
      id: r.professional.id,
      lat: r.professional.latitude!,
      lng: r.professional.longitude!,
      label: `${r.professional.firstName} ${r.professional.lastName} — ⭐${r.professional.rating} · ${r.services.length} servicio(s)`,
      emoji: r.professional.specialties?.includes('Maquillaje') ? '💄' : r.professional.specialties?.includes('Manicure') ? '💅' : '✂️',
    }));

  // Fallback markers from professionals list
  const proMapMarkers: MapMarker[] = professionals
    .filter(p => p.latitude && p.longitude)
    .map(p => ({
      id: p.id,
      lat: p.latitude!,
      lng: p.longitude!,
      label: `${p.firstName} ${p.lastName} — ⭐${p.rating}`,
      emoji: p.specialties?.includes('Maquillaje') ? '💄' : p.specialties?.includes('Manicure') ? '💅' : '✂️',
    }));

  const activeMarkers = nearbyResults.length > 0 ? mapMarkers : proMapMarkers;

  const proServices = (proId: string) => services.filter(s => s.professional?.id === proId);

  if (loading) return <View style={s.root}><ActivityIndicator size="large" color="#f5a623" style={{ flex: 1 }} /></View>;

  const userName = profile ? profile.firstName : 'Cliente';
  const userInitial = userName[0]?.toUpperCase() || 'C';

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Logo size="sm" />
          <View>
            <Text style={s.greeting}>Hola, {userName} 👋</Text>
            <Text style={s.location}>📍 {userLocation ? 'Santiago, Chile' : 'Obteniendo ubicación...'}</Text>
          </View>
        </View>
        <Pressable style={s.avatarBtn} onPress={() => setTab('perfil')}><Text style={s.avatarText}>{userInitial}</Text></Pressable>
      </View>

      <ScrollView style={s.body} contentContainerStyle={s.bodyContent}>
        {/* ─── TAB: Inicio ─── */}
        {tab === 'inicio' && (
          <>
            {activeBooking && !trackingOpen ? (
              <Pressable style={s.activeBanner} onPress={() => setTrackingOpen(true)}>
                <View style={s.activeDot} /><View style={{ flex: 1 }}>
                  <Text style={s.activeTitle}>Servicio en curso</Text>
                  <Text style={s.activeSub}>{activeBooking.serviceName}</Text>
                </View><Text style={s.activeArrow}>→</Text>
              </Pressable>
            ) : activeBooking && trackingOpen ? (
              <View style={s.trackingCard}>
                <View style={s.trackingHeader}>
                  <Text style={s.trackingTitle}>Seguimiento en vivo</Text>
                  <Pressable onPress={() => setTrackingOpen(false)}><Text style={s.trackingClose}>✕</Text></Pressable>
                </View>
                <WebMap center={userLocation || SANTIAGO_CENTER} markers={activeMarkers.filter(m => m.id === activeBooking.professionalId)} userLocation={userLocation} height={200} />
                <View style={s.trackingInfo}>
                  <View style={s.trackingRow}><Text style={s.trackingLabel}>Servicio</Text><Text style={s.trackingValue}>{activeBooking.serviceName}</Text></View>
                  <View style={s.trackingRow}><Text style={s.trackingLabel}>Precio</Text><Text style={s.trackingValueHL}>{formatPrice(activeBooking.priceClp)}</Text></View>
                  <View style={s.progressBar}><View style={[s.progressFill, { width: '72%' }]} /></View>
                </View>
                <View style={s.trackingActions}>
                  <Pressable style={s.btnChat}><Text style={s.btnChatTxt}>💬 Chat</Text></Pressable>
                  <Pressable style={s.btnSos}><Text style={s.btnSosTxt}>🆘 SOS</Text></Pressable>
                </View>
              </View>
            ) : null}

            {/* Solicitar servicio - main CTA */}
            <Text style={s.sectionTitle}>Solicitar servicio</Text>
            <Text style={s.sectionSubtitle}>Elige una categoría y encuentra profesionales cerca de ti</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.catScrollHoriz} contentContainerStyle={s.catRowHoriz}>
              {categories.map(c => (
                <Pressable
                  key={c.id}
                  style={s.catCardLg}
                  onPress={() => { setSelectedCat(c.id); setTab('buscar'); }}
                >
                  <Text style={s.catCardIcon}>{c.icon || '✂️'}</Text>
                  <Text style={s.catCardLabel}>{c.name}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={s.quickGrid}>
              <Pressable style={s.quickCard} onPress={() => setTab('buscar')}><Text style={s.quickIcon}>🔍</Text><Text style={s.quickLabel}>Buscar todos</Text></Pressable>
              <Pressable style={s.quickCard} onPress={() => { setTab('buscar'); setSearchView('map'); }}><Text style={s.quickIcon}>🗺️</Text><Text style={s.quickLabel}>Ver en mapa</Text></Pressable>
              <Pressable style={s.quickCard} onPress={() => setTab('reservas')}><Text style={s.quickIcon}>📅</Text><Text style={s.quickLabel}>Mis citas</Text></Pressable>
              <Pressable style={s.quickCard} onPress={() => setTab('historial')}><Text style={s.quickIcon}>⭐</Text><Text style={s.quickLabel}>Historial</Text></Pressable>
            </View>

            <Text style={s.sectionTitle}>Próximas citas ({upcoming.length})</Text>
            {upcoming.length === 0 && <Text style={s.emptyText}>No tienes citas programadas. ¡Busca un profesional!</Text>}
            {upcoming.map(b => (
              <View key={b.id} style={s.bookingCard}>
                <View style={s.bookingTop}>
                  <Text style={s.bookingService}>{b.serviceName}</Text>
                  <View style={[s.statusBadge, { backgroundColor: statusColor[b.status] + '33' }]}>
                    <Text style={[s.statusText, { color: statusColor[b.status] }]}>{statusLabel[b.status]}</Text>
                  </View>
                </View>
                <Text style={s.bookingMeta}>{formatPrice(b.priceClp)} · {formatDate(b.scheduledAt)} · {b.mode === 'delivery' ? '🏠 Domicilio' : '💈 En salón'}</Text>
                {b.address && <Text style={s.bookingAddr}>📍 {b.address}</Text>}
              </View>
            ))}

            <Text style={s.sectionTitle}>Cerca de ti</Text>
            <WebMap center={userLocation || SANTIAGO_CENTER} markers={activeMarkers} userLocation={userLocation} height={220} onMarkerPress={(id) => {
              const r = nearbyResults.find(rr => rr.professional.id === id);
              if (r) openProDetail(r.professional, r.services);
              else { const p = professionals.find(pp => pp.id === id); if (p) openProDetail(p); }
            }} />
            <Text style={s.mapHint}>{nearbyResults.length || professionals.length} profesionales disponibles · Toca un punto para ver detalles</Text>
          </>
        )}

        {/* ─── TAB: Buscar ─── */}
        {tab === 'buscar' && (
          <>
            <View style={s.searchHeader}>
              <Text style={s.pageTitle}>Buscar servicio</Text>
              <View style={s.viewToggle}>
                <Pressable style={[s.viewBtn, searchView === 'list' && s.viewBtnOn]} onPress={() => setSearchView('list')}>
                  <Text style={[s.viewBtnTxt, searchView === 'list' && s.viewBtnTxtOn]}>📋 Lista</Text>
                </Pressable>
                <Pressable style={[s.viewBtn, searchView === 'map' && s.viewBtnOn]} onPress={() => setSearchView('map')}>
                  <Text style={[s.viewBtnTxt, searchView === 'map' && s.viewBtnTxtOn]}>🗺️ Mapa</Text>
                </Pressable>
              </View>
            </View>

            {/* Category chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.catScroll} contentContainerStyle={s.catRow}>
              <Pressable style={[s.catChip, !selectedCat && s.catChipOn]} onPress={() => setSelectedCat(null)}>
                <Text style={[s.catText, !selectedCat && s.catTextOn]}>Todos</Text>
              </Pressable>
              {categories.map(c => (
                <Pressable key={c.id} style={[s.catChip, c.id === selectedCat && s.catChipOn]} onPress={() => setSelectedCat(prev => prev === c.id ? null : c.id)}>
                  <Text style={[s.catText, c.id === selectedCat && s.catTextOn]}>{c.icon} {c.name}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Radius selector */}
            <View style={s.radiusRow}>
              <Text style={s.radiusLabel}>Radio de búsqueda:</Text>
              {RADIUS_OPTIONS.map(r => (
                <Pressable
                  key={r}
                  style={[s.radiusChip, searchRadius === r && s.radiusChipOn]}
                  onPress={() => setSearchRadius(r)}
                >
                  <Text style={[s.radiusText, searchRadius === r && s.radiusTextOn]}>{r}km</Text>
                </Pressable>
              ))}
            </View>

            {searchView === 'map' ? (
              <>
                <WebMap center={userLocation || SANTIAGO_CENTER} markers={activeMarkers} userLocation={userLocation} height={380} onMarkerPress={(id) => {
                  const r = nearbyResults.find(rr => rr.professional.id === id);
                  if (r) openProDetail(r.professional, r.services);
                  else { const p = professionals.find(pp => pp.id === id); if (p) openProDetail(p); }
                }} />
                <Text style={s.mapHint}>{nearbyResults.length || professionals.length} profesionales en {searchRadius}km · Toca un marcador para ver servicios</Text>
              </>
            ) : (
              <>
                {nearbyLoading && <ActivityIndicator color="#f5a623" style={{ marginVertical: 12 }} />}
                <Text style={s.resultCount}>
                  {nearbyResults.length > 0
                    ? `${nearbyResults.length} profesionales con servicios a menos de ${searchRadius}km (ordenados por cercanía)`
                    : `${professionals.length} profesionales encontrados ${userLocation ? '(ordenados por cercanía)' : ''}`
                  }
                </Text>
                {nearbyResults.length > 0 ? (
                  /* Nearby results grouped by professional with their services */
                  nearbyResults.map(({ professional: p, services: svcs }) => (
                    <Pressable key={p.id} style={s.proCard} onPress={() => openProDetail(p, svcs)}>
                      <View style={s.proAvatar}><Text style={s.proInitial}>{p.firstName[0]}</Text></View>
                      <View style={s.proInfo}>
                        <View style={s.proNameRow}>
                          <Text style={s.proName}>{p.firstName} {p.lastName}</Text>
                          {p.isVerified && <Text style={s.verifiedBadge}>✓</Text>}
                          {p.isOnline && <View style={s.onlineDot} />}
                        </View>
                        <Text style={s.proSpec}>{p.specialties?.join(' · ') || 'General'}</Text>
                        <Text style={s.proMeta}>
                          ⭐ {p.rating} ({p.totalReviews}) · {p.commune}
                          {p.offersDelivery ? ' · 🏠 A domicilio' : ''}
                        </Text>
                        {p.distanceKm != null && (
                          <Text style={s.proDistance}>📍 {p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)}m` : `${p.distanceKm.toFixed(1)}km`} de ti</Text>
                        )}
                        <Text style={s.proSvcCount}>{svcs.length} servicio{svcs.length !== 1 ? 's' : ''} · Desde {formatPrice(Math.min(...svcs.map(sv => sv.priceClp)))}</Text>
                      </View>
                      <Text style={s.proArrow}>›</Text>
                    </Pressable>
                  ))
                ) : (
                  /* Fallback to professionals list */
                  professionals.map(p => {
                    const psvcs = proServices(p.id);
                    const minPrice = psvcs.length > 0 ? Math.min(...psvcs.map(sv => sv.priceClp)) : 0;
                    return (
                      <Pressable key={p.id} style={s.proCard} onPress={() => openProDetail(p)}>
                        <View style={s.proAvatar}><Text style={s.proInitial}>{p.firstName[0]}</Text></View>
                        <View style={s.proInfo}>
                          <View style={s.proNameRow}>
                            <Text style={s.proName}>{p.firstName} {p.lastName}</Text>
                            {p.isVerified && <Text style={s.verifiedBadge}>✓</Text>}
                            {p.isOnline && <View style={s.onlineDot} />}
                          </View>
                          <Text style={s.proSpec}>{p.specialties?.join(' · ') || 'General'}</Text>
                          <Text style={s.proMeta}>
                            ⭐ {p.rating} ({p.totalReviews}) · {p.commune}
                            {p.offersDelivery ? ' · 🏠' : ''}
                          </Text>
                          {p.distanceKm != null && <Text style={s.proDistance}>📍 {p.distanceKm < 1 ? `${Math.round(p.distanceKm * 1000)}m` : `${p.distanceKm.toFixed(1)}km`}</Text>}
                          {minPrice > 0 && <Text style={s.proPrice}>Desde {formatPrice(minPrice)}</Text>}
                        </View>
                        <Text style={s.proArrow}>›</Text>
                      </Pressable>
                    );
                  })
                )}
              </>
            )}
          </>
        )}

        {/* ─── TAB: Reservas ─── */}
        {tab === 'reservas' && (
          <>
            <Text style={s.pageTitle}>Mis reservas ({upcoming.length})</Text>
            {upcoming.length === 0 && <Text style={s.emptyText}>No tienes reservas activas.</Text>}
            {upcoming.map(b => (
              <View key={b.id} style={s.bookingCardFull}>
                <View style={s.bookingTop}>
                  <Text style={s.bookingService}>{b.serviceName}</Text>
                  <View style={[s.statusBadge, { backgroundColor: statusColor[b.status] + '33' }]}>
                    <Text style={[s.statusText, { color: statusColor[b.status] }]}>{statusLabel[b.status]}</Text>
                  </View>
                </View>
                <Text style={s.bookingMeta}>{formatPrice(b.priceClp)} · {formatDate(b.scheduledAt)} · {b.mode === 'delivery' ? '🏠 Domicilio' : '💈 En salón'}</Text>
                {b.address && <Text style={s.bookingAddr}>📍 {b.address}</Text>}
                {b.notes && <Text style={s.bookingNotes}>📝 {b.notes}</Text>}
                {b.professional && <Text style={s.bookingPro}>👤 {b.professional.user.firstName} {b.professional.user.lastName}</Text>}
                <View style={s.bookingActions}>
                  {b.status !== 'in_progress' && (
                    <Pressable style={s.bookingBtnCancel} onPress={() => handleCancel(b.id)}>
                      <Text style={s.bookingBtnCancelTxt}>Cancelar</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </>
        )}

        {/* ─── TAB: Historial ─── */}
        {tab === 'historial' && (
          <>
            <Text style={s.pageTitle}>Historial ({history.length})</Text>
            {history.length === 0 && <Text style={s.emptyText}>Aún no tienes servicios completados.</Text>}
            {history.map(h => (
              <View key={h.id} style={s.histCard}>
                <View style={s.histTop}>
                  <Text style={s.histService}>{h.serviceName}</Text>
                  <Text style={s.histTotal}>{formatPrice(h.priceClp)}</Text>
                </View>
                <Text style={s.histMeta}>{formatDate(h.scheduledAt)} · {h.mode === 'delivery' ? 'Domicilio' : 'Salón'} · {statusLabel[h.status]}</Text>
                {h.rating ? <Text style={s.histStars}>{'⭐'.repeat(h.rating)}{'☆'.repeat(5 - h.rating)}</Text> : null}
                {h.review ? <Text style={s.histReview}>"{h.review}"</Text> : null}
                {!h.rating && h.status === 'completed' && (
                  <Pressable style={s.histBtn}><Text style={s.histBtnTxt}>Dejar reseña</Text></Pressable>
                )}
              </View>
            ))}
          </>
        )}

        {/* ─── TAB: Perfil ─── */}
        {tab === 'perfil' && (
          <>
            <Text style={s.pageTitle}>Mi perfil</Text>

            {!editingProfile ? (
              <>
                <View style={s.profileCard}>
                  <View style={s.profileAvatarLg}><Text style={s.profileInitial}>{userInitial}</Text></View>
                  <Text style={s.profileName}>{profile ? `${profile.firstName} ${profile.lastName}` : 'Cliente'}</Text>
                  <Text style={s.profileEmail}>{profile?.email || ''}</Text>
                  {profile?.phone && <Text style={s.profilePhone}>📱 {profile.phone}</Text>}
                  <View style={s.profileRoleBadge}>
                    <Text style={s.profileRoleText}>👤 Cliente</Text>
                  </View>
                  <Pressable style={s.editProfileBtn} onPress={openEditProfile}>
                    <Text style={s.editProfileBtnTxt}>✏️ Editar perfil</Text>
                  </Pressable>
                </View>

                {profileMsg ? <Text style={s.profileSuccessMsg}>{profileMsg}</Text> : null}

                <View style={s.profileStatsRow}>
                  <View style={s.profileStatCard}>
                    <Text style={s.profileStatNum}>{bookings.length}</Text>
                    <Text style={s.profileStatLabel}>Reservas</Text>
                  </View>
                  <View style={s.profileStatCard}>
                    <Text style={s.profileStatNum}>{history.filter(h => h.status === 'completed').length}</Text>
                    <Text style={s.profileStatLabel}>Completadas</Text>
                  </View>
                  <View style={s.profileStatCard}>
                    <Text style={s.profileStatNum}>{history.filter(h => h.rating).length}</Text>
                    <Text style={s.profileStatLabel}>Reseñas</Text>
                  </View>
                </View>

                {['Direcciones guardadas', 'Métodos de pago', 'Notificaciones', 'Soporte y ayuda', 'Términos y condiciones'].map(item => (
                  <Pressable key={item} style={s.menuItem}><Text style={s.menuText}>{item}</Text><Text style={s.menuArrow}>›</Text></Pressable>
                ))}
                <Pressable style={s.logoutBtn} onPress={onLogout}><Text style={s.logoutTxt}>Cerrar sesión</Text></Pressable>
              </>
            ) : (
              /* Editing profile mode */
              <View style={s.editProfileCard}>
                <Text style={s.editProfileTitle}>Editar datos personales</Text>

                <Text style={s.formLabel}>Nombre</Text>
                <TextInput style={s.input} value={editFirst} onChangeText={setEditFirst} placeholder="Tu nombre" placeholderTextColor="#6b5e52" />

                <Text style={s.formLabel}>Apellido</Text>
                <TextInput style={s.input} value={editLast} onChangeText={setEditLast} placeholder="Tu apellido" placeholderTextColor="#6b5e52" />

                <Text style={s.formLabel}>Teléfono</Text>
                <TextInput style={s.input} value={editPhone} onChangeText={setEditPhone} placeholder="+56 9 XXXX XXXX" placeholderTextColor="#6b5e52" keyboardType="phone-pad" />

                <Text style={s.formLabel}>Email</Text>
                <View style={[s.input, s.inputDisabled]}>
                  <Text style={s.inputDisabledText}>{profile?.email || ''}</Text>
                </View>

                {profileMsg ? <Text style={s.profileErrorMsg}>{profileMsg}</Text> : null}

                <View style={s.editBtnsRow}>
                  <Pressable style={s.editCancelBtn} onPress={() => setEditingProfile(false)}>
                    <Text style={s.editCancelBtnTxt}>Cancelar</Text>
                  </Pressable>
                  <Pressable style={s.editSaveBtn} onPress={saveProfile} disabled={profileSaving}>
                    {profileSaving ? <ActivityIndicator color="#0c0a09" /> : <Text style={s.editSaveBtnTxt}>Guardar cambios</Text>}
                  </Pressable>
                </View>
              </View>
            )}
          </>
        )}

        <AppFooter compact />
      </ScrollView>

      {/* ─── MODAL: Professional Detail ─── */}
      <Modal visible={proDetailModal} transparent animationType="slide" onRequestClose={() => setProDetailModal(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Pressable style={s.modalClose} onPress={() => setProDetailModal(false)}><Text style={s.modalCloseTxt}>✕</Text></Pressable>
            {selectedPro && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={s.modalProHeader}>
                  <View style={s.proAvatarLg}><Text style={s.proInitialLg}>{selectedPro.firstName[0]}</Text></View>
                  <View style={{ flex: 1 }}>
                    <View style={s.proNameRow}>
                      <Text style={s.modalProName}>{selectedPro.firstName} {selectedPro.lastName}</Text>
                      {selectedPro.isVerified && <Text style={s.verifiedBadge}>✓</Text>}
                    </View>
                    <Text style={s.modalProSpec}>{selectedPro.specialties?.join(' · ')}</Text>
                    <Text style={s.modalProMeta}>⭐ {selectedPro.rating} ({selectedPro.totalReviews}) · {selectedPro.commune}</Text>
                    {selectedPro.distanceKm != null && <Text style={s.proDistance}>📍 a {selectedPro.distanceKm < 1 ? `${Math.round(selectedPro.distanceKm * 1000)}m` : `${selectedPro.distanceKm.toFixed(1)}km`} de ti</Text>}
                  </View>
                </View>
                {selectedPro.bio ? <Text style={s.modalBio}>{selectedPro.bio}</Text> : null}
                {selectedPro.address && <Text style={s.modalAddress}>📍 {selectedPro.address}</Text>}
                <View style={s.modalTags}>
                  {selectedPro.offersDelivery && <View style={s.tag}><Text style={s.tagTxt}>🏠 A domicilio</Text></View>}
                  {selectedPro.isOnline && <View style={[s.tag, s.tagGreen]}><Text style={s.tagTxt}>🟢 Disponible ahora</Text></View>}
                </View>

                {/* Map showing this professional */}
                {selectedPro.latitude && selectedPro.longitude && (
                  <WebMap center={{ lat: selectedPro.latitude, lng: selectedPro.longitude }} markers={[{
                      id: selectedPro.id, lat: selectedPro.latitude, lng: selectedPro.longitude,
                      label: `${selectedPro.firstName} ${selectedPro.lastName}`,
                  }]} userLocation={userLocation} height={180} zoom={14} />
                )}

                <Text style={s.modalSectionTitle}>Servicios disponibles ({selectedProServices.length})</Text>
                {selectedProServices.length === 0 && <Text style={s.emptyText}>No hay servicios publicados.</Text>}
                {selectedProServices.map(svc => (
                  <View key={svc.id} style={s.svcCard}>
                    <View style={s.svcInfo}>
                      <Text style={s.svcName}>{svc.name}</Text>
                      <Text style={s.svcMeta}>{svc.durationMinutes} min · {svc.categoryName || ''}</Text>
                      {svc.description && <Text style={s.svcDesc}>{svc.description}</Text>}
                    </View>
                    <View style={s.svcRight}>
                      <Text style={s.svcPrice}>{formatPrice(svc.priceClp)}</Text>
                      <Pressable style={s.svcBtn} onPress={() => startBooking(selectedPro!, svc)}>
                        <Text style={s.svcBtnTxt}>Solicitar</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ─── MODAL: Booking Form ─── */}
      <Modal visible={bookingModal} transparent animationType="slide" onRequestClose={() => setBookingModal(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <Pressable style={s.modalClose} onPress={() => setBookingModal(false)}><Text style={s.modalCloseTxt}>✕</Text></Pressable>

            {bookSuccess ? (
              <View style={s.successView}>
                <Text style={s.successIcon}>✅</Text>
                <Text style={s.successTitle}>¡Reserva creada!</Text>
                <Text style={s.successSub}>Tu solicitud fue enviada al profesional. Te notificaremos cuando confirme.</Text>
                <Pressable style={s.successBtn} onPress={() => { setBookingModal(false); setTab('reservas'); }}>
                  <Text style={s.successBtnTxt}>Ver mis reservas</Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={s.modalTitle}>Confirmar solicitud</Text>

                {bookPro && bookService && (
                  <View style={s.bookingSummary}>
                    <Text style={s.bkSummaryTitle}>{bookService.name}</Text>
                    <Text style={s.bkSummaryMeta}>con {bookPro.firstName} {bookPro.lastName} · {bookPro.commune}</Text>
                    <View style={s.bkSummaryRow}>
                      <Text style={s.bkSummaryLabel}>Precio</Text>
                      <Text style={s.bkSummaryPrice}>{formatPrice(bookService.priceClp)}</Text>
                    </View>
                    <View style={s.bkSummaryRow}>
                      <Text style={s.bkSummaryLabel}>Duración</Text>
                      <Text style={s.bkSummaryVal}>{bookService.durationMinutes} min</Text>
                    </View>
                  </View>
                )}

                {/* Mode selector */}
                <Text style={s.formLabel}>Modalidad</Text>
                <View style={s.modeRow}>
                  <Pressable style={[s.modeBtn, bookMode === 'in_salon' && s.modeBtnOn]} onPress={() => setBookMode('in_salon')}>
                    <Text style={s.modeBtnIcon}>💈</Text>
                    <Text style={[s.modeBtnTxt, bookMode === 'in_salon' && s.modeBtnTxtOn]}>En salón</Text>
                  </Pressable>
                  {bookPro?.offersDelivery && (
                    <Pressable style={[s.modeBtn, bookMode === 'delivery' && s.modeBtnOn]} onPress={() => setBookMode('delivery')}>
                      <Text style={s.modeBtnIcon}>🏠</Text>
                      <Text style={[s.modeBtnTxt, bookMode === 'delivery' && s.modeBtnTxtOn]}>A domicilio</Text>
                    </Pressable>
                  )}
                </View>

                {/* Date / Time */}
                <View style={s.formRow}>
                  <View style={s.formCol}>
                    <Text style={s.formLabel}>Fecha</Text>
                    <TextInput style={s.input} value={bookDate} onChangeText={setBookDate} placeholder="2026-03-21" placeholderTextColor="#6b5e52" />
                  </View>
                  <View style={s.formCol}>
                    <Text style={s.formLabel}>Hora</Text>
                    <TextInput style={s.input} value={bookTime} onChangeText={setBookTime} placeholder="10:00" placeholderTextColor="#6b5e52" />
                  </View>
                </View>

                {/* Address for delivery */}
                {bookMode === 'delivery' && (
                  <>
                    <Text style={s.formLabel}>Dirección de atención</Text>
                    <TextInput style={s.input} value={bookAddress} onChangeText={setBookAddress} placeholder="Tu dirección en Santiago" placeholderTextColor="#6b5e52" />
                  </>
                )}

                {bookMode === 'in_salon' && bookPro?.address && (
                  <View style={s.salonAddr}>
                    <Text style={s.salonAddrLabel}>📍 Dirección del salón</Text>
                    <Text style={s.salonAddrVal}>{bookPro.address}</Text>
                  </View>
                )}

                {/* Notes */}
                <Text style={s.formLabel}>Notas (opcional)</Text>
                <TextInput style={[s.input, { height: 80, textAlignVertical: 'top' }]} value={bookNotes} onChangeText={setBookNotes} placeholder="Indicaciones especiales..." placeholderTextColor="#6b5e52" multiline />

                {bookError ? <Text style={s.bookError}>{bookError}</Text> : null}

                <Pressable style={s.submitBtn} onPress={submitBooking} disabled={bookLoading}>
                  {bookLoading ? <ActivityIndicator color="#0c0a09" /> : <Text style={s.submitBtnTxt}>Confirmar reserva · {bookService ? formatPrice(bookService.priceClp) : ''}</Text>}
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Bottom tabs */}
      <View style={s.tabBar}>
        {([['inicio', '🏠', 'Inicio'], ['buscar', '🔍', 'Buscar'], ['reservas', '📅', 'Citas'], ['historial', '📋', 'Historial'], ['perfil', '👤', 'Perfil']] as [Tab, string, string][]).map(([key, icon, label]) => (
          <Pressable key={key} style={s.tabItem} onPress={() => setTab(key)}>
            <Text style={[s.tabIcon, tab === key && s.tabActive]}>{icon}</Text>
            <Text style={[s.tabLabel, tab === key && s.tabLabelActive]}>{label}</Text>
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
  avatarBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '800', color: '#0c0a09' },

  body: { flex: 1 },
  bodyContent: { padding: 20, paddingBottom: 24, gap: 16 },

  activeBanner: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#f5a623', gap: 14 },
  activeDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#22c55e' },
  activeTitle: { fontSize: 16, fontWeight: '800', color: '#faf6f1' },
  activeSub: { fontSize: 13, color: '#a89a8c' },
  activeArrow: { fontSize: 20, color: '#f5a623' },

  trackingCard: { padding: 20, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#f5a623', gap: 16 },
  trackingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  trackingTitle: { fontSize: 18, fontWeight: '800', color: '#faf6f1' },
  trackingClose: { fontSize: 20, color: '#a89a8c' },
  trackingInfo: { gap: 10 },
  trackingRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trackingLabel: { fontSize: 14, color: '#a89a8c' },
  trackingValue: { fontSize: 14, fontWeight: '700', color: '#faf6f1' },
  trackingValueHL: { fontSize: 14, fontWeight: '800', color: '#f5a623' },
  progressBar: { height: 6, borderRadius: 3, backgroundColor: '#2a2118', marginTop: 4 },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: '#f5a623' },
  trackingActions: { flexDirection: 'row', gap: 12 },
  btnChat: { flex: 1, height: 44, borderRadius: 14, backgroundColor: '#2a2118', alignItems: 'center', justifyContent: 'center' },
  btnChatTxt: { fontSize: 15, fontWeight: '700', color: '#faf6f1' },
  btnSos: { height: 44, paddingHorizontal: 20, borderRadius: 14, backgroundColor: '#7f1d1d', alignItems: 'center', justifyContent: 'center' },
  btnSosTxt: { fontSize: 15, fontWeight: '700', color: '#fecaca' },

  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickCard: { flexGrow: 1, flexBasis: '45%', padding: 20, borderRadius: 18, backgroundColor: '#1c1714', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#2e251e' },
  quickIcon: { fontSize: 28 },
  quickLabel: { fontSize: 14, fontWeight: '700', color: '#faf6f1', textAlign: 'center' },

  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#faf6f1', marginTop: 8 },
  sectionSubtitle: { fontSize: 14, color: '#a89a8c', marginTop: -8 },
  mapHint: { fontSize: 13, color: '#6b5e52', textAlign: 'center', marginTop: 4 },

  // Category horizontal cards (Inicio)
  catScrollHoriz: { flexGrow: 0 },
  catRowHoriz: { gap: 12, paddingVertical: 4 },
  catCardLg: { width: 100, paddingVertical: 16, paddingHorizontal: 8, borderRadius: 18, backgroundColor: '#1c1714', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#2e251e' },
  catCardIcon: { fontSize: 32 },
  catCardLabel: { fontSize: 12, fontWeight: '700', color: '#faf6f1', textAlign: 'center' },

  // Search
  searchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pageTitle: { fontSize: 24, fontWeight: '900', color: '#faf6f1' },
  viewToggle: { flexDirection: 'row', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#2e251e' },
  viewBtn: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#1c1714' },
  viewBtnOn: { backgroundColor: '#f5a623' },
  viewBtnTxt: { fontSize: 13, fontWeight: '700', color: '#a89a8c' },
  viewBtnTxtOn: { color: '#0c0a09' },
  resultCount: { fontSize: 13, color: '#6b5e52' },

  catScroll: { flexGrow: 0 },
  catRow: { gap: 8, paddingVertical: 4 },
  catChip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e' },
  catChipOn: { backgroundColor: '#f5a623', borderColor: '#f5a623' },
  catText: { fontSize: 14, fontWeight: '600', color: '#a89a8c' },
  catTextOn: { color: '#0c0a09', fontWeight: '800' },

  // Radius selector
  radiusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  radiusLabel: { fontSize: 13, fontWeight: '600', color: '#a89a8c' },
  radiusChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e' },
  radiusChipOn: { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
  radiusText: { fontSize: 13, fontWeight: '700', color: '#6b5e52' },
  radiusTextOn: { color: '#fff' },

  proCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 14 },
  proAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#2a2118', alignItems: 'center', justifyContent: 'center' },
  proInitial: { fontSize: 20, fontWeight: '800', color: '#f5a623' },
  proInfo: { flex: 1, gap: 2 },
  proNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  proName: { fontSize: 16, fontWeight: '800', color: '#faf6f1' },
  verifiedBadge: { fontSize: 12, fontWeight: '800', color: '#0c0a09', backgroundColor: '#3b82f6', width: 18, height: 18, borderRadius: 9, textAlign: 'center', lineHeight: 18, overflow: 'hidden' },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22c55e' },
  proSpec: { fontSize: 13, color: '#a89a8c' },
  proMeta: { fontSize: 12, color: '#c9a96e', marginTop: 2 },
  proDistance: { fontSize: 12, fontWeight: '700', color: '#3b82f6', marginTop: 2 },
  proPrice: { fontSize: 13, fontWeight: '800', color: '#f5a623', marginTop: 2 },
  proSvcCount: { fontSize: 13, fontWeight: '700', color: '#f5a623', marginTop: 2 },
  proArrow: { fontSize: 28, color: '#5a4d40' },

  // Bookings
  bookingCard: { padding: 18, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 8 },
  bookingCardFull: { padding: 18, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 10 },
  bookingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bookingService: { fontSize: 16, fontWeight: '800', color: '#faf6f1', flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 12, fontWeight: '700' },
  bookingMeta: { fontSize: 13, color: '#a89a8c' },
  bookingAddr: { fontSize: 13, color: '#6b5e52' },
  bookingNotes: { fontSize: 13, color: '#6b5e52', fontStyle: 'italic' },
  bookingPro: { fontSize: 13, color: '#c9a96e' },
  bookingActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  bookingBtnCancel: { height: 40, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#5a4d40', alignItems: 'center', justifyContent: 'center' },
  bookingBtnCancelTxt: { fontSize: 14, fontWeight: '600', color: '#a89a8c' },

  // Historial
  histCard: { padding: 18, borderRadius: 18, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 6 },
  histTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  histService: { fontSize: 16, fontWeight: '800', color: '#faf6f1' },
  histTotal: { fontSize: 16, fontWeight: '800', color: '#f5a623' },
  histMeta: { fontSize: 13, color: '#a89a8c' },
  histStars: { fontSize: 14 },
  histReview: { fontSize: 13, color: '#c9a96e', fontStyle: 'italic' },
  histBtn: { alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: '#2a2118', marginTop: 4 },
  histBtnTxt: { fontSize: 14, fontWeight: '700', color: '#f5a623' },

  // Perfil
  profileCard: { alignItems: 'center', padding: 24, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 8 },
  profileAvatarLg: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center' },
  profileInitial: { fontSize: 32, fontWeight: '900', color: '#0c0a09' },
  profileName: { fontSize: 20, fontWeight: '800', color: '#faf6f1' },
  profileEmail: { fontSize: 14, color: '#a89a8c' },
  profilePhone: { fontSize: 14, color: '#c9a96e' },
  profileRoleBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: '#2a2118', marginTop: 4 },
  profileRoleText: { fontSize: 13, fontWeight: '700', color: '#a89a8c' },
  editProfileBtn: { marginTop: 8, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 14, backgroundColor: '#f5a623' },
  editProfileBtnTxt: { fontSize: 14, fontWeight: '700', color: '#0c0a09' },
  profileSuccessMsg: { fontSize: 14, fontWeight: '600', color: '#22c55e', textAlign: 'center' },
  profileStatsRow: { flexDirection: 'row', gap: 12 },
  profileStatCard: { flex: 1, padding: 16, borderRadius: 16, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', alignItems: 'center', gap: 4 },
  profileStatNum: { fontSize: 22, fontWeight: '900', color: '#f5a623' },
  profileStatLabel: { fontSize: 12, fontWeight: '600', color: '#a89a8c' },

  // Edit profile
  editProfileCard: { padding: 24, borderRadius: 22, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 4 },
  editProfileTitle: { fontSize: 20, fontWeight: '800', color: '#faf6f1', marginBottom: 12 },
  inputDisabled: { justifyContent: 'center', backgroundColor: '#151210', borderColor: '#2a2118' },
  inputDisabledText: { fontSize: 15, color: '#6b5e52' },
  profileErrorMsg: { fontSize: 14, color: '#ff8a7a', marginTop: 4 },
  editBtnsRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  editCancelBtn: { flex: 1, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: '#5a4d40', alignItems: 'center', justifyContent: 'center' },
  editCancelBtnTxt: { fontSize: 15, fontWeight: '700', color: '#a89a8c' },
  editSaveBtn: { flex: 1, height: 48, borderRadius: 14, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center' },
  editSaveBtnTxt: { fontSize: 15, fontWeight: '700', color: '#0c0a09' },

  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1c1714' },
  menuText: { fontSize: 16, fontWeight: '600', color: '#faf6f1' },
  menuArrow: { fontSize: 22, color: '#5a4d40' },
  logoutBtn: { height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: '#7f1d1d', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  logoutTxt: { fontSize: 15, fontWeight: '700', color: '#fca5a5' },

  emptyText: { fontSize: 14, color: '#6b5e52', fontStyle: 'italic', paddingVertical: 8 },

  // Tab bar
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1c1714', backgroundColor: '#0c0a09', paddingBottom: 8, paddingTop: 8 },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { fontSize: 22 },
  tabActive: { transform: [{ scale: 1.15 }] },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#5a4d40' },
  tabLabelActive: { color: '#f5a623' },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: { maxHeight: '90%', backgroundColor: '#1c1714', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40 },
  modalClose: { alignSelf: 'flex-end', width: 36, height: 36, borderRadius: 18, backgroundColor: '#2a2118', alignItems: 'center', justifyContent: 'center' },
  modalCloseTxt: { fontSize: 18, color: '#a89a8c' },
  modalTitle: { fontSize: 22, fontWeight: '900', color: '#faf6f1', marginBottom: 16 },
  modalProHeader: { flexDirection: 'row', gap: 16, marginBottom: 16 },
  proAvatarLg: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#2a2118', alignItems: 'center', justifyContent: 'center' },
  proInitialLg: { fontSize: 24, fontWeight: '800', color: '#f5a623' },
  modalProName: { fontSize: 20, fontWeight: '800', color: '#faf6f1' },
  modalProSpec: { fontSize: 14, color: '#a89a8c' },
  modalProMeta: { fontSize: 13, color: '#c9a96e', marginTop: 2 },
  modalBio: { fontSize: 14, lineHeight: 22, color: '#c9b9a8', marginBottom: 12 },
  modalAddress: { fontSize: 14, color: '#a89a8c', marginBottom: 8 },
  modalTags: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  tag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#2a2118' },
  tagGreen: { backgroundColor: '#14532d' },
  tagTxt: { fontSize: 12, fontWeight: '700', color: '#faf6f1' },
  modalSectionTitle: { fontSize: 18, fontWeight: '800', color: '#faf6f1', marginTop: 16, marginBottom: 12 },

  svcCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, backgroundColor: '#0c0a09', marginBottom: 10, gap: 12 },
  svcInfo: { flex: 1, gap: 4 },
  svcName: { fontSize: 15, fontWeight: '700', color: '#faf6f1' },
  svcMeta: { fontSize: 13, color: '#6b5e52' },
  svcDesc: { fontSize: 12, color: '#a89a8c', marginTop: 2 },
  svcRight: { alignItems: 'flex-end', gap: 6 },
  svcPrice: { fontSize: 16, fontWeight: '800', color: '#f5a623' },
  svcBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: '#f5a623' },
  svcBtnTxt: { fontSize: 13, fontWeight: '700', color: '#0c0a09' },

  // Booking form
  bookingSummary: { padding: 18, borderRadius: 18, backgroundColor: '#0c0a09', gap: 8, marginBottom: 16 },
  bkSummaryTitle: { fontSize: 18, fontWeight: '800', color: '#faf6f1' },
  bkSummaryMeta: { fontSize: 14, color: '#a89a8c' },
  bkSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  bkSummaryLabel: { fontSize: 14, color: '#a89a8c' },
  bkSummaryPrice: { fontSize: 18, fontWeight: '800', color: '#f5a623' },
  bkSummaryVal: { fontSize: 14, fontWeight: '700', color: '#faf6f1' },
  formLabel: { fontSize: 13, fontWeight: '700', color: '#c9b9a8', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 12, marginBottom: 6 },
  formRow: { flexDirection: 'row', gap: 12 },
  formCol: { flex: 1 },
  input: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: '#3a2f26', backgroundColor: '#0c0a09', paddingHorizontal: 14, fontSize: 15, color: '#faf6f1' },
  modeRow: { flexDirection: 'row', gap: 12 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#3a2f26', gap: 8 },
  modeBtnOn: { backgroundColor: '#f5a623', borderColor: '#f5a623' },
  modeBtnIcon: { fontSize: 20 },
  modeBtnTxt: { fontSize: 15, fontWeight: '700', color: '#a89a8c' },
  modeBtnTxtOn: { color: '#0c0a09' },
  salonAddr: { padding: 14, borderRadius: 14, backgroundColor: '#0c0a09', marginTop: 8, gap: 4 },
  salonAddrLabel: { fontSize: 13, fontWeight: '700', color: '#a89a8c' },
  salonAddrVal: { fontSize: 14, color: '#faf6f1' },
  bookError: { fontSize: 14, color: '#ff8a7a', marginTop: 8 },
  submitBtn: { height: 54, borderRadius: 16, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  submitBtnTxt: { fontSize: 16, fontWeight: '800', color: '#0c0a09' },

  // Success
  successView: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  successIcon: { fontSize: 48 },
  successTitle: { fontSize: 24, fontWeight: '900', color: '#faf6f1' },
  successSub: { fontSize: 15, color: '#a89a8c', textAlign: 'center', lineHeight: 22 },
  successBtn: { height: 50, paddingHorizontal: 32, borderRadius: 16, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  successBtnTxt: { fontSize: 16, fontWeight: '800', color: '#0c0a09' },
});
