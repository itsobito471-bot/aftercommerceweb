import axios from 'axios';

// Base backend URL configuration
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001';

// Central Axios client instance for student / user-side platform operations
export const userApi = axios.create({
  baseURL: BACKEND_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Cookie retrieval helper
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
 * User Token Retrieval Utility
 * Retrieves active JWT student authentication token from localStorage or document cookies
 */
export const getUserToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('student_token') || getCookie('student_token');
  } catch {
    return getCookie('student_token');
  }
};

/**
 * User Profile Data Retrieval Utility
 */
export const getUserData = (): any | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('student_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Sets authenticated student session in both localStorage and browser cookies
 */
export const setUserAuth = (token: string, user: any): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('student_token', token);
    localStorage.setItem('student_user', JSON.stringify(user || {}));
    document.cookie = `student_token=${token}; path=/; max-age=604800; SameSite=Lax`;
    window.dispatchEvent(new Event('student_user_updated'));
  } catch (err) {
    console.error('Failed to store student auth session:', err);
  }
};

/**
 * Clears student session credentials from storage and cookies
 */
export const clearUserAuth = (): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('student_token');
    localStorage.removeItem('student_user');
    document.cookie = 'student_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
  } catch (err) {
    console.error('Failed to clear student auth session:', err);
  }
};

/**
 * Quick boolean check if a student token is active
 */
export const isUserLoggedIn = (): boolean => {
  return Boolean(getUserToken());
};

// ==========================================
// AXIOS INTERCEPTORS
// ==========================================

// Request Interceptor: Inject Student Authorization Bearer token automatically
userApi.interceptors.request.use(
  (config) => {
    const token = getUserToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Catch 401 unauthorized / single-system session terminations
userApi.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      
      // 401 Unauthorized or Session Terminated due to single-system login policy
      if (status === 401) {
        const isSessionTerminated = Boolean(data?.sessionTerminated);
        const reason = data?.message || (isSessionTerminated 
          ? 'You have been logged out because your account was logged in from another device/browser.'
          : 'Your session has expired. Please sign in again.');

        // Wipe local credentials immediately
        clearUserAuth();

        if (typeof window !== 'undefined') {
          // Broadcast custom event so active pages & UI components (Navbar, Course viewer) can notify the user immediately
          window.dispatchEvent(
            new CustomEvent('user-session-terminated', {
              detail: {
                reason,
                sessionTerminated: isSessionTerminated,
              },
            })
          );
        }
      }
    }
    return Promise.reject(error);
  }
);

// ==========================================
// 1. AUTHENTICATION SERVICE METHODS
// ==========================================

export interface UserAuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  user?: any;
}

/**
 * Register a new student account
 */
