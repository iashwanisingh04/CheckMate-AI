// ─── API Types ────────────────────────────────────────────────────────────────

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type ConfidenceLabel = 'LOW' | 'MEDIUM' | 'HIGH';
export type VerificationStatus = 'SUPPORTED' | 'CONTRADICTED' | 'UNVERIFIED';

export interface EvidenceItem {
  document_id: string;
  document_title: string;
  snippet: string;
  similarity_score: number;
  supports_response: boolean;
}

export interface ClaimItem {
  claim: string;
  is_verifiable: boolean;
  verification_status: VerificationStatus;
}

export interface AnalyzeRequest {
  user_query: string;
  llm_response: string;
  context?: string;
  enable_rag?: boolean;
  enable_confidence?: boolean;
  tags?: string[];
}

export interface AnalyzeResponse {
  id: string;
  created_at: string;
  user_query: string;
  llm_response: string;
  confidence_score: number;
  confidence_label: ConfidenceLabel;
  entropy_score: number | null;
  rag_verified: boolean | null;
  rag_similarity_score: number | null;
  supporting_evidence: EvidenceItem[] | null;
  is_hallucination: boolean;
  hallucination_risk: RiskLevel;
  explanation: string;
  detected_claims: ClaimItem[] | null;
  model_used: string | null;
  processing_time_ms: number | null;
  tags: string[] | null;
}

export interface AnalysisSummary {
  id: string;
  created_at: string;
  user_query: string;
  confidence_score: number;
  confidence_label: ConfidenceLabel;
  is_hallucination: boolean;
  hallucination_risk: RiskLevel;
  model_used: string | null;
  processing_time_ms: number | null;
}

export interface AnalysisListResponse {
  items: AnalysisSummary[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface KnowledgeDocument {
  id: string;
  created_at: string;
  title: string;
  content: string;
  source: string | null;
  category: string | null;
  file_type: string | null;
  is_indexed: boolean;
  chunk_count: number;
}

export interface KnowledgeDocumentList {
  items: KnowledgeDocument[];
  total: number;
}

export interface KnowledgeDocumentCreate {
  title: string;
  content: string;
  source?: string;
  category?: string;
}

export interface StatsResponse {
  total_analyses: number;
  hallucinations_detected: number;
  hallucination_rate: number;
  avg_confidence_score: number;
  avg_processing_time_ms: number;
  knowledge_base_documents: number;
  risk_distribution: Record<RiskLevel, number>;
}

export interface HealthResponse {
  status: string;
  version: string;
  environment: string;
  database: string;
  faiss_index: string;
  llm_provider: string;
}

export interface FeedbackCreate {
  analysis_id: string;
  is_correct: boolean;
  user_comment?: string;
}
