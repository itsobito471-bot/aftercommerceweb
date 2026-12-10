import axios from 'axios';
import { User, Course as AdminCourse, PaginatedResponse, UserKycRecord, Category, FeaturedCourseLog } from '../types/admin-lms';
import { Course, Module, LearningUnit } from '../types/course';

// Base backend URL config
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001';

// Central Axios client instance for LMS administration
export const adminApi = axios.create({
  baseURL: BACKEND_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Cookie Retrieval Utility
 * Retrieves value of standard client-side browser cookies
 */
const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) {
    return parts.pop()?.split(';').shift() || null;
  }
  return null;
};

/**
 * Token Retrieval Hook
 * Pulls auth token from localStorage or document cookies
 */
const getAdminToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('admin_token') || getCookie('admin_token');
  } catch (e) {
    return getCookie('admin_token');
  }
};

/**
 * Base64 Query String Encoder
 * Encodes query objects to standardized Base64 formats for filter contracts
 */
export const encodeQuery = (obj: Record<string, unknown>): string => {
  const jsonStr = JSON.stringify(obj);
  if (typeof window !== 'undefined') {
    // Unicode-safe Base64 encoding in the browser
    return btoa(encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (_, p1) => {
      return String.fromCharCode(parseInt(p1, 16));
    }));
  }
  // Server-side (Node.js) Base64 encoding
  return Buffer.from(jsonStr).toString('base64');
};

