import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';
import { ProfessionalProfile } from '../entities/professional-profile.entity';
import { ServiceCategory } from '../entities/service-category.entity';
import { Service } from '../entities/service.entity';
import { Booking, BookingStatus, BookingMode } from '../entities/booking.entity';

const ds = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'luxium',
  password: process.env.DB_PASSWORD ?? 'luxiumdev',
  database: process.env.DB_NAME ?? 'luxium',
  entities: [User, ProfessionalProfile, ServiceCategory, Service, Booking],
  synchronize: true,
});

async function seed() {
  await ds.initialize();
  console.log('Conectado a la BD');

  const userRepo = ds.getRepository(User);
  const profileRepo = ds.getRepository(ProfessionalProfile);
  const catRepo = ds.getRepository(ServiceCategory);
  const svcRepo = ds.getRepository(Service);

  // --- Categorías ---
  const categories = [
    { name: 'Corte de pelo', icon: '💇', sortOrder: 1 },
    { name: 'Barba', icon: '🧔', sortOrder: 2 },
    { name: 'Coloración', icon: '🎨', sortOrder: 3 },
    { name: 'Manicure', icon: '💅', sortOrder: 4 },
    { name: 'Pedicure', icon: '🦶', sortOrder: 5 },
    { name: 'Tratamiento capilar', icon: '✨', sortOrder: 6 },
    { name: 'Maquillaje', icon: '💄', sortOrder: 7 },
    { name: 'Depilación', icon: '🪒', sortOrder: 8 },
  ];

  const savedCats: ServiceCategory[] = [];
  for (const c of categories) {
    let cat = await catRepo.findOne({ where: { name: c.name } });
    if (!cat) cat = await catRepo.save(catRepo.create(c));
    savedCats.push(cat);
  }
  console.log(`${savedCats.length} categorías creadas/verificadas`);

  // --- 5 Clientes demo ---
  const pw = await bcrypt.hash('demo1234', 10);

  const clientsData = [
    { email: 'maria@demo.cl', firstName: 'María', lastName: 'González', phone: '+56912345678' },
    { email: 'francisca@demo.cl', firstName: 'Francisca', lastName: 'Soto Arriagada', phone: '+56922334455' },
    { email: 'diego@demo.cl', firstName: 'Diego', lastName: 'Herrera Contreras', phone: '+56933445566' },
    { email: 'catalina@demo.cl', firstName: 'Catalina', lastName: 'Valenzuela Riquelme', phone: '+56944556677' },
    { email: 'sebastian@demo.cl', firstName: 'Sebastián', lastName: 'Morales Fuentes', phone: '+56955667788' },
  ];

  const savedClients: User[] = [];
  for (const c of clientsData) {
    let u = await userRepo.findOne({ where: { email: c.email } });
    if (!u) {
      u = await userRepo.save(userRepo.create({ ...c, password: pw, role: UserRole.CLIENT }));
    }
    savedClients.push(u);
  }
  console.log(`${savedClients.length} clientes creados/verificados`);

  // --- 5 Profesionales demo ---
  const prosData = [
    {
      email: 'carlos@demo.cl',
      firstName: 'Carlos',
      lastName: 'Rodríguez Tapia',
      phone: '+56987654321',
      bio: 'Barbero con 8 años de experiencia en cortes modernos, clásicos y diseño de barba. Atiendo en mi salón en Providencia y a domicilio.',
      specialties: ['Corte de pelo', 'Barba', 'Coloración'],
      commune: 'Providencia',
      address: 'Av. Providencia 1234, Providencia',
      offersDelivery: true,
      rating: 4.8,
      totalReviews: 142,
      isVerified: true,
      latitude: -33.4264,
      longitude: -70.6102,
    },
    {
      email: 'valentina@demo.cl',
      firstName: 'Valentina',
      lastName: 'Muñoz Espinoza',
      phone: '+56911223344',
      bio: 'Estilista profesional con 6 años en colorimetría avanzada, balayage y tratamientos capilares. Formada en L\'Oréal Professionnel.',
      specialties: ['Coloración', 'Tratamiento capilar', 'Corte de pelo'],
      commune: 'Las Condes',
      address: 'Av. Apoquindo 4500, Las Condes',
      offersDelivery: true,
      rating: 4.9,
      totalReviews: 98,
      isVerified: true,
      latitude: -33.4103,
      longitude: -70.5676,
    },
    {
      email: 'andres@demo.cl',
      firstName: 'Andrés',
      lastName: 'Silva Bustamante',
      phone: '+56966778899',
      bio: 'Manicurista y pedicurista certificado con 5 años de experiencia. Especialista en uñas gel y nail art. Servicio a domicilio en todo Santiago oriente.',
      specialties: ['Manicure', 'Pedicure'],
      commune: 'Ñuñoa',
      address: 'Av. Irarrázaval 3200, Ñuñoa',
      offersDelivery: true,
      rating: 4.7,
      totalReviews: 65,
      isVerified: true,
      latitude: -33.4534,
      longitude: -70.5965,
    },
    {
      email: 'camila@demo.cl',
      firstName: 'Camila',
      lastName: 'Pérez Navarro',
      phone: '+56977889900',
      bio: 'Maquilladora profesional para eventos, novias y sesiones fotográficas. Certificada en MAC Cosmetics y maquillaje artístico.',
      specialties: ['Maquillaje', 'Depilación'],
      commune: 'Vitacura',
      address: 'Av. Vitacura 6800, Vitacura',
      offersDelivery: false,
      rating: 4.6,
      totalReviews: 43,
      isVerified: true,
      latitude: -33.3953,
      longitude: -70.5787,
    },
    {
      email: 'rodrigo@demo.cl',
      firstName: 'Rodrigo',
      lastName: 'Castillo Mendoza',
      phone: '+56988990011',
      bio: 'Barbero y estilista integral con 10 años en el rubro. Especialista en cortes fade, diseños y alisado japonés. Mi salón está en Santiago Centro.',
      specialties: ['Corte de pelo', 'Barba', 'Tratamiento capilar', 'Coloración'],
      commune: 'Santiago',
      address: 'Calle Morandé 540, Santiago Centro',
      offersDelivery: true,
      rating: 4.5,
      totalReviews: 210,
      isVerified: true,
      latitude: -33.4425,
      longitude: -70.6536,
    },
  ];

  const savedProfiles: ProfessionalProfile[] = [];
  for (const p of prosData) {
    let user = await userRepo.findOne({ where: { email: p.email } });
    if (!user) {
      user = await userRepo.save(
        userRepo.create({
          email: p.email,
          password: pw,
          firstName: p.firstName,
          lastName: p.lastName,
          role: UserRole.PROFESSIONAL,
          phone: p.phone,
        }),
      );
    }
    let profile = await profileRepo.findOne({ where: { userId: user.id } });
    if (!profile) {
      profile = await profileRepo.save(
        profileRepo.create({
          userId: user.id,
          bio: p.bio,
          specialties: p.specialties,
          commune: p.commune,
          offersDelivery: p.offersDelivery,
          rating: p.rating,
          totalReviews: p.totalReviews,
          isVerified: p.isVerified,
          latitude: p.latitude,
          longitude: p.longitude,
          address: p.address,
          isOnline: true,
        }),
      );
    }
    savedProfiles.push(profile);
  }
  console.log(`${savedProfiles.length} profesionales creados/verificados`);

  // --- Servicios demo ---
  const servicesData = [
    // Carlos (idx 0): Barbero
    { name: 'Corte clásico', priceClp: 12000, durationMinutes: 30, catIdx: 0, proIdx: 0 },
    { name: 'Corte degradé', priceClp: 15000, durationMinutes: 45, catIdx: 0, proIdx: 0 },
    { name: 'Afeitado completo', priceClp: 8000, durationMinutes: 20, catIdx: 1, proIdx: 0 },
    { name: 'Barba diseño', priceClp: 10000, durationMinutes: 25, catIdx: 1, proIdx: 0 },
    // Valentina (idx 1): Estilista/colorista
    { name: 'Balayage', priceClp: 45000, durationMinutes: 120, catIdx: 2, proIdx: 1 },
    { name: 'Mechas completas', priceClp: 35000, durationMinutes: 90, catIdx: 2, proIdx: 1 },
    { name: 'Tratamiento keratina', priceClp: 40000, durationMinutes: 90, catIdx: 5, proIdx: 1 },
    { name: 'Corte + brushing', priceClp: 20000, durationMinutes: 60, catIdx: 0, proIdx: 1 },
    // Andrés (idx 2): Manicure/pedicure
    { name: 'Manicure gel', priceClp: 15000, durationMinutes: 45, catIdx: 3, proIdx: 2 },
    { name: 'Pedicure spa', priceClp: 18000, durationMinutes: 60, catIdx: 4, proIdx: 2 },
    { name: 'Manicure + pedicure combo', priceClp: 28000, durationMinutes: 90, catIdx: 3, proIdx: 2 },
    { name: 'Nail art diseño', priceClp: 22000, durationMinutes: 75, catIdx: 3, proIdx: 2 },
    // Camila (idx 3): Maquillaje/depilación
    { name: 'Maquillaje social', priceClp: 25000, durationMinutes: 60, catIdx: 6, proIdx: 3 },
    { name: 'Maquillaje novia', priceClp: 55000, durationMinutes: 90, catIdx: 6, proIdx: 3 },
    { name: 'Depilación facial', priceClp: 12000, durationMinutes: 30, catIdx: 7, proIdx: 3 },
    { name: 'Depilación piernas completa', priceClp: 20000, durationMinutes: 45, catIdx: 7, proIdx: 3 },
    // Rodrigo (idx 4): Barbero integral
    { name: 'Corte fade', priceClp: 14000, durationMinutes: 40, catIdx: 0, proIdx: 4 },
    { name: 'Corte + barba combo', priceClp: 18000, durationMinutes: 50, catIdx: 0, proIdx: 4 },
    { name: 'Alisado japonés', priceClp: 50000, durationMinutes: 120, catIdx: 5, proIdx: 4 },
    { name: 'Coloración hombre', priceClp: 25000, durationMinutes: 60, catIdx: 2, proIdx: 4 },
    { name: 'Diseño de barba premium', priceClp: 12000, durationMinutes: 30, catIdx: 1, proIdx: 4 },
  ];

  let svcCount = 0;
  for (const s of servicesData) {
    const existing = await svcRepo.findOne({
      where: { name: s.name, professionalId: savedProfiles[s.proIdx].id },
    });
    if (!existing) {
      await svcRepo.save(
        svcRepo.create({
          name: s.name,
          priceClp: s.priceClp,
          durationMinutes: s.durationMinutes,
          categoryId: savedCats[s.catIdx].id,
          professionalId: savedProfiles[s.proIdx].id,
        }),
      );
      svcCount++;
    }
  }
  console.log(`${svcCount} servicios creados`);

  // --- Bookings demo ---
  const bookingRepo = ds.getRepository(Booking);
  const now = new Date();
  const hour = (h: number, d = 0) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() + d);
    dt.setHours(h, 0, 0, 0);
    return dt;
  };

  const bookingsData = [
    // María → Carlos: corte clásico, confirmado mañana
    {
      clientIdx: 0, proIdx: 0, serviceName: 'Corte clásico', priceClp: 12000,
      status: BookingStatus.CONFIRMED, mode: BookingMode.IN_SALON,
      scheduledAt: hour(10, 1), address: 'Av. Providencia 1234, Providencia',
      latitude: -33.4264, longitude: -70.6102,
    },
    // María → Valentina: balayage, completado ayer con reseña
    {
      clientIdx: 0, proIdx: 1, serviceName: 'Balayage', priceClp: 45000,
      status: BookingStatus.COMPLETED, mode: BookingMode.IN_SALON,
      scheduledAt: hour(14, -1), address: 'Av. Apoquindo 4500, Las Condes',
      latitude: -33.4103, longitude: -70.5676, rating: 5, review: 'Espectacular mi balayage, quedó tal como lo pedí. 100% recomendada.',
    },
    // Francisca → Andrés: manicure gel, delivery pendiente
    {
      clientIdx: 1, proIdx: 2, serviceName: 'Manicure gel', priceClp: 15000,
      status: BookingStatus.PENDING, mode: BookingMode.DELIVERY,
      scheduledAt: hour(16, 1), address: 'Los Leones 1500, Providencia',
      latitude: -33.4230, longitude: -70.6040, notes: 'Portón negro, 2do piso',
    },
    // Diego → Carlos: corte degradé, en progreso ahora
    {
      clientIdx: 2, proIdx: 0, serviceName: 'Corte degradé', priceClp: 15000,
      status: BookingStatus.IN_PROGRESS, mode: BookingMode.IN_SALON,
      scheduledAt: hour(now.getHours(), 0), address: 'Av. Providencia 1234, Providencia',
      latitude: -33.4264, longitude: -70.6102,
    },
    // Diego → Rodrigo: corte fade, completado con reseña
    {
      clientIdx: 2, proIdx: 4, serviceName: 'Corte fade', priceClp: 14000,
      status: BookingStatus.COMPLETED, mode: BookingMode.IN_SALON,
      scheduledAt: hour(11, -3), address: 'Calle Morandé 540, Santiago Centro',
      latitude: -33.4425, longitude: -70.6536, rating: 4, review: 'Buen corte, ambiente agradable. Llegué tarde y me esperó sin problema.',
    },
    // Catalina → Camila: maquillaje novia, confirmado en 3 días
    {
      clientIdx: 3, proIdx: 3, serviceName: 'Maquillaje novia', priceClp: 55000,
      status: BookingStatus.CONFIRMED, mode: BookingMode.IN_SALON,
      scheduledAt: hour(9, 3), address: 'Av. Vitacura 6800, Vitacura',
      latitude: -33.3953, longitude: -70.5787, notes: 'Prueba de maquillaje para boda el 15 de abril',
    },
    // Catalina → Valentina: tratamiento keratina, cancelado
    {
      clientIdx: 3, proIdx: 1, serviceName: 'Tratamiento keratina', priceClp: 40000,
      status: BookingStatus.CANCELLED, mode: BookingMode.IN_SALON,
      scheduledAt: hour(15, -2), address: 'Av. Apoquindo 4500, Las Condes',
      latitude: -33.4103, longitude: -70.5676, notes: 'Cancelé por viaje de trabajo',
    },
    // Sebastián → Rodrigo: corte + barba combo, delivery pendiente
    {
      clientIdx: 4, proIdx: 4, serviceName: 'Corte + barba combo', priceClp: 18000,
      status: BookingStatus.PENDING, mode: BookingMode.DELIVERY,
      scheduledAt: hour(18, 2), address: 'Av. Vicuña Mackenna 3000, San Joaquín',
      latitude: -33.4853, longitude: -70.6285, notes: 'Depto 402, timbre 402',
    },
    // Sebastián → Andrés: pedicure spa, completado con reseña
    {
      clientIdx: 4, proIdx: 2, serviceName: 'Pedicure spa', priceClp: 18000,
      status: BookingStatus.COMPLETED, mode: BookingMode.DELIVERY,
      scheduledAt: hour(10, -5), address: 'Av. Vicuña Mackenna 3000, San Joaquín',
      latitude: -33.4853, longitude: -70.6285, rating: 5, review: 'Excelente servicio a domicilio, muy puntual y profesional.',
    },
    // Francisca → Rodrigo: alisado japonés, confirmado pasado mañana
    {
      clientIdx: 1, proIdx: 4, serviceName: 'Alisado japonés', priceClp: 50000,
      status: BookingStatus.CONFIRMED, mode: BookingMode.IN_SALON,
      scheduledAt: hour(11, 2), address: 'Calle Morandé 540, Santiago Centro',
      latitude: -33.4425, longitude: -70.6536,
    },
  ];

  let bkCount = 0;
  for (const b of bookingsData) {
    const existing = await bookingRepo.findOne({
      where: {
        clientId: savedClients[b.clientIdx].id,
        professionalId: savedProfiles[b.proIdx].id,
        serviceName: b.serviceName,
      },
    });
    if (!existing) {
      await bookingRepo.save(
        bookingRepo.create({
          clientId: savedClients[b.clientIdx].id,
          professionalId: savedProfiles[b.proIdx].id,
          serviceName: b.serviceName,
          priceClp: b.priceClp,
          status: b.status,
          mode: b.mode,
          scheduledAt: b.scheduledAt,
          address: b.address,
          latitude: b.latitude,
          longitude: b.longitude,
          notes: b.notes ?? null,
          rating: b.rating ?? null,
          review: b.review ?? null,
        } as any),
      );
      bkCount++;
    }
  }
  console.log(`${bkCount} bookings creados`);

  console.log('\n--- Seed completado ---');
  console.log('Clientes (5):');
  console.log('  maria@demo.cl / demo1234');
  console.log('  francisca@demo.cl / demo1234');
  console.log('  diego@demo.cl / demo1234');
  console.log('  catalina@demo.cl / demo1234');
  console.log('  sebastian@demo.cl / demo1234');
  console.log('Profesionales (5):');
  console.log('  carlos@demo.cl / demo1234 (Providencia)');
  console.log('  valentina@demo.cl / demo1234 (Las Condes)');
  console.log('  andres@demo.cl / demo1234 (Ñuñoa)');
  console.log('  camila@demo.cl / demo1234 (Vitacura)');
  console.log('  rodrigo@demo.cl / demo1234 (Santiago Centro)');

  await ds.destroy();
}

seed().catch((err) => {
  console.error('Error en seed:', err);
  process.exit(1);
});