export const registerUser = async (payload: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<UserAuthResponse> => {
  const response = await userApi.post<UserAuthResponse>('/api/auth/register', payload);
  if (response.data?.success && response.data.token) {
    setUserAuth(response.data.token, response.data.user);
  }
  return response.data;
};

/**
 * Sign in existing student account
 * Enforces single system login: old sessions on other systems are invalidated by the server
 */
export const loginUser = async (credentials: {
  email: string;
  password: string;
}): Promise<UserAuthResponse> => {
  const response = await userApi.post<UserAuthResponse>('/api/auth/login', credentials);
  if (response.data?.success && response.data.token) {
    setUserAuth(response.data.token, response.data.user);
  }
  return response.data;
};

/**
 * Fetch currently logged in student profile and verify session validity
 */
export const getUserProfile = async (): Promise<{ success: boolean; user?: any; message?: string }> => {
  const response = await userApi.get<{ success: boolean; user?: any; message?: string }>('/api/auth/me');
  return response.data;
};

/**
 * Log out current student session and clear server-side session tracking
 */
export const logoutUser = async (): Promise<{ success: boolean; message?: string }> => {
  try {
    const response = await userApi.post<{ success: boolean; message?: string }>('/api/auth/logout');
    clearUserAuth();
    return response.data;
  } catch {
    clearUserAuth();
    return { success: true, message: 'Logged out locally.' };
  }
};

// ==========================================
// 2. PUBLIC & CATALOG SERVICE METHODS
// ==========================================

export interface CategoryItem {
  _id: string;
  name: string;
  slug?: string;
  is_active?: boolean;
  courseCount?: number;
  routeCode?: string;
  gateCode?: string;
  trackTag?: string;
  tierTag?: string;
  color?: string;
}

/**
 * Fetch active categories with launched courses
 */
export const getCategoriesWithCourses = async (includeEmpty: boolean = false): Promise<{ success: boolean; data: CategoryItem[] }> => {
  const response = await userApi.get<{ success: boolean; data: CategoryItem[] }>(
    `/api/public/categories-with-courses${includeEmpty ? '?includeEmpty=true' : ''}`
  );
  return response.data;
};

/**
 * Fetch public course catalog, optionally filtered by categoryId
 */
export const getPublicCourses = async (categoryId?: string): Promise<{ success: boolean; data: any[]; count: number }> => {
  const url = categoryId ? `/api/public/courses?categoryId=${encodeURIComponent(categoryId)}` : '/api/public/courses';
  const response = await userApi.get<{ success: boolean; data: any[]; count: number }>(url);
  return response.data;
};

/**
 * Fetch featured spotlight course
 */
export const getFeaturedPublicCourse = async (): Promise<{ success: boolean; data: any }> => {
  const response = await userApi.get<{ success: boolean; data: any }>('/api/public/courses/featured');
  return response.data;
};

/**
 * Fetch public course preview and curriculum outline (content gated)
 */
export const getPublicCoursePreview = async (
  courseId: string
): Promise<{
  success: boolean;
  status: string;
  has_setup: boolean;
  is_enrolled?: boolean;
  completed_unit_ids?: string[];
  message?: string;
  data: any;
}> => {
  const response = await userApi.get<{
    success: boolean;
    status: string;
    has_setup: boolean;
    is_enrolled?: boolean;
    completed_unit_ids?: string[];
    message?: string;
    data: any;
  }>(`/api/public/courses/${encodeURIComponent(courseId)}/preview`);
  return response.data;
};

/**
 * Fetch logged-in student's progress and active enrollments
 */
export const getStudentProgress = async (): Promise<{ success: boolean; data: any; enrollments: any[] }> => {
  const response = await userApi.get<{ success: boolean; data: any; enrollments: any[] }>('/api/public/courses/my-progress');
  return response.data;
};

/**
 * Enroll student in course with payment details
 */
export const enrollInCourse = async (
  courseId: string,
  paymentData?: {
    order_id?: string;
    payment_id?: string;
    amount?: number;
    payment_method?: string;
    referral_code?: string;
  }
): Promise<{
  success: boolean;
  message: string;
  enrollment?: any;
  order?: any;
}> => {
  const response = await userApi.post<{
    success: boolean;
    message: string;
    enrollment?: any;
    order?: any;
  }>(`/api/public/courses/${encodeURIComponent(courseId)}/enroll`, paymentData || {});
  return response.data;
};

/**
 * Record a learning unit as completed for the enrolled student
 */
export const completeCourseUnit = async (
  courseId: string,
  unitId: string
): Promise<{
  success: boolean;
  message: string;
  data?: {
    completed_unit_ids: string[];
    progress: number;
    completedNodes: number;
    totalNodes: number;
    last_accessed_unit_id?: string;
  };
}> => {
  const response = await userApi.post<{
    success: boolean;
    message: string;
    data?: {
      completed_unit_ids: string[];
      progress: number;
      completedNodes: number;
      totalNodes: number;
      last_accessed_unit_id?: string;
    };
  }>(`/api/public/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(unitId)}/complete`);
  return response.data;
};

export interface CandidateDashboardData {
  student: {
    _id: string;
    name: string;
    email: string;
    phone?: string | null;
    role: string;
    createdAt: string;
    scout_rank: string;
    rank_tier: number;
    total_xp: number;
  };
  streak: {
    current_streak: number;
    longest_streak: number;
    last_active_date: string;
    weekly_activity: Array<{
      day: string;
      date: string;
      isActive: boolean;
      isToday: boolean;
      isPastOrToday: boolean;
    }>;
  };
  metrics: {
    total_enrolled: number;
    completed_count: number;
    in_progress_count: number;
    total_nodes_mastered: number;
    total_learning_minutes: number;
    total_learning_hours: string;
  };
  active_courses: Array<{
    enrollment_id: string;
    course: {
      _id: string;
      title: string;
      slug: string;
      category: string;
      tutor_name: string;
      tutor_role: string;
      thumbnail_url?: string | null;
      validity_days: number;
      price: number;
    };
    progress: number;
    completedNodes: number;
    totalNodes: number;
    nodesLeft: number;
    status: string;
    enrolled_at: string;
    completed_at?: string | null;
    expiry_date: string;
    upcoming_unit?: {
      _id: string;
      title: string;
      type: string;
      module_title: string;
      duration_minutes: number;
    } | null;
    total_duration_minutes: number;
    completed_duration_minutes: number;
    certificate?: {
      credential_id: string;
      certificate_url: string;
      issued_at: string;
    } | null;
  }>;
  completed_courses: Array<{
    enrollment_id: string;
    course: {
      _id: string;
      title: string;
      slug: string;
      category: string;
      tutor_name: string;
      tutor_role: string;
      thumbnail_url?: string | null;
      validity_days: number;
      price: number;
    };
    progress: number;
    completedNodes: number;
    totalNodes: number;
    nodesLeft: number;
    status: string;
    enrolled_at: string;
    completed_at?: string | null;
    expiry_date: string;
    total_duration_minutes: number;
    completed_duration_minutes: number;
    certificate?: {
      credential_id: string;
      certificate_url: string;
      issued_at: string;
    } | null;
  }>;
  recent_certificates: Array<{
    credential_id: string;
    certificate_url: string;
    issued_at: string;
    course_title: string;
    course_id: string;
  }>;
}

/**
 * Fetch candidate dashboard telemetry (streak, active & completed courses, certificates, XP)
 */
export const getCandidateDashboardData = async (): Promise<{
  success: boolean;
  message?: string;
  data: CandidateDashboardData;
}> => {
  const response = await userApi.get<{
    success: boolean;
    message?: string;
    data: CandidateDashboardData;
  }>('/api/public/candidate/dashboard');
  return response.data;
};

// ==========================================
// MANDATORY KYC & ONBOARDING PROFILES
// ==========================================

export interface KycField {
  _id: string;
  field_name: string;
  field_label: string;
  field_type: 'TEXT' | 'NUMBER' | 'DATE' | 'DROPDOWN' | 'FILE' | 'TEXTAREA';
  options?: string[];
  is_required: boolean;
  order: number;
  description?: string;
}

export interface StudentKycFormData {
  is_kyc_completed: boolean;
  kyc_completed_at?: string | null;
  fields: KycField[];
  submitted_answers: Record<string, any>;
}

export const getStudentKycStatus = async (): Promise<{
  success: boolean;
  is_kyc_completed: boolean;
  kyc_completed_at?: string | null;
  user?: any;
}> => {
  const response = await userApi.get('/api/student/kyc/status');
  return response.data;
};

export const getStudentKycForm = async (): Promise<{
  success: boolean;
  data: StudentKycFormData;
}> => {
  const response = await userApi.get('/api/student/kyc/form', {
    headers: { 'Cache-Control': 'no-cache' },
    params: { _t: Date.now() }
  });
  const raw = response.data;
  if (raw?.success && Array.isArray(raw.data)) {
    const fields: KycField[] = raw.data.map((f: any) => ({
      _id: String(f._id),
      field_name: f.field_name || String(f._id),
      field_label: f.field_label || f.label || '',
      field_type: f.field_type || f.input_type || 'TEXT',
      options: f.options || [],
      is_required: Boolean(f.is_required),
      order: f.order ?? f.order_index ?? 0,
      description: f.description || ''
    }));
    const submittedMap: Record<string, any> = {};
    if (Array.isArray(raw.submitted_answers)) {
      raw.submitted_answers.forEach((ans: any) => {
        const fid = String(ans.field_id?._id || ans.field_id || '');
        if (fid) submittedMap[fid] = ans.value;
      });
    }
    return {
      success: true,
      data: {
        is_kyc_completed: Boolean(raw.is_kyc_completed),
        kyc_completed_at: raw.kyc_completed_at || null,
        fields,
        submitted_answers: submittedMap
      }
    };
  }
  return raw;
};

export const submitStudentKyc = async (answers: Record<string, any>): Promise<{
  success: boolean;
  message: string;
}> => {
  const response = await userApi.post('/api/student/kyc/submit', { answers });
  return response.data;
};

export const uploadStudentDocument = async (file: File): Promise<{
  success: boolean;
  message?: string;
  data: {
    _id: string;
    url: string;
    direct_url?: string;
    original_name?: string;
  };
}> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await userApi.post('/api/student/kyc/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// ==========================================
// CANDIDATE PROFILE & AVATAR ENGINE
// ==========================================

export const updateStudentProfile = async (data: {
  name?: string;
  phone?: string;
  avatar_url?: string;
  avatar_doc_id?: string;
}): Promise<{
  success: boolean;
  message: string;
  user: any;
}> => {
  const response = await userApi.put('/api/auth/profile', data);
  if (response.data?.user) {
    // Update local cached user profile
    const token = getUserToken();
    if (token) {
      setUserAuth(token, response.data.user);
    }
  }
  return response.data;
};

// ==========================================
// REFERRAL CODES, UNLOCK SCHEDULE & COMMISSIONS
// ==========================================

export interface StudentReferralStatus {
  has_completed_course: boolean;
  completion_date?: string | null;
  unlock_months: number;
  unlock_date?: string | null;
  is_eligible: boolean;
  referral_code?: string | null;
  discount_percentage: number;
  commission_percentage: number;
  minimum_withdrawal: number;
  wallet_balance: number;
  total_referrals: number;
  total_earnings: number;
}

export const getStudentReferralStatus = async (): Promise<{
  success: boolean;
  data: StudentReferralStatus;
}> => {
  const response = await userApi.get('/api/student/referral/status');
  return response.data;
};

export const customizeStudentReferralCode = async (custom_code: string): Promise<{
  success: boolean;
  message: string;
  data: any;
}> => {
  const response = await userApi.post('/api/student/referral/customize-code', { custom_code });
  return response.data;
};

export const validateReferralCode = async (code: string): Promise<{
  success: boolean;
  data: {
    code: string;
    valid: boolean;
    type: 'STUDENT' | 'INFLUENCER';
    referrer_name: string;
    discount_percentage: number;
  };
}> => {
  const response = await userApi.post('/api/student/referral/validate', { code });
  return response.data;
};

// ==========================================
// CANDIDATE WALLET & PAYOUT SYSTEM
// ==========================================

export interface WalletTransactionItem {
  _id: string;
  amount: number;
  transaction_type: 'CREDIT' | 'DEBIT' | 'WITHDRAWAL' | 'REFUND';
  description: string;
  createdAt: string;
}

export interface WithdrawalRequestItem {
  _id: string;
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

export interface StudentWalletLedger {
  wallet_balance: number;
  total_withdrawn: number;
  pending_withdrawal: number;
  transactions: WalletTransactionItem[];
  withdrawals: WithdrawalRequestItem[];
}

export const getStudentWalletLedger = async (): Promise<{
  success: boolean;
  data: StudentWalletLedger;
}> => {
  const response = await userApi.get('/api/student/referral/wallet');
  return response.data;
};

export const submitStudentWithdrawal = async (data: {
  amount: number;
  payout_method: 'UPI' | 'BANK_TRANSFER';
  payout_details: string;
}): Promise<{
  success: boolean;
  message: string;
  data: WithdrawalRequestItem;
}> => {
  const response = await userApi.post('/api/student/referral/withdraw', data);
  return response.data;
};