// Request Interceptor: Inject Authorization Header automatically
adminApi.interceptors.request.use(
  (config) => {
    const token = getAdminToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Catch auth errors (401/403) and clear session
adminApi.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      const { status } = error.response;
      if (status === 401 || status === 403) {
        if (typeof window !== 'undefined') {
          // Clear authentication tokens from client storage
          localStorage.removeItem('admin_token');
          localStorage.removeItem('me');
          document.cookie = 'admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict; Secure';
          // Redirect the administrator back to the login interface
          window.location.href = '/admin-login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// ==========================================
// 1. AUTHENTICATION & SESSION MANAGEMENT
// ==========================================

export const login = async (data: Record<string, unknown>): Promise<{ success: boolean; token: string; message?: string }> => {
  const response = await adminApi.post<{ success: boolean; token: string; message?: string }>('/api/admin/auth/login', data);
  return response.data;
};

export const verify2FA = async (
  data: Record<string, unknown>,
  tempToken: string
): Promise<{ success: boolean; token: string }> => {
  const response = await adminApi.post<{ success: boolean; token: string }>(
    '/api/admin/auth/login/2fa',
    data,
    {
      headers: {
        Authorization: `Bearer ${tempToken}`,
      },
    }
  );
  return response.data;
};

export const completeSetup = async (data: Record<string, unknown>): Promise<{ success: boolean; message: string }> => {
  const response = await adminApi.post<{ success: boolean; message: string }>('/api/admin/auth/complete-setup', data);
  return response.data;
};

export const logout = async (): Promise<{ success: boolean }> => {
  const response = await adminApi.post<{ success: boolean }>('/api/admin/auth/logout', {});
  return response.data;
};

export const getDashboardStats = async () => {
  const response = await adminApi.get('/api/admin/dashboard');
  return response.data.data;
};

export const getAdminProfile = async (): Promise<User> => {
  const response = await adminApi.get<{ success: boolean; data: User }>('/api/admin/users/me');
  return response.data.data;
};

export const UserDetails = async (): Promise<User> => {
  return getAdminProfile();
};

export const getMe = (): User | null => {
  if (typeof window === 'undefined') return null;
  const meData = localStorage.getItem('me');
  if (meData) {
    try {
      return JSON.parse(decodeURIComponent(atob(meData)));
    } catch (e) {
      return null;
    }
  }
  return null;
};

export const setup2FAProfile = async (): Promise<{ success: boolean; qrCodeImage: string; secret: string }> => {
  const response = await adminApi.post<{ success: boolean; qrCodeImage: string; secret: string }>('/api/admin/auth/2fa/setup');
  return response.data;
};

export const verify2FAProfile = async (code: string): Promise<{ success: boolean; message: string }> => {
  const response = await adminApi.post<{ success: boolean; message: string }>('/api/admin/auth/2fa/verify', { code });
  return response.data;
};

export const disable2FAProfile = async (): Promise<{ success: boolean; message: string }> => {
  const response = await adminApi.post<{ success: boolean; message: string }>('/api/admin/auth/2fa/disable', {});
  return response.data;
};

// ==========================================
// 2. STAFF / TEAM DIRECTORY MANAGEMENT
// ==========================================

export const getStaffList = async (params = ''): Promise<{ success: boolean; data: User[] }> => {
  const response = await adminApi.get<{ success: boolean; data: User[] }>(`/api/admin/users${params}`);
  return response.data;
};

export const getStaffById = async (id: string): Promise<{ success: boolean; data: User }> => {
  const response = await adminApi.get<{ success: boolean; data: User }>(`/api/admin/users/${id}`);
  return response.data;
};

export const createStaff = async (data: Partial<User>): Promise<{ success: boolean; data: User }> => {
  const response = await adminApi.post<{ success: boolean; data: User }>('/api/admin/team', data);
  return response.data;
};

export const updateStaff = async (id: string, data: Partial<User>): Promise<{ success: boolean; data: User }> => {
  const response = await adminApi.put<{ success: boolean; data: User }>(`/api/admin/users/${id}`, data);
  return response.data;
};

export const deleteStaff = async (id: string): Promise<{ success: boolean }> => {
  const response = await adminApi.delete<{ success: boolean }>(`/api/admin/users/${id}`);
  return response.data;
};

export const getAvailablePermissions = async (): Promise<{ success: boolean; data: string[] }> => {
  const response = await adminApi.get<{ success: boolean; data: string[] }>('/api/admin/permissions');
  return response.data;
};

// ==========================================
// 3. COURSE CATALOG MANAGEMENT
// ==========================================

export const getCourses = async (
  page = 1,
  limit = 10,
  filters: Record<string, unknown> = {}
): Promise<PaginatedResponse<AdminCourse>> => {
  const queryPayload = {
    page,
    limit,
    ...filters,
  };
  const encodedQuery = encodeQuery(queryPayload);
  const response = await adminApi.get<PaginatedResponse<AdminCourse>>(
    `/api/admin/courses/filter?q=${encodedQuery}`
  );
  return response.data;
};

export const createCourse = async (payload: Partial<AdminCourse>): Promise<AdminCourse> => {
  const response = await adminApi.post<{ success: boolean; data: AdminCourse }>('/api/admin/courses', payload);
  return response.data.data;
};

export const toggleFeaturedCourse = async (
  courseId: string, 
  isFeatured: boolean, 
  notes?: string
): Promise<{ success: boolean; message: string; data: AdminCourse; log: FeaturedCourseLog }> => {
  const response = await adminApi.patch<{ success: boolean; message: string; data: AdminCourse; log: FeaturedCourseLog }>(
    `/api/admin/courses/${courseId}/feature`,
    { is_featured: isFeatured, notes }
  );
  return response.data;
};

export const getFeaturedLogs = async (): Promise<{ success: boolean; count: number; data: FeaturedCourseLog[] }> => {
  const response = await adminApi.get<{ success: boolean; count: number; data: FeaturedCourseLog[] }>(
    '/api/admin/courses/featured-logs'
  );
  return response.data;
};

export const getFeaturedCourse = async (): Promise<{ success: boolean; data: AdminCourse | null }> => {
  const response = await adminApi.get<{ success: boolean; data: AdminCourse | null }>(
    '/api/admin/courses/featured'
  );
  return response.data;
};

// ==========================================
// 4. CATEGORY MANAGEMENT
// ==========================================

export const getCategories = async (params = ''): Promise<PaginatedResponse<Category>> => {
  const response = await adminApi.get<PaginatedResponse<Category>>(`/api/admin/categories/filter${params}`);
  return response.data;
};
export const getCategoryById = async (id: string): Promise<{ success: boolean; data: Category }> => {
  const response = await adminApi.get<{ success: boolean; data: Category }>(`/api/admin/categories/${id}`);
  return response.data;
};

export const createCategory = async (data: Partial<Category>): Promise<{ success: boolean; data: Category }> => {
  const response = await adminApi.post<{ success: boolean; data: Category }>('/api/admin/categories', data);
  return response.data;
};

export const updateCategory = async (id: string, data: Partial<Category>): Promise<{ success: boolean; data: Category }> => {
  const response = await adminApi.put<{ success: boolean; data: Category }>(`/api/admin/categories/${id}`, data);
  return response.data;
};

export const deleteCategory = async (id: string): Promise<{ success: boolean }> => {
  const response = await adminApi.delete<{ success: boolean }>(`/api/admin/categories/${id}`);
  return response.data;
};

// ==========================================
// 5. DYNAMIC FORM BUILDER (KYC)
// ==========================================

export const getKycFields = async (): Promise<{ success: boolean; data: any[] }> => {
  const response = await adminApi.get<{ success: boolean; data: any[] }>('/api/admin/kyc/kyc-fields');
  return response.data;
};

export const createKycField = async (data: Record<string, unknown>): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.post<{ success: boolean; data: any }>('/api/admin/kyc/kyc-fields', data);
  return response.data;
};

export const updateKycField = async (id: string, data: Record<string, unknown>): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.put<{ success: boolean; data: any }>(`/api/admin/kyc/kyc-fields/${id}`, data);
  return response.data;
};

export const getKycFieldById = async (id: string): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.get<{ success: boolean; data: any }>(`/api/admin/kyc/kyc-fields/${id}`);
  return response.data;
};

export const verifyKycStatus = async (
  userId: string,
  decision: 'APPROVED' | 'REJECTED',
  feedback?: string
): Promise<{ success: boolean; message: string; data: UserKycRecord }> => {
  try {
    const response = await adminApi.post<{ success: boolean; message: string; data: UserKycRecord }>(
      '/api/admin/kyc/verify',
      {
        userId,
        decision,
        feedback,
      }
    );
    return response.data;
  } catch (error: any) {
    if (error.response && error.response.status === 404) {
      const response = await adminApi.put<{ success: boolean; message: string; data: UserKycRecord }>(
        `/api/admin/kyc/kyc-review/${userId}`,
        {
          status: decision,
          admin_feedback: feedback,
        }
      );
      return response.data;
    }
    throw error;
  }
};

// ==========================================
// 6. INFLUENCER / AFFILIATE MANAGEMENT
// ==========================================

export const getInfluencers = async (): Promise<{ success: boolean; data: any[] }> => {
  const response = await adminApi.get<{ success: boolean; data: any[] }>('/api/admin/influencer');
  return response.data;
};

export const getInfluencerById = async (id: string): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.get<{ success: boolean; data: any }>(`/api/admin/influencer/${id}`);
  return response.data;
};

