import type {
  BootstrapPayload,
  InvestmentInstrument,
  LaunchProduct,
  UserProfile,
  UserRole,
} from '../types/inventory';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const response = await fetch(path, { ...options, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  async loginDemoRole(role: UserRole): Promise<{ token: string; user: UserProfile }> {
    const res = await request<{ token: string; user: UserProfile }>('/api/auth/demo-role', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const res = await request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res;
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organization?: string;
  }): Promise<{ token: string; user: UserProfile }> {
    const res = await request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setAuthToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    if (authToken) {
      try {
        await request('/api/auth/logout', { method: 'POST' });
      } catch {
        // Ignore network errors on logout
      }
    }
    setAuthToken(null);
  },

  async getPublicPreview(): Promise<
    Pick<BootstrapPayload, 'workspace' | 'settings' | 'categories' | 'products' | 'investments'>
  > {
    return request('/api/public/demo-preview');
  },

  async getBootstrap(): Promise<BootstrapPayload> {
    return request('/api/bootstrap');
  },

  async createProduct(
    payload: Omit<LaunchProduct, 'id' | 'createdAt' | 'manualDraft'>
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return request('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateProduct(
    id: string,
    payload: Partial<Omit<LaunchProduct, 'id' | 'createdAt'>>
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return request(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteProduct(id: string): Promise<{ bootstrap: BootstrapPayload }> {
    return request(`/api/products/${id}`, { method: 'DELETE' });
  },

  async submitInvestment(payload: {
    productId: string;
    amount: number;
    instrument: InvestmentInstrument;
    note?: string;
  }): Promise<{ bootstrap: BootstrapPayload }> {
    return request('/api/investments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async approveInvestment(id: string): Promise<{ bootstrap: BootstrapPayload }> {
    return request(`/api/investments/${id}/approve`, { method: 'PATCH' });
  },

  async declineInvestment(id: string, reason: string): Promise<{ bootstrap: BootstrapPayload }> {
    return request(`/api/investments/${id}/decline`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },

  async updateSettings(payload: {
    workspaceName?: string;
    workspaceLocation?: string;
    defaultMinTicket?: number;
    closingSoonPctThreshold?: number;
    maxOversubscriptionPct?: number;
    autoCloseAtTarget?: boolean;
  }): Promise<{ bootstrap: BootstrapPayload }> {
    return request('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async markAllNotificationsRead(): Promise<{ bootstrap: BootstrapPayload }> {
    return request('/api/notifications/read-all', { method: 'PATCH' });
  },

  async resetDemoData(): Promise<{ token: string; bootstrap: BootstrapPayload }> {
    const res = await request<{ token: string; bootstrap: BootstrapPayload }>('/api/demo/reset', {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res;
  },
};
