function getApiBase(): string {
  if (typeof window !== 'undefined' && window.location) {
    // Same origin — proxy handles routing /api to the backend
    return `${window.location.origin}/api`;
  }
  return 'http://localhost:3000/api';
}

const API_BASE = getApiBase();

let _token: string | null = null;

export function setToken(token: string | null) {
  _token = token;
}

export function getToken() {
  return _token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (_token) {
    headers['Authorization'] = `Bearer ${_token}`;
  }
  const res = await fetch(`${API_BASE}/${path}`, { ...options, headers });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || `Error ${res.status}`);
  }
  return res.json();
}

// --- Auth ---

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: 'client' | 'professional' | 'admin';
  };
}

export function login(email: string, password: string) {
  return request<AuthResponse>('auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function googleAuth(idToken: string, role?: 'client' | 'professional') {
  return request<AuthResponse>('auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken, role }),
  });
}

export function register(data: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'client' | 'professional';
  phone?: string;
}) {
  return request<AuthResponse>('auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getMe() {
  return request<any>('auth/me');
}

export function updateProfile(data: {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
}) {
  return request<any>('auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// --- Professionals ---

export interface Professional {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  bio: string;
  specialties: string[];
  rating: number;
  totalReviews: number;
  isVerified: boolean;
  offersDelivery: boolean;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  commune: string;
  isOnline: boolean;
  distanceKm: number | null;
}

export function getProfessionals(filters?: {
  commune?: string;
  specialty?: string;
  online?: boolean;
  lat?: number;
  lng?: number;
  radius?: number;
}) {
  const params = new URLSearchParams();
  if (filters?.commune) params.set('commune', filters.commune);
  if (filters?.specialty) params.set('specialty', filters.specialty);
  if (filters?.online) params.set('online', 'true');
  if (filters?.lat != null) params.set('lat', String(filters.lat));
  if (filters?.lng != null) params.set('lng', String(filters.lng));
  if (filters?.radius) params.set('radius', String(filters.radius));
  const qs = params.toString();
  return request<Professional[]>(`professionals${qs ? '?' + qs : ''}`);
}

// --- Catalog ---

export interface ServiceCategory {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  priceClp: number;
  durationMinutes: number;
  category: ServiceCategory | null;
  professional: {
    id: string;
    user: { firstName: string; lastName: string };
  };
}

export function getCategories() {
  return request<ServiceCategory[]>('catalog/categories');
}

export function getServices(filters?: {
  categoryId?: string;
  professionalId?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.categoryId) params.set('categoryId', filters.categoryId);
  if (filters?.professionalId) params.set('professionalId', filters.professionalId);
  const qs = params.toString();
  return request<ServiceItem[]>(`catalog/services${qs ? '?' + qs : ''}`);
}

// --- Nearby Services ---

export interface NearbyProfessionalResult {
  professional: Professional;
  services: {
    id: string;
    name: string;
    description: string | null;
    priceClp: number;
    durationMinutes: number;
    categoryId: string | null;
    categoryName: string | null;
  }[];
}

export function getNearbyServices(filters: {
  lat: number;
  lng: number;
  radius?: number;
  categoryId?: string;
}) {
  const params = new URLSearchParams();
  params.set('lat', String(filters.lat));
  params.set('lng', String(filters.lng));
  if (filters.radius) params.set('radius', String(filters.radius));
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  return request<NearbyProfessionalResult[]>(`catalog/nearby-services?${params.toString()}`);
}

// --- Bookings ---

export interface BookingItem {
  id: string;
  clientId: string;
  professionalId: string;
  serviceName: string;
  priceClp: number;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  mode: 'in_salon' | 'delivery';
  scheduledAt: string;
  address: string | null;
  notes: string | null;
  rating: number | null;
  review: string | null;
  professional?: { id: string; user: { firstName: string; lastName: string } };
  client?: { firstName: string; lastName: string };
  createdAt: string;
}

export function createBooking(data: {
  professionalId: string;
  serviceId?: string;
  serviceName: string;
  priceClp: number;
  mode: 'in_salon' | 'delivery';
  scheduledAt: string;
  address?: string;
  notes?: string;
}) {
  return request<BookingItem>('bookings', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getClientBookings() {
  return request<BookingItem[]>('bookings/client');
}

export function getProBookings() {
  return request<BookingItem[]>('bookings/professional');
}

export function updateBookingStatus(id: string, status: string) {
  return request<BookingItem>(`bookings/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function addReview(id: string, rating: number, review: string) {
  return request<BookingItem>(`bookings/${id}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ rating, review }),
  });
}
