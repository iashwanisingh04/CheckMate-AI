import axios, { AxiosError, AxiosInstance } from 'axios';
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  AnalysisListResponse,
  KnowledgeDocument,
  KnowledgeDocumentList,
  KnowledgeDocumentCreate,
  StatsResponse,
  HealthResponse,
  FeedbackCreate,
  RiskLevel,
} from '@/types/api';

// ── Axios instance ─────────────────────────────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 120_000,   // 2 min for LLM inference
});

// ── Error interceptor ──────────────────────────────────────────────────────────
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ detail: string }>) => {
    const message =
      error.response?.data?.detail ||
      error.message ||
      'An unexpected error occurred';
    return Promise.reject(new Error(message));
  }
);

// ═══════════════════════════════════════════════════════════════════════════════
//  Analysis API
// ═══════════════════════════════════════════════════════════════════════════════
export const analyzeApi = {
  analyze: async (payload: AnalyzeRequest): Promise<AnalyzeResponse> => {
    const { data } = await api.post<AnalyzeResponse>('/analyze/', payload);
    return data;
  },

  getAnalysis: async (id: string): Promise<AnalyzeResponse> => {
    const { data } = await api.get<AnalyzeResponse>(`/analyze/${id}`);
    return data;
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
//  History API
// ═══════════════════════════════════════════════════════════════════════════════
export const historyApi = {
  listHistory: async (params: {
    page?: number;
    page_size?: number;
    risk?: RiskLevel | '';
  }): Promise<AnalysisListResponse> => {
    const { data } = await api.get<AnalysisListResponse>('/history/', { params });
    return data;
  },

  deleteAnalysis: async (id: string): Promise<void> => {
    await api.delete(`/history/${id}`);
  },

  getStats: async (): Promise<StatsResponse> => {
    const { data } = await api.get<StatsResponse>('/history/stats/summary');
    return data;
  },

  submitFeedback: async (payload: FeedbackCreate): Promise<void> => {
    await api.post('/history/feedback', payload);
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
//  Knowledge Base API
// ═══════════════════════════════════════════════════════════════════════════════
export const knowledgeBaseApi = {
  listDocuments: async (page = 1, pageSize = 20): Promise<KnowledgeDocumentList> => {
    const { data } = await api.get<KnowledgeDocumentList>('/knowledge-base/', {
      params: { page, page_size: pageSize },
    });
    return data;
  },

  addDocument: async (payload: KnowledgeDocumentCreate): Promise<KnowledgeDocument> => {
    const { data } = await api.post<KnowledgeDocument>('/knowledge-base/', payload);
    return data;
  },

  uploadFile: async (file: File, category?: string): Promise<KnowledgeDocument> => {
    const formData = new FormData();
    formData.append('file', file);
    if (category) formData.append('category', category);
    const { data } = await api.post<KnowledgeDocument>('/knowledge-base/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  deleteDocument: async (id: string): Promise<void> => {
    await api.delete(`/knowledge-base/${id}`);
  },

  reindex: async (): Promise<{ message: string; total_chunks: number }> => {
    const { data } = await api.post('/knowledge-base/reindex');
    return data;
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
//  Health API
// ═══════════════════════════════════════════════════════════════════════════════
export const healthApi = {
  check: async (): Promise<HealthResponse> => {
    const { data } = await api.get<HealthResponse>('/health/');
    return data;
  },
};

export default api;