export const createInfluencer = async (data: Record<string, unknown>): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.post<{ success: boolean; data: any }>('/api/admin/influencer', data);
  return response.data;
};

export const updateInfluencer = async (id: string, data: Record<string, unknown>): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.put<{ success: boolean; data: any }>(`/api/admin/influencer/${id}`, data);
  return response.data;
};

export const getInfluencersFilter = async (q: string): Promise<{ success: boolean; data: any[] }> => {
  const response = await adminApi.get<{ success: boolean; data: any[] }>(`/api/admin/influencer/filter?q=${q}`);
  return response.data;
};

// ==========================================
// 7. ASSESSMENT TEMPLATES
// ==========================================

export const getAssessmentTemplates = async (params = ''): Promise<{ success: boolean; data: any[]; meta?: { total: number; page: number; limit: number; totalPages: number } }> => {
  const response = await adminApi.get<{ success: boolean; data: any[]; meta?: { total: number; page: number; limit: number; totalPages: number } }>(`/api/admin/assessments${params}`);
  return response.data;
};

export const getAssessmentTemplateById = async (id: string): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.get<{ success: boolean; data: any }>(`/api/admin/assessments/${id}`);
  return response.data;
};

export const createAssessmentTemplate = async (data: Record<string, unknown>): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.post<{ success: boolean; data: any }>('/api/admin/assessments', data);
  return response.data;
};

