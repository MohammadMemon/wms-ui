declare const __API_BASE__: string;

export const API_BASE = (typeof __API_BASE__ !== 'undefined' ? __API_BASE__ : 'http://127.0.0.1:8000').replace(/\/+$/, '');

export type Role = 'admin' | 'auditor' | 'technician';

export interface AuthUser {
  id: number;
  username: string;
  role: Role;
  is_active?: boolean;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location: string;
  loaded_at: string;
}

export interface GridSlot {
  location: string;
  is_transfer_point: boolean;
  occupied: boolean;
  pallet: Pallet | null;
}

export interface Shuttle {
  identifier: string;
  status: string;
  battery_percentage: number;
}

export interface WarehouseState {
  capacity: number;
  occupied_count: number;
  free_count: number;
  grid: GridSlot[];
  shuttle: Shuttle | null;
  last_movement?: StockMovement | null;
  pallet?: Pallet;
}

export interface StockMovement {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  from_location?: string;
  location: string;
  movement_type: 'load' | 'unload' | 'shift';
  performed_by: string | null;
  timestamp: string;
}

export interface HistoryPoint {
  date: string;
  occupied: number;
  free: number;
  capacity: number;
}

export interface AuditorDashboardData {
  summary: {
    occupied_count: number;
    free_count: number;
    capacity: number;
  };
  history: HistoryPoint[];
  pallets: Pallet[];
  movements: StockMovement[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getStoredToken(): string | null {
  return localStorage.getItem('wms_token');
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Token ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login/') {
      localStorage.removeItem('wms_token');
      localStorage.removeItem('wms_user');
      window.dispatchEvent(new Event('wms-unauthorized'));
    }
    let message = `Request failed (${res.status})`;
    if (data && typeof data === 'object') {
      if (typeof data.detail === 'string') {
        message = data.detail;
      } else {
        const firstVal = Object.values(data)[0];
        if (Array.isArray(firstVal) && typeof firstVal[0] === 'string') {
          message = firstVal[0];
        } else if (typeof firstVal === 'string') {
          message = firstVal;
        }
      }
    }
    throw new ApiError(res.status, message);
  }

  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<void>('/api/auth/logout/', { method: 'POST' }),
  me: () => request<AuthUser>('/api/auth/me/'),
  getWarehouse: (signal?: AbortSignal) => request<WarehouseState>('/api/warehouse/', { signal }),
  loadPallet: (payload: {
    pallet_number: string;
    barcode: string;
    item_name: string;
    quantity: number;
    location: string;
  }) =>
    request<WarehouseState>('/api/pallets/load/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  unloadPallet: (location: string) =>
    request<WarehouseState>('/api/pallets/unload/', {
      method: 'POST',
      body: JSON.stringify({ location }),
    }),
  shiftPallet: (from_location: string, to_location: string) =>
    request<WarehouseState>('/api/pallets/shift/', {
      method: 'POST',
      body: JSON.stringify({ from_location, to_location }),
    }),
  getShuttle: () => request<Shuttle>('/api/shuttle/'),
  getDashboard: () => request<AuditorDashboardData>('/api/auditor/dashboard/'),
  getUsers: () => request<AuthUser[]>('/api/users/'),
  createUser: (payload: { username: string; password: string; role: Role }) =>
    request<AuthUser>('/api/users/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUser: (id: number, payload: { role?: Role; password?: string }) =>
    request<AuthUser>(`/api/users/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteUser: (id: number) =>
    request<void>(`/api/users/${id}/`, {
      method: 'DELETE',
    }),
};
