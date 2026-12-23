import axios from 'axios';
import axiosClient from './axiosClient';

export type AccountRole = 'ROLE_CUSTOMER' | 'ROLE_SUPPLIER' | 'ROLE_ADMIN';
export type CreatableRole = 'ROLE_CUSTOMER' | 'ROLE_SUPPLIER';

export interface AccountProfile {
  id: number;
  username: string;
  fullName: string | null;
  email: string | null;
  role: AccountRole;
  enabled: boolean;
  emailVerified: boolean;
  createdAt: string | null;
}

export interface UpdateProfilePayload {
  fullName: string | null;
  email: string | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface AdminCreateAccountPayload {
  username: string;
  password: string;
  role: CreatableRole;
  fullName: string | null;
  email: string | null;
}

export interface AccountFilterParams {
  keyword?: string;
  role?: AccountRole | '';
  enabled?: 'all' | 'true' | 'false';
}

export const ROLE_LABELS: Record<AccountRole, string> = {
  ROLE_ADMIN: 'Hệ thống',
  ROLE_SUPPLIER: 'Nhà cung ứng',
  ROLE_CUSTOMER: 'Khách hàng',
};

export const ROLE_BADGE_CLASSES: Record<AccountRole, string> = {
  ROLE_ADMIN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ROLE_SUPPLIER: 'bg-orange-50 text-orange-700 border-orange-200',
  ROLE_CUSTOMER: 'bg-blue-50 text-blue-700 border-blue-200',
};

export function extractApiError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (typeof data === 'string' && data.trim()) {
      return data;
    }
    if (data && typeof data === 'object') {
      const payload = data as { error?: unknown; message?: unknown };
      if (typeof payload.error === 'string' && payload.error.trim()) {
        return payload.error;
      }
      if (typeof payload.message === 'string' && payload.message.trim()) {
        return payload.message;
      }
    }
  }
  return fallback;
}

export const accountApi = {
  getMyProfile: async (): Promise<AccountProfile> => {
    const res = await axiosClient.get<AccountProfile>('/account/me');
    return res.data;
  },

  updateMyProfile: async (
    payload: UpdateProfilePayload
  ): Promise<AccountProfile> => {
    const res = await axiosClient.put<AccountProfile>('/account/me', payload);
    return res.data;
  },

  changePassword: async (
    payload: ChangePasswordPayload
  ): Promise<{ message: string }> => {
    const res = await axiosClient.put<{ message: string }>(
      '/account/me/password',
      payload
    );
    return res.data;
  },

  listAccounts: async (
    filters: AccountFilterParams
  ): Promise<AccountProfile[]> => {
    const params: Record<string, string | boolean> = {};
    if (filters.keyword && filters.keyword.trim()) {
      params.keyword = filters.keyword.trim();
    }
    if (filters.role) {
      params.role = filters.role;
    }
    if (filters.enabled === 'true') {
      params.enabled = true;
    } else if (filters.enabled === 'false') {
      params.enabled = false;
    }

    const res = await axiosClient.get<AccountProfile[]>('/admin/accounts', {
      params,
    });
    return res.data;
  },

  createAccount: async (
    payload: AdminCreateAccountPayload
  ): Promise<AccountProfile> => {
    const res = await axiosClient.post<AccountProfile>(
      '/admin/accounts',
      payload
    );
    return res.data;
  },

  updateAccountStatus: async (
    id: number,
    enabled: boolean
  ): Promise<AccountProfile> => {
    const res = await axiosClient.put<AccountProfile>(
      `/admin/accounts/${id}/status`,
      { enabled }
    );
    return res.data;
  },
};