export const updateAssessmentTemplate = async (id: string, data: Record<string, unknown>): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.put<{ success: boolean; data: any }>(`/api/admin/assessments/${id}`, data);
  return response.data;
};

export const deleteAssessmentTemplate = async (id: string): Promise<{ success: boolean }> => {
  const response = await adminApi.delete<{ success: boolean }>(`/api/admin/assessments/${id}`);
  return response.data;
};

export const getTemplateFields = async (templateId: string): Promise<{ success: boolean; data: any[] }> => {
  const response = await adminApi.get<{ success: boolean; data: any[] }>(`/api/admin/assessments/${templateId}/fields`);
  return response.data;
};

export const syncTemplateFields = async (
  templateId: string,
  data: Record<string, unknown>
): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.put<{ success: boolean; data: any }>(`/api/admin/assessments/${templateId}/fields/sync`, data);
  return response.data;
};

// ==========================================
// 8. DOCUMENTS & PROFILE
// ==========================================

export const uploadDocument = async (file: File): Promise<{ success: boolean; data: any }> => {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await adminApi.post<{ success: boolean; data: any }>('/api/admin/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const updateProfile = async (data: { display_name?: string; avatar_doc_id?: string }): Promise<{ success: boolean; data: User }> => {
  const response = await adminApi.patch<{ success: boolean; data: User }>('/api/admin/users/me', data);
  return response.data;
};

export const getDocumentUrl = async (docId: string): Promise<{ success: boolean; data: { url: string; direct_url?: string } }> => {
  const response = await adminApi.get<{ success: boolean; data: { url: string; direct_url?: string } }>(`/api/admin/documents/${docId}?json=true`);
  return response.data;
};

// ==========================================
// 9. COURSE BUILDER (ECOSYSTEM)
// ==========================================

export const createCourseShell = async (data: Partial<Course>): Promise<{ success: boolean; data: Course }> => {
  const response = await adminApi.post<{ success: boolean; data: Course }>('/api/admin/courses', data);
  return response.data;
};

export const updateCourseShell = async (id: string, data: Partial<Course>): Promise<{ success: boolean; data: Course }> => {
  const response = await adminApi.patch<{ success: boolean; data: Course }>(`/api/admin/courses/${id}`, data);
  return response.data;
};

export const createModule = async (data: Partial<Module>): Promise<{ success: boolean; data: Module }> => {
  const response = await adminApi.post<{ success: boolean; data: Module }>('/api/admin/modules', data);
  return response.data;
};

export const updateModule = async (id: string, data: Partial<Module>): Promise<{ success: boolean; data: Module }> => {
  const response = await adminApi.patch<{ success: boolean; data: Module }>(`/api/admin/modules/${id}`, data);
  return response.data;
};

export const createLearningUnit = async (data: Partial<LearningUnit>): Promise<{ success: boolean; data: LearningUnit }> => {
  const response = await adminApi.post<{ success: boolean; data: LearningUnit }>('/api/admin/units', data);
  return response.data;
};

export const updateLearningUnit = async (id: string, data: Partial<LearningUnit>): Promise<{ success: boolean; data: LearningUnit }> => {
  const response = await adminApi.patch<{ success: boolean; data: LearningUnit }>(`/api/admin/units/${id}`, data);
  return response.data;
};

export const getCourseTree = async (id: string): Promise<{ success: boolean; data: any }> => {
  const response = await adminApi.get<{ success: boolean; data: any }>(`/api/admin/courses/${id}/tree`);
  return response.data;
};

export const getCoursePriceHistory = async (id: string): Promise<{ success: boolean; count: number; current_pricing: any; data: any[] }> => {
  const response = await adminApi.get<{ success: boolean; count: number; current_pricing: any; data: any[] }>(`/api/admin/courses/${id}/price-history`);
  return response.data;
};

// ==========================================
// STUDENT PAYOUTS & REFERRAL SYSTEM CONFIG
// ==========================================

export interface AdminPayoutItem {
  _id: string;
  user_id: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    wallet_balance: number;
    avatar_url?: string;
  };
  amount: number;
  payout_method: 'UPI' | 'BANK_TRANSFER';
  payout_details: string;
  status: 'PENDING' | 'PAID' | 'REJECTED';
  payment_proof_url?: string | null;
  admin_transaction_id?: string | null;
  admin_note?: string | null;
  createdAt: string;
  processed_at?: string | null;
}

