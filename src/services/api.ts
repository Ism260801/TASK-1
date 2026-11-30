import type {
  BootstrapPayload,
  DiscountRuleConfig,
  ExpiryThresholds,
  StockMovement,
  UserProfile,
  UserRole,
} from '../types/inventory';

// Token kept strictly in module memory — never persisted to localStorage.
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  async loginDemoRole(role: UserRole): Promise<{ token: string; user: UserProfile }> {
    const res = await requestJson<{ token: string; user: UserProfile }>('/api/auth/demo-role', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const res = await requestJson<{ token: string; user: UserProfile }>('/api/auth/login', {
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
  }): Promise<{ token: string; user: UserProfile }> {
    const res = await requestJson<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setAuthToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    if (authToken) {
      await requestJson('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setAuthToken(null);
  },

  async getBootstrap(): Promise<BootstrapPayload> {
    return requestJson<BootstrapPayload>('/api/bootstrap');
  },

  async getPublicPreview(): Promise<
    Pick<
      BootstrapPayload,
      'store' | 'settings' | 'categories' | 'products' | 'batches' | 'recommendations' | 'sales'
    >
  > {
    return requestJson('/api/public/demo-preview');
  },

  async createProduct(payload: {
    name: string;
    sku: string;
    barcode: string;
    categoryId: string;
    supplier: string;
    unit: string;
    purchasePrice: number;
    sellingPrice: number;
    imageUrl?: string;
    initialBatch?: {
      batchNumber: string;
      quantity: number;
      expiryDate: string;
    };
  }): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateProduct(
    productId: string,
    payload: {
      name?: string;
      sku?: string;
      barcode?: string;
      categoryId?: string;
      supplier?: string;
      unit?: string;
      purchasePrice?: number;
      sellingPrice?: number;
      imageUrl?: string;
    }
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteProduct(productId: string): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
  },

  async createBatch(payload: {
    productId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: string;
  }): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson('/api/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async adjustBatch(
    batchId: string,
    payload: {
      quantityDelta: number;
      type: StockMovement['type'];
      reason: string;
    }
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/batches/${encodeURIComponent(batchId)}/adjust`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async resolveBatch(batchId: string, note: string): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/batches/${encodeURIComponent(batchId)}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    });
  },

  async generateDiscount(batchId: string): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson('/api/discounts/generate', {
      method: 'POST',
      body: JSON.stringify({ batchId }),
    });
  },

  async editDiscount(
    recommendationId: string,
    discountPct: number,
    offerChannel?: string
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/discounts/${encodeURIComponent(recommendationId)}/edit`, {
      method: 'PATCH',
      body: JSON.stringify({ discountPct, offerChannel }),
    });
  },

  async approveDiscount(
    recommendationId: string,
    offerChannel?: string
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/discounts/${encodeURIComponent(recommendationId)}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ offerChannel }),
    });
  },

  async rejectDiscount(
    recommendationId: string,
    reason: string
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/discounts/${encodeURIComponent(recommendationId)}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },

  async publishDiscount(
    recommendationId: string,
    offerChannel?: string
  ): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson(`/api/discounts/${encodeURIComponent(recommendationId)}/publish`, {
      method: 'PATCH',
      body: JSON.stringify({ offerChannel }),
    });
  },

  async recordSale(payload: {
    batchId: string;
    quantitySold: number;
    recommendationId?: string;
  }): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson('/api/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateSettings(payload: {
    storeName?: string;
    storeLocation?: string;
    thresholds?: ExpiryThresholds;
    discountRules?: DiscountRuleConfig;
  }): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async markAllNotificationsRead(): Promise<{ bootstrap: BootstrapPayload }> {
    return requestJson('/api/notifications/read-all', {
      method: 'PATCH',
    });
  },

  async resetDemoData(): Promise<{ token: string; bootstrap: BootstrapPayload }> {
    const res = await requestJson<{ token: string; bootstrap: BootstrapPayload }>('/api/demo/reset', {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res;
  },
};
