import { apiClient } from './client';

export type ResponseType = 'PASS_FAIL' | 'YES_NO' | 'NUMBER' | 'MEASUREMENT' | 'DROPDOWN' | 'TEXT' | 'SERIAL';
export type Severity = 'CRITICAL' | 'MAJOR' | 'MINOR' | 'OBSERVATION';
export const qualityLabel = (name: string) => name.toLowerCase().replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());
export type Criterion = {
  code: string; description: string; instructions?: string; section?: string; unit?: string;
  responseType: ResponseType; minimum?: number; maximum?: number; expected?: string; options?: string[];
  mandatory: boolean; evidenceRequired: boolean; allowNotApplicable?: boolean; allowDisposition?: boolean;
  requiresVerification?: boolean; category: string; severity: Severity;
};
export type Checkpoint = {
  id: string; code: string; name: string; active: boolean; version: number; item_id: string | null;
  stage_id: string | null; template_id: string | null; inspection_type: string; mandatory: boolean;
  safety_critical: boolean; sample_percent: number; sequence: number; responsible_role_id: number | null; criteria: Criterion[];
};
export type Option = { id: string | number; name: string; stage_id?: string | null; item_id?: string | null };
export type Category = { code: string; name: string; active: boolean };
export type Catalog = {
  checkpoints: Checkpoint[]; categories: Category[]; roles: Option[]; items: Option[]; stages: Option[];
  operations: Option[]; workstations: Option[]; teams: Option[]; employees: Option[];
};
export type Answer = { code: string; value: string; notes?: string; notApplicable?: boolean; evidence?: string[]; result?: string };
export type Inspection = {
  id: string; code: string; name: string; unit_code: string; unit_id: string; vin: string | null; order_id: string;
  job_card_id: string; job_card_number?: string; operation_name?: string; stage_name?: string; item_name?: string;
  version: number; criteria: Criterion[]; outcome: string; inspected_at: string | null; inspector?: string;
  responses: Answer[]; evidence: string[]; remarks: string | null; reinspection_criterion?: string; rework_id: string | null;
};
export type Action = { instructions: string; user_id: number; team_id?: string; supervisor_id?: number; due_date: string; priority: string; status: string; remarks?: string };
export type Defect = {
  id: string; inspection_id: string; unit_code: string; vin: string | null; criterion_code: string; category_name: string;
  description: string; severity: Severity; status: string; blocking: boolean; verification_required: boolean;
  disposition_allowed: boolean;
  action: Action | null; assignee: string | null; created_at: string; job_card_number: string; item_name: string;
};
export type Rework = { id: string; defect_id: string; job_card_number: string; status: string; assignee: string | null;
  instructions?: string; actual_start_at?: string; actual_end_at?: string;
  labour?: { labour_entry_id: string; active_hours: string; approval_status: string }[];
  sessions?: { session_id: string; active_minutes: number; status: string }[];
  consumption?: { consumption_id: string; consumption_number: string; consumed_quantity: string; status: string }[];
};
type Metric = { count: number; name?: string; outcome?: string; severity?: string; failed?: number; team_name?: string };
export type Dashboard = {
  outcomes: Metric[]; severity: Metric[]; byModel: Metric[]; byStage: Metric[]; byEmployee: Metric[]; reinspections: Metric[];
  firstPass: { percent: string | null; inspected: number; first_pass: number }; rework: Rework[];
  holds: { unit_code: string; vin_number: string | null; reasons: string[] }[];
};
export type History = {
  unit: { unit_code: string; vin_number: string | null; item_name: string; order_number: string; status: string; batch_code?: string; serial_number?: string };
  inspections: Inspection[]; defects: Defect[]; rework: Rework[]; blockers: { reason: string }[];
  events: { id: string; event: string; actor: string | null; created_at: string; details: { reason?: string; conditions?: string } }[];
};

const root = '/production/quality';

export const qualityApi = {
  catalog: () => apiClient.get<Catalog>(`${root}/catalog`).then(({ data }) => data),
  dashboard: () => apiClient.get<Dashboard>(`${root}/dashboard`).then(({ data }) => data),
  inspections: () => apiClient.get<Inspection[]>(`${root}/inspections`).then(({ data }) => data),
  inspection: (id: string) => apiClient.get<Inspection>(`${root}/inspections/${id}`).then(({ data }) => data),
  defects: () => apiClient.get<Defect[]>(`${root}/defects`).then(({ data }) => data),
  history: (vin: string) => apiClient.get<History>(`${root}/history/${encodeURIComponent(vin)}`).then(({ data }) => data),
  saveCheckpoint: (payload: object, id?: string) => apiClient.post(`${root}/checkpoints${id ? `/${id}/versions` : ''}`, payload),
  active: (id: string, active: boolean) => apiClient.patch(`${root}/checkpoints/${id}/active`, { active }),
  saveCategory: (payload: Category) => apiClient.post(`${root}/categories`, payload),
  submit: (id: string, payload: { responses: Answer[]; remarks?: string; evidence?: string[] }) => apiClient.post(`${root}/inspections/${id}/submit`, payload),
  upload: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<{ id: string; filename: string }>(`${root}/inspections/${id}/evidence`, form).then(({ data }) => data);
  },
  download: (id: string) => apiClient.get<Blob>(`${root}/evidence/${id}`, { responseType: 'blob' }),
  assign: (id: string, payload: object) => apiClient.post(`${root}/defects/${id}/action`, payload),
  actionStatus: (id: string, payload: object) => apiClient.patch(`${root}/defects/${id}/action`, payload),
  rework: (id: string, payload: object) => apiClient.post(`${root}/defects/${id}/rework`, payload),
  disposition: (id: string, payload: object) => apiClient.post(`${root}/defects/${id}/disposition`, payload),
  reopen: (id: string, payload: object) => apiClient.post(`${root}/defects/${id}/reopen`, payload),
  transition: (id: string, payload: object) => apiClient.patch(`${root}/rework/${id}/status`, payload),
  labour: (id: string, payload: object) => apiClient.post(`${root}/rework/${id}/labour`, payload),
  consumption: (id: string, payload: object) => apiClient.post(`${root}/rework/${id}/consumption`, payload),
  issueLines: (id: string) => apiClient.get<{ id: string; item_name: string; issue_number: string; available: string }[]>(`${root}/rework/${id}/issue-lines`).then(({ data }) => data),
};