export const getAllPayoutRequests = async (status?: string): Promise<{
  success: boolean;
  count: number;
  data: AdminPayoutItem[];
}> => {
  const url = status ? `/api/admin/payouts?status=${status}` : '/api/admin/payouts';
  const response = await adminApi.get(url);
  return response.data;
};

export const processAdminPayout = async (
  id: string,
  data: { admin_transaction_id: string; payment_proof_url: string; admin_note?: string }
): Promise<{
  success: boolean;
  message: string;
  data: AdminPayoutItem;
}> => {
  const response = await adminApi.post(`/api/admin/payouts/${id}/pay`, data);
  return response.data;
};

export const rejectAdminPayout = async (
  id: string,
  data: { reason: string }
): Promise<{
  success: boolean;
  message: string;
  data: AdminPayoutItem;
}> => {
  const response = await adminApi.post(`/api/admin/payouts/${id}/reject`, data);
  return response.data;
};

export const getReferralSettings = async (): Promise<{
  success: boolean;
  data: {
    referral_unlock_months: number;
    referral_discount_percentage: number;
    referral_commission_percentage: number;
    minimum_withdrawal_amount: number;
  };
}> => {
  const response = await adminApi.get('/api/admin/payouts/settings/referral');
  return response.data;
};

export const updateReferralSettings = async (data: {
  referral_unlock_months: number;
  referral_discount_percentage: number;
  referral_commission_percentage: number;
  minimum_withdrawal_amount: number;
}): Promise<{
  success: boolean;
  message: string;
  data: any;
}> => {
  const response = await adminApi.put('/api/admin/payouts/settings/referral', data);
  return response.data;
};

export const uploadPayoutProofScreenshot = async (file: File): Promise<{
  success: boolean;
  data: {
    _id: string;
    url: string;
    direct_url?: string;
  };
}> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await adminApi.post('/api/admin/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

/**
 * Student Directory & Full Student Profile (Admin)
 */
export const getStudentsList = async (params = '') => {
  const response = await adminApi.get<{
    success: boolean;
    data: any[];
    pagination?: {
      totalDocs: number;
      limit: number;
      page: number;
      totalPages: number;
    };
  }>(`/api/admin/users${params}`);
  return response.data;
};

export const getAdminStudentProfile = async (studentId: string) => {
  const response = await adminApi.get<{
    success: boolean;
    data: {
      student: any;
      kyc_answers: any[];
      enrollments: any[];
    };
  }>(`/api/admin/students/${studentId}/profile`);
  return response.data;
};

export const revokeAdminStudent = async (studentId: string, is_blocked?: boolean) => {
  const response = await adminApi.patch<{
    success: boolean;
    message: string;
    data: { _id: string; is_blocked: boolean };
  }>(`/api/admin/students/${studentId}/revoke`, typeof is_blocked === 'boolean' ? { is_blocked } : {});
  return response.data;
};

export const deleteAdminStudent = async (studentId: string) => {
  const response = await adminApi.delete<{
    success: boolean;
    message: string;
  }>(`/api/admin/students/${studentId}`);
  return response.data;
};

export const getAdminTransactions = async () => {
  const response = await adminApi.get<{
    success: boolean;
    data: {
      orders: any[];
      wallet_transactions: any[];
      summary: {
        total_orders: number;
        paid_orders: number;
        total_revenue: number;
        total_discounts: number;
        total_commissions: number;
        total_wallet_entries: number;
      };
    };
  }>('/api/admin/transactions');
  return response.data;
};

