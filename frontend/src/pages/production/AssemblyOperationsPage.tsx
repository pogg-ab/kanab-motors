import React, { useEffect, useState } from 'react';
import {
  Activity,
  Layers,
  Monitor,
  Clock,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  X,
  Play,
  Pause,
  RotateCcw,
  Users,
  Eye,
  CarFront,
  Download,
  Paperclip,
  Edit3,
} from 'lucide-react';
import { api, ProductItem } from '../../api/client';
import { formatApiError } from '../../utils/error';
import { EntityAttachmentsModal } from '../../components/EntityAttachmentsModal';

type TabKey = 'supervisor' | 'vehicles' | 'stages' | 'workstations' | 'labour';

const errorBannerStyle: React.CSSProperties = {
  background: 'rgba(239, 68, 68, 0.12)',
  border: '1px solid rgba(239, 68, 68, 0.4)',
  color: '#f87171',
  padding: '0.7rem 1rem',
  borderRadius: '8px',
  fontSize: '0.84rem',
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  marginBottom: '1rem',
};

const successBannerStyle: React.CSSProperties = {
  background: 'rgba(16, 185, 129, 0.12)',
  border: '1px solid rgba(16, 185, 129, 0.4)',
  color: '#34d399',
  padding: '0.7rem 1rem',
  borderRadius: '8px',
  fontSize: '0.84rem',
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  marginBottom: '1rem',
};

export const AssemblyOperationsPage: React.FC<{ onOpenQuality?: () => void }> = ({ onOpenQuality }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('supervisor');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<any>(null);
  const [unitsProgress, setUnitsProgress] = useState<any[]>([]);
  const [stages, setStages] = useState<any[]>([]);
  const [workstations, setWorkstations] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [labourEntries, setLabourEntries] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [serials, setSerials] = useState<any[]>([]);

  const [jcFilters, setJcFilters] = useState({
    orderId: '',
    status: 'ALL',
    workstation: '',
    assignedUserId: '',
    assignedTeamId: '',
    vinNumber: '',
    itemId: '',
    stageId: '',
    plannedDate: '',
  });
  const [unitFilters, setUnitFilters] = useState({ orderId: '', stageName: '' });
  const [labourFilter, setLabourFilter] = useState('ALL');

  // Job Card Execution Modal
  const [selectedJc, setSelectedJc] = useState<any>(null);
  const [jcAssign, setJcAssign] = useState({ assignedUserId: '', assignedTeamId: '', workstationId: '', reason: '' });
  const [jcActionForm, setJcActionForm] = useState({
    reason: '',
    completionComments: '',
    issuesEncountered: '',
    actualDurationMinutes: '',
    installedSerialIds: [] as string[],
  });
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [labourForm, setLabourForm] = useState({
    userId: '',
    startTime: new Date(Date.now() - 3600000).toISOString().slice(0, 16),
    endTime: new Date().toISOString().slice(0, 16),
    breakMinutes: 0,
    activityType: 'ASSEMBLY',
    remarks: '',
  });
  const [correctingSession, setCorrectingSession] = useState<any>(null);
  const [sessionCorrectionForm, setSessionCorrectionForm] = useState({
    startedAt: '',
    endedAt: '',
    activeMinutes: 0,
    correctionReason: '',
  });
  const [jcAttachmentId, setJcAttachmentId] = useState<string | null>(null);

  // Create Modals
  const [showStageModal, setShowStageModal] = useState(false);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [stageForm, setStageForm] = useState({
    stageCode: '',
    stageName: '',
    sequenceNo: 10,
    itemId: '',
    responsibleDepartment: 'Assembly',
    description: '',
  });

  const [showWsModal, setShowWsModal] = useState(false);
  const [editingWsId, setEditingWsId] = useState<string | null>(null);
  const [wsWorkloadModal, setWsWorkloadModal] = useState<any>(null);
  const [wsForm, setWsForm] = useState({
    workstationCode: '',
    workstationName: '',
    productionLine: 'Line A',
    stageId: '',
    workstationType: 'ASSEMBLY_BAY',
    physicalLocation: '',
    warehouseId: '',
    supervisorUserId: '',
    capacity: 1,
    operationCodesText: '',
    applicableItemIds: [] as string[],
  });

  const [showTeamModal, setShowTeamModal] = useState(false);
  const [teamForm, setTeamForm] = useState({
    teamCode: '',
    teamName: '',
    productionLine: 'Line A',
    supervisorUserId: '',
  });

  const [addMemberTeamId, setAddMemberTeamId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState({ userId: '', roleInTeam: 'TECHNICIAN', hourlyRate: 0, skillsText: '' });
  const [vinHistoryModal, setVinHistoryModal] = useState<any>(null);
  const [sequenceModal, setSequenceModal] = useState<any>(null);

  const loadAll = async () => {
    setLoading(true);
    setErr(null);
    try {
      const [dash, uProg, stg, ws, tm, lab, usr, prods, ords, whs, sers] = await Promise.all([
        api.getAssemblySupervisorDashboard({
          orderId: jcFilters.orderId || undefined,
          status: jcFilters.status,
          workstation: jcFilters.workstation || undefined,
          assignedUserId: jcFilters.assignedUserId ? Number(jcFilters.assignedUserId) : undefined,
          assignedTeamId: jcFilters.assignedTeamId || undefined,
          vinNumber: jcFilters.vinNumber || undefined,
          itemId: jcFilters.itemId || undefined,
          stageId: jcFilters.stageId || undefined,
          plannedDate: jcFilters.plannedDate || undefined,
        }),
        api.getAllUnitsProgress({
          orderId: unitFilters.orderId || undefined,
          stageName: unitFilters.stageName || undefined,
        }).catch(() => []),
        api.getAssemblyStages(),
        api.getWorkstations(),
        api.getAssemblyTeams(),
        api.getLabourEntries({ approvalStatus: labourFilter }),
        api.getUsers().catch(() => []),
        api.getItems({ limit: 500 }).catch(() => ({ items: [] })),
        api.getProductionOrders().catch(() => []),
        api.getCkdSkdWarehouses().catch(() => []),
        api.getCkdSkdSerials().catch(() => []),
      ]);
      setDashboard(dash);
      setUnitsProgress(uProg || []);
      setStages(stg);
      setWorkstations(ws);
      setTeams(tm);
      setLabourEntries(lab);
      setUsers(Array.isArray(usr) ? usr : (usr as any)?.users || []);
      setProducts((prods as any)?.items || []);
      setOrders(ords || []);
      setWarehouses(whs || []);
      setSerials(sers || []);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [
    jcFilters.orderId,
    jcFilters.status,
    jcFilters.workstation,
    jcFilters.assignedUserId,
    jcFilters.assignedTeamId,
    jcFilters.vinNumber,
    jcFilters.itemId,
    jcFilters.stageId,
    jcFilters.plannedDate,
    unitFilters.orderId,
    unitFilters.stageName,
    labourFilter,
  ]);

  const vehicleProducts = products.filter((p: any) => (p.itemType || 'VEHICLE') === 'VEHICLE' && p.isActive);

  const openJobCardModal = async (jobCardId: string) => {
    setModalError(null);
    try {
      const detail = await api.getJobCardDetail(jobCardId);
      setSelectedJc(detail);
      setJcAssign({
        assignedUserId: detail.assignedUserId ? String(detail.assignedUserId) : '',
        assignedTeamId: detail.assignedTeamId ? String(detail.assignedTeamId) : '',
        workstationId: detail.workstationId ? String(detail.workstationId) : '',
        reason: '',
      });
      const initChecklist: Record<string, boolean> = {};
      for (const item of detail.template?.checklistItems || []) {
        const existing = (detail.checklistResponses || []).find((r: any) => r.code === item.code);
        initChecklist[item.code] = Boolean(existing?.checked);
      }
      setChecklistState(initChecklist);
      setJcActionForm({
        reason: '',
        completionComments: '',
        issuesEncountered: '',
        actualDurationMinutes: '',
        installedSerialIds: (detail.installedSerialIds || []).map(String),
      });
    } catch (e) {
      setErr(formatApiError(e));
    }
  };

  const runJcAction = async (fn: () => Promise<any>, successText: string) => {
    setModalError(null);
    try {
      await fn();
      setMsg(successText);
      if (selectedJc) {
        await openJobCardModal(selectedJc.jobCardId);
      }
      await loadAll();
    } catch (e) {
      setModalError(formatApiError(e));
    }
  };

  const exportDashboardCsv = () => {
    const rows = (dashboard?.jobCards || []).map((jc: any) => [
      jc.jobCardNumber,
      jc.order?.orderNumber || '',
      jc.productionUnit?.unitCode || '',
      jc.productionUnit?.vinNumber || '',
      jc.operationCode,
      jc.operationName,
      jc.workstation || '',
      jc.assignee?.fullName || jc.assignedTeam?.teamName || 'Unassigned',
      jc.status,
      jc.delayDays || 0,
    ]);
    const header = ['JobCard', 'Order', 'Unit', 'VIN', 'OpCode', 'Operation', 'Workstation', 'Assignee', 'Status', 'DelayDays'];
    const csv = [header, ...rows].map((r) => r.map((v: any) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assembly-job-cards-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ padding: '1.5rem 2rem', maxWidth: '1480px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Shop-Floor Execution &amp; Labour
          </div>
          <h1 style={{ margin: '0.2rem 0 0.25rem', fontSize: '1.55rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Assembly Operations, Job Cards &amp; Labour
          </h1>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Supervisor job card monitoring, VIN progress tracking, assembly stages, workstations, and labour hours.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
          {onOpenQuality && <button className="btn btn-secondary btn-sm" onClick={onOpenQuality}>Quality inspections</button>}
          <button className="btn btn-secondary btn-sm" onClick={loadAll} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {err && <div style={errorBannerStyle}><AlertTriangle size={16} /> <span>{err}</span></div>}
      {msg && <div style={successBannerStyle}><CheckCircle2 size={16} /> <span>{msg}</span></div>}

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {[
          { id: 'supervisor', label: 'Supervisor Dashboard', icon: Activity },
          { id: 'vehicles', label: `Vehicle / VIN Progress (${unitsProgress.length})`, icon: CarFront },
          { id: 'stages', label: `Assembly Stages (${stages.length})`, icon: Layers },
          { id: 'workstations', label: `Workstations & Teams (${workstations.length})`, icon: Monitor },
          { id: 'labour', label: `Labour & Timesheets (${labourEntries.length})`, icon: Clock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`btn btn-sm ${activeTab === t.id ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setActiveTab(t.id as TabKey)}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SUPERVISOR DASHBOARD */}
      {activeTab === 'supervisor' && dashboard && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.85rem' }}>
            {[
              { label: 'ACTIVE JOB CARDS', value: dashboard.summary.totalActive, color: 'var(--accent-cyan)' },
              { label: 'UNASSIGNED', value: dashboard.summary.unassigned, color: 'var(--accent-amber)' },
              { label: 'IN PROGRESS', value: dashboard.summary.inProgress, color: 'var(--accent-emerald)' },
              { label: 'ON HOLD', value: dashboard.summary.onHold, color: 'var(--accent-amber)' },
              { label: 'RETURNED', value: dashboard.summary.returnedForCorrection, color: 'var(--accent-rose)' },
              { label: 'DELAYED', value: dashboard.summary.delayed, color: 'var(--accent-rose)' },
              { label: 'BLOCKED BY PREREQ', value: dashboard.summary.waitingForPrereq || 0, color: 'var(--accent-amber)' },
              { label: 'COMPLETED', value: dashboard.summary.completed, color: 'var(--accent-emerald)' },
            ].map((kpi) => (
              <div key={kpi.label} className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>{kpi.label}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: kpi.color, marginTop: '0.25rem' }}>{kpi.value}</div>
              </div>
            ))}
          </div>

          {/* Bottleneck & Workload Summaries */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="card" style={{ padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.65rem 0', fontSize: '0.92rem' }}>Workstation Bottlenecks</h4>
              <table className="table">
                <thead><tr><th>Workstation</th><th>Active</th><th>Delayed</th><th>Completed</th></tr></thead>
                <tbody>
                  {(dashboard.workstationSummary || []).map((ws: any) => (
                    <tr key={ws.workstation}>
                      <td><strong>{ws.workstation}</strong></td>
                      <td>{ws.active}</td>
                      <td style={{ color: ws.delayed > 0 ? 'var(--accent-rose)' : 'inherit', fontWeight: 700 }}>{ws.delayed}</td>
                      <td>{ws.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card" style={{ padding: '1rem' }}>
              <h4 style={{ margin: '0 0 0.65rem 0', fontSize: '0.92rem' }}>Employee / Team Workload</h4>
              <table className="table">
                <thead><tr><th>Assignee / Team</th><th>Active</th><th>Completed</th></tr></thead>
                <tbody>
                  {(dashboard.employeeWorkload || []).map((ew: any) => (
                    <tr key={ew.employee}>
                      <td><strong>{ew.employee}</strong></td>
                      <td>{ew.active}</td>
                      <td>{ew.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Shop-Floor Job Card Queue</h3>
              <button className="btn btn-secondary btn-sm" onClick={exportDashboardCsv}>
                <Download size={14} /> Export CSV
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.5rem', marginBottom: '1rem' }}>
              <select className="input" value={jcFilters.orderId} onChange={(e) => setJcFilters({ ...jcFilters, orderId: e.target.value })}>
                <option value="">All Orders</option>
                {orders.map((o) => <option key={o.orderId} value={o.orderId}>{o.orderNumber}</option>)}
              </select>
              <input className="input" placeholder="Search VIN..." value={jcFilters.vinNumber} onChange={(e) => setJcFilters({ ...jcFilters, vinNumber: e.target.value })} />
              <select className="input" value={jcFilters.itemId} onChange={(e) => setJcFilters({ ...jcFilters, itemId: e.target.value })}>
                <option value="">All Models</option>
                {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode}</option>)}
              </select>
              <select className="input" value={jcFilters.stageId} onChange={(e) => setJcFilters({ ...jcFilters, stageId: e.target.value })}>
                <option value="">All Stages</option>
                {stages.map((s) => <option key={s.stageId} value={s.stageId}>{s.stageName}</option>)}
              </select>
              <input className="input" placeholder="Workstation..." value={jcFilters.workstation} onChange={(e) => setJcFilters({ ...jcFilters, workstation: e.target.value })} />
              <select className="input" value={jcFilters.assignedUserId} onChange={(e) => setJcFilters({ ...jcFilters, assignedUserId: e.target.value })}>
                <option value="">All Employees</option>
                {users.map((u: any) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
              </select>
              <select className="input" value={jcFilters.assignedTeamId} onChange={(e) => setJcFilters({ ...jcFilters, assignedTeamId: e.target.value })}>
                <option value="">All Teams</option>
                {teams.map((tm) => <option key={tm.teamId} value={tm.teamId}>{tm.teamName}</option>)}
              </select>
              <input type="date" className="input" value={jcFilters.plannedDate} onChange={(e) => setJcFilters({ ...jcFilters, plannedDate: e.target.value })} title="Planned Date" />
              <select className="input" value={jcFilters.status} onChange={(e) => setJcFilters({ ...jcFilters, status: e.target.value })}>
                <option value="ALL">All Statuses</option>
                {['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'RETURNED_FOR_CORRECTION', 'COMPLETED'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Job Card #</th>
                    <th>Order</th>
                    <th>Unit / VIN</th>
                    <th>Stage &amp; Operation</th>
                    <th>Workstation</th>
                    <th>Assignee / Team</th>
                    <th>Status / Alerts</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(dashboard.jobCards || []).map((jc: any) => (
                    <tr key={jc.jobCardId}>
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{jc.jobCardNumber}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{jc.order?.orderNumber}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {jc.productionUnit ? (
                          <div>
                            <div style={{ fontWeight: 600 }}>{jc.productionUnit.unitCode}</div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{jc.productionUnit.vinNumber || 'No VIN'}</div>
                          </div>
                        ) : 'Order-Level'}
                      </td>
                      <td>
                        <span className="badge badge-indigo" style={{ marginRight: '0.35rem' }}>#{jc.sequenceNo}</span>
                        {jc.operationCode} — {jc.operationName}
                        {jc.stage && <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Stage: {jc.stage.stageName}</div>}
                      </td>
                      <td>{jc.workstation || '—'}</td>
                      <td>{jc.assignee?.fullName || jc.assignedTeam?.teamName || <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={`badge ${jc.status === 'COMPLETED' ? 'badge-emerald' : jc.status === 'ON_HOLD' || jc.status === 'RETURNED_FOR_CORRECTION' ? 'badge-rose' : 'badge-cyan'}`}>
                          {jc.status}
                        </span>
                        {jc.delayDays > 0 && (
                          <span className="badge badge-rose" style={{ marginLeft: '0.3rem' }}>Overdue {jc.delayDays}d</span>
                        )}
                        {jc.waitingForPrereq && (
                          <span className="badge badge-amber" style={{ marginLeft: '0.3rem' }}>Waiting Prereq</span>
                        )}
                      </td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => openJobCardModal(jc.jobCardId)}>
                          <Eye size={13} /> Execute
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!dashboard.jobCards || dashboard.jobCards.length === 0) && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No job cards match the current filters</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VEHICLE / VIN PROGRESS */}
      {activeTab === 'vehicles' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Vehicle / VIN Assembly Progress</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select className="input" style={{ width: '185px' }} value={unitFilters.orderId} onChange={(e) => setUnitFilters({ ...unitFilters, orderId: e.target.value })}>
                <option value="">All Orders</option>
                {orders.map((o) => <option key={o.orderId} value={o.orderId}>{o.orderNumber}</option>)}
              </select>
              <input
                className="input"
                placeholder="Filter by stage..."
                style={{ width: '185px' }}
                value={unitFilters.stageName}
                onChange={(e) => setUnitFilters({ ...unitFilters, stageName: e.target.value })}
              />
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Unit / VIN</th>
                  <th>Order</th>
                  <th>Model</th>
                  <th>Current Stage</th>
                  <th>Current Operation</th>
                  <th>Workstation</th>
                  <th>Progress</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {unitsProgress.map((up: any) => (
                  <tr key={up.productionUnitId}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700 }}>{up.unitCode}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{up.vinNumber || 'No VIN'}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{up.orderNumber}</td>
                    <td>{up.itemCode} — {up.itemName}</td>
                    <td><span className="badge badge-indigo">{up.currentStage}</span></td>
                    <td>{up.currentOperation || '—'}</td>
                    <td>{up.currentWorkstation || '—'}</td>
                    <td style={{ minWidth: '150px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ flex: 1, height: '8px', borderRadius: '999px', background: 'rgba(148,163,184,0.2)', overflow: 'hidden' }}>
                          <div style={{ width: `${up.progressPercent}%`, height: '100%', background: up.progressPercent === 100 ? 'var(--accent-emerald)' : 'var(--accent-cyan)' }} />
                        </div>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>{up.progressPercent}%</span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {up.completedOperations} / {up.totalOperations} ops
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={async () => {
                          try {
                            setVinHistoryModal(await api.getUnitAssemblyHistory(up.productionUnitId));
                          } catch (ex) {
                            setErr(formatApiError(ex));
                          }
                        }}
                      >
                        Assembly History
                      </button>
                    </td>
                  </tr>
                ))}
                {unitsProgress.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No production units found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: STAGES */}
      {activeTab === 'stages' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Assembly Stages</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  try {
                    setSequenceModal(await api.getAssemblySequence());
                  } catch (ex) {
                    setErr(formatApiError(ex));
                  }
                }}
              >
                <Layers size={14} /> Operation Sequence
              </button>
              <button
                className="btn btn-cyan btn-sm"
                onClick={() => {
                  setModalError(null);
                  setEditingStageId(null);
                  setStageForm({ stageCode: '', stageName: '', sequenceNo: (stages.length + 1) * 10, itemId: '', responsibleDepartment: 'Assembly', description: '' });
                  setShowStageModal(true);
                }}
              >
                <Plus size={14} /> Add Assembly Stage
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Seq</th>
                  <th>Stage Code</th>
                  <th>Stage Name</th>
                  <th>Vehicle Model</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stages.map((s: any) => (
                  <tr key={s.stageId}>
                    <td>{s.sequenceNo}</td>
                    <td><strong>{s.stageCode}</strong></td>
                    <td>{s.stageName}</td>
                    <td>{s.item ? `${s.item.itemCode} — ${s.item.itemName}` : 'All Models'}</td>
                    <td>{s.responsibleDepartment || '—'}</td>
                    <td><span className={`badge ${s.isActive ? 'badge-emerald' : 'badge-rose'}`}>{s.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setModalError(null);
                            setEditingStageId(s.stageId);
                            setStageForm({
                              stageCode: s.stageCode || '',
                              stageName: s.stageName || '',
                              sequenceNo: Number(s.sequenceNo || 1),
                              itemId: s.itemId || '',
                              responsibleDepartment: s.responsibleDepartment || '',
                              description: s.description || '',
                            });
                            setShowStageModal(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className={`btn btn-sm ${s.isActive ? 'btn-secondary' : 'btn-cyan'}`}
                          onClick={async () => {
                            try {
                              await api.updateAssemblyStage(s.stageId, { isActive: !s.isActive });
                              setMsg(`Assembly stage ${s.stageCode} ${s.isActive ? 'deactivated' : 'activated'}.`);
                              await loadAll();
                            } catch (ex) {
                              setErr(formatApiError(ex));
                            }
                          }}
                        >
                          {s.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {stages.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No assembly stages defined yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: WORKSTATIONS & TEAMS */}
      {activeTab === 'workstations' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Assembly Workstations</h3>
              <button
                className="btn btn-cyan btn-sm"
                onClick={() => {
                  setModalError(null);
                  setEditingWsId(null);
                  setWsForm({
                    workstationCode: '',
                    workstationName: '',
                    productionLine: 'Line A',
                    stageId: '',
                    workstationType: 'ASSEMBLY_BAY',
                    physicalLocation: '',
                    warehouseId: '',
                    supervisorUserId: '',
                    capacity: 1,
                    operationCodesText: '',
                    applicableItemIds: [],
                  });
                  setShowWsModal(true);
                }}
              >
                <Plus size={14} /> Add Workstation
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Workstation Name</th>
                    <th>Type / Line</th>
                    <th>Stage / Store</th>
                    <th>Capacity</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workstations.map((w: any) => (
                    <tr key={w.workstationId}>
                      <td><strong>{w.workstationCode}</strong></td>
                      <td>{w.workstationName}</td>
                      <td>{w.workstationType || '—'} · {w.productionLine || '—'}</td>
                      <td>{w.stage?.stageName || '—'} {w.warehouse ? `· ${w.warehouse.warehouseName}` : ''}</td>
                      <td>{w.capacity}</td>
                      <td><span className={`badge ${w.status === 'AVAILABLE' ? 'badge-emerald' : w.status === 'INACTIVE' || w.status === 'MAINTENANCE' ? 'badge-rose' : 'badge-amber'}`}>{w.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              try {
                                setWsWorkloadModal(await api.getWorkstationWorkload(w.workstationId));
                              } catch (ex) { setErr(formatApiError(ex)); }
                            }}
                          >
                            <Eye size={13} /> Workload
                          </button>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setModalError(null);
                              setEditingWsId(w.workstationId);
                              setWsForm({
                                workstationCode: w.workstationCode || '',
                                workstationName: w.workstationName || '',
                                productionLine: w.productionLine || '',
                                stageId: w.stageId ? String(w.stageId) : '',
                                workstationType: w.workstationType || 'ASSEMBLY_BAY',
                                physicalLocation: w.physicalLocation || '',
                                warehouseId: w.warehouseId ? String(w.warehouseId) : '',
                                supervisorUserId: w.supervisorUserId ? String(w.supervisorUserId) : '',
                                capacity: w.capacity || 1,
                                operationCodesText: (w.operationCodes || []).join(', '),
                                applicableItemIds: (w.applicableItemIds || []).map(String),
                              });
                              setShowWsModal(true);
                            }}
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          <select
                            className="input"
                            style={{ width: '135px' }}
                            value={w.status}
                            onChange={async (e) => {
                              try {
                                await api.updateWorkstation(w.workstationId, { status: e.target.value });
                                setMsg(`Workstation ${w.workstationCode} updated to ${e.target.value}.`);
                                await loadAll();
                              } catch (ex) { setErr(formatApiError(ex)); }
                            }}
                          >
                            <option value="AVAILABLE">AVAILABLE</option>
                            <option value="OCCUPIED">OCCUPIED</option>
                            <option value="MAINTENANCE">MAINTENANCE</option>
                            <option value="INACTIVE">INACTIVE</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {workstations.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No workstations configured yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Users size={17} /> Assembly Teams
              </h3>
              <button className="btn btn-cyan btn-sm" onClick={() => { setModalError(null); setShowTeamModal(true); }}>
                <Plus size={14} /> Add Team
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr><th>Team Code</th><th>Team Name</th><th>Line</th><th>Members</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {teams.map((tm: any) => (
                    <tr key={tm.teamId}>
                      <td><strong>{tm.teamCode}</strong></td>
                      <td>{tm.teamName}</td>
                      <td>{tm.productionLine || '—'}</td>
                      <td>
                        {(tm.members || []).map((m: any) => (
                          <span key={m.memberId} className="badge badge-indigo" style={{ marginRight: '0.35rem' }}>
                            {m.user?.fullName || m.userId} ({m.roleInTeam})
                          </span>
                        ))}
                        {(!tm.members || tm.members.length === 0) && <span style={{ color: 'var(--text-muted)' }}>No members</span>}
                      </td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => { setModalError(null); setAddMemberTeamId(tm.teamId); }}>
                          <Plus size={13} /> Add Member
                        </button>
                      </td>
                    </tr>
                  ))}
                  {teams.length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No assembly teams created yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LABOUR & TIMESHEETS */}
      {activeTab === 'labour' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Job Card Labour Entries</h3>
            <select className="input" style={{ width: '185px' }} value={labourFilter} onChange={(e) => setLabourFilter(e.target.value)}>
              <option value="ALL">All Approvals</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr><th>Employee</th><th>Job Card</th><th>Order / Unit</th><th>Activity</th><th>Active Hours</th><th>Cost</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {labourEntries.map((le: any) => (
                  <tr key={le.labourEntryId}>
                    <td><strong>{le.user?.fullName || le.userId}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{le.jobCard?.jobCardNumber}</td>
                    <td>{le.order?.orderNumber} {le.productionUnit ? `/ ${le.productionUnit.unitCode}` : ''}</td>
                    <td>{le.activityType}</td>
                    <td><strong>{le.activeHours} hrs</strong></td>
                    <td>{le.labourCost}</td>
                    <td><span className={`badge ${le.approvalStatus === 'APPROVED' ? 'badge-emerald' : le.approvalStatus === 'REJECTED' ? 'badge-rose' : 'badge-amber'}`}>{le.approvalStatus}</span></td>
                    <td>
                      {le.approvalStatus === 'PENDING' && (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button className="btn btn-emerald btn-sm" onClick={async () => { try { await api.approveLabourEntry(le.labourEntryId, { approvalStatus: 'APPROVED' }); setMsg('Labour entry approved.'); await loadAll(); } catch (ex) { setErr(formatApiError(ex)); } }}>Approve</button>
                          <button className="btn btn-rose btn-sm" onClick={async () => { try { await api.approveLabourEntry(le.labourEntryId, { approvalStatus: 'REJECTED' }); setMsg('Labour entry rejected.'); await loadAll(); } catch (ex) { setErr(formatApiError(ex)); } }}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {labourEntries.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No labour entries recorded yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: JOB CARD EXECUTION, SESSIONS, LABOUR, SERIALS & HISTORY */}
      {selectedJc && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '1080px', width: '95vw', maxHeight: '92vh' }}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <h3 style={{ margin: 0 }}>{selectedJc.jobCardNumber}</h3>
                  <span className="badge badge-cyan">{selectedJc.status}</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {selectedJc.operationCode} — {selectedJc.operationName} · Order: {selectedJc.order?.orderNumber}
                  {selectedJc.productionUnit && ` · Unit: ${selectedJc.productionUnit.unitCode} (${selectedJc.productionUnit.vinNumber || 'No VIN'})`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setJcAttachmentId(selectedJc.jobCardId)}>
                  <Paperclip size={14} /> Attachments
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setSelectedJc(null)}><X size={15} /></button>
              </div>
            </div>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}

              {/* Assignment */}
              <div className="card" style={{ padding: '1rem' }}>
                <h4 style={{ margin: '0 0 0.65rem 0', fontSize: '0.92rem' }}>Assignment (Employee, Team &amp; Workstation)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: '0.5rem', alignItems: 'end' }}>
                  <div>
                    <label className="form-label">Employee</label>
                    <select className="input" value={jcAssign.assignedUserId} onChange={(e) => setJcAssign({ ...jcAssign, assignedUserId: e.target.value })}>
                      <option value="">-- Select --</option>
                      {users.map((u: any) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Team</label>
                    <select className="input" value={jcAssign.assignedTeamId} onChange={(e) => setJcAssign({ ...jcAssign, assignedTeamId: e.target.value })}>
                      <option value="">-- Select --</option>
                      {teams.map((tm: any) => <option key={tm.teamId} value={tm.teamId}>{tm.teamName}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Workstation</label>
                    <select className="input" value={jcAssign.workstationId} onChange={(e) => setJcAssign({ ...jcAssign, workstationId: e.target.value })}>
                      <option value="">-- Select --</option>
                      {workstations.map((w: any) => <option key={w.workstationId} value={w.workstationId}>{w.workstationCode} ({w.status})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Reason</label>
                    <input className="input" placeholder="Optional" value={jcAssign.reason} onChange={(e) => setJcAssign({ ...jcAssign, reason: e.target.value })} />
                  </div>
                  <button
                    className="btn btn-cyan btn-sm"
                    onClick={() =>
                      runJcAction(
                        () => api.assignJobCardDetailed(selectedJc.jobCardId, {
                          assignedUserId: jcAssign.assignedUserId ? Number(jcAssign.assignedUserId) : undefined,
                          assignedTeamId: jcAssign.assignedTeamId || undefined,
                          workstationId: jcAssign.workstationId || undefined,
                          reason: jcAssign.reason || undefined,
                        }),
                        'Job card assignment updated.',
                      )
                    }
                  >
                    Save Assign
                  </button>
                </div>
              </div>

              {/* Execution & Checklist & Installed Serials */}
              <div className="card" style={{ padding: '1rem', display: 'grid', gap: '0.75rem' }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem' }}>Operation Execution, Checklist &amp; Installed Serials</h4>
                {(selectedJc.template?.checklistItems || []).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                    {(selectedJc.template.checklistItems || []).map((ci: any) => (
                      <label key={ci.code} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(checklistState[ci.code])}
                          onChange={(e) => setChecklistState({ ...checklistState, [ci.code]: e.target.checked })}
                        />
                        {ci.label} {ci.required !== false && '*'}
                      </label>
                    ))}
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px', gap: '0.5rem' }}>
                  <input className="input" placeholder="Completion comments / Hold, Cancel or Correction reason..." value={jcActionForm.completionComments || jcActionForm.reason} onChange={(e) => setJcActionForm({ ...jcActionForm, completionComments: e.target.value, reason: e.target.value })} />
                  <input className="input" placeholder="Issues encountered (optional)" value={jcActionForm.issuesEncountered} onChange={(e) => setJcActionForm({ ...jcActionForm, issuesEncountered: e.target.value })} />
                  <input type="number" min={1} className="input" placeholder="Min" value={jcActionForm.actualDurationMinutes} onChange={(e) => setJcActionForm({ ...jcActionForm, actualDurationMinutes: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Installed Component Serials (Ctrl/Cmd+Click)</label>
                  <select
                    multiple
                    className="input"
                    style={{ height: '68px' }}
                    value={jcActionForm.installedSerialIds}
                    onChange={(e) =>
                      setJcActionForm({
                        ...jcActionForm,
                        installedSerialIds: Array.from(e.target.selectedOptions).map((o) => o.value),
                      })
                    }
                  >
                    {serials
                      .filter((s: any) => ['AVAILABLE', 'RESERVED', 'INSTALLED'].includes(s.serialStatus))
                      .map((s: any) => (
                        <option key={s.serialId} value={s.serialId}>
                          {s.serialType}: {s.serialNumber} ({s.serialStatus})
                        </option>
                      ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {['PENDING', 'ASSIGNED', 'ON_HOLD', 'RETURNED_FOR_CORRECTION'].includes(selectedJc.status) && (
                    <button className="btn btn-cyan btn-sm" onClick={() => runJcAction(() => api.transitionJobCard(selectedJc.jobCardId, { status: 'IN_PROGRESS' }), 'Job card started / resumed.')}>
                      <Play size={13} /> {selectedJc.status === 'ON_HOLD' ? 'Resume' : 'Start'}
                    </button>
                  )}
                  {selectedJc.status === 'IN_PROGRESS' && (
                    <>
                      <button className="btn btn-amber btn-sm" onClick={() => runJcAction(() => api.transitionJobCard(selectedJc.jobCardId, { status: 'ON_HOLD', reason: jcActionForm.reason }), 'Job card placed on hold.')}>
                        <Pause size={13} /> Hold
                      </button>
                      <button
                        className="btn btn-emerald btn-sm"
                        onClick={() =>
                          runJcAction(
                            () =>
                              api.transitionJobCard(selectedJc.jobCardId, {
                                status: 'COMPLETED',
                                completionComments: jcActionForm.completionComments || 'Completed',
                                issuesEncountered: jcActionForm.issuesEncountered || undefined,
                                actualDurationMinutes: jcActionForm.actualDurationMinutes ? Number(jcActionForm.actualDurationMinutes) : undefined,
                                installedSerialIds: jcActionForm.installedSerialIds,
                                checklistResponses: (selectedJc.template?.checklistItems || []).map((ci: any) => ({
                                  code: ci.code,
                                  label: ci.label,
                                  checked: Boolean(checklistState[ci.code]),
                                })),
                              }),
                            'Job card completed.',
                          )
                        }
                      >
                        <CheckCircle2 size={13} /> Complete
                      </button>
                    </>
                  )}
                  {selectedJc.status === 'COMPLETED' && (
                    <button className="btn btn-rose btn-sm" onClick={() => runJcAction(() => api.transitionJobCard(selectedJc.jobCardId, { status: 'RETURNED_FOR_CORRECTION', reason: jcActionForm.reason }), 'Returned for correction.')}>
                      <RotateCcw size={13} /> Return for Correction
                    </button>
                  )}
                  {['PENDING', 'ASSIGNED', 'ON_HOLD'].includes(selectedJc.status) && (
                    <button
                      className="btn btn-rose btn-sm"
                      onClick={() => runJcAction(() => api.transitionJobCard(selectedJc.jobCardId, { status: 'CANCELLED', reason: jcActionForm.reason || 'Cancelled by supervisor' }), 'Job card cancelled.')}
                    >
                      Cancel Job Card
                    </button>
                  )}
                </div>
              </div>

              {/* Work Sessions & Time Correction */}
              <div className="card" style={{ padding: '1rem', display: 'grid', gap: '0.65rem' }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem' }}>Work Sessions &amp; Time Correction</h4>
                {(selectedJc.workSessions || []).length > 0 ? (
                  <table className="table">
                    <thead><tr><th>Employee</th><th>Started</th><th>Ended</th><th>Active (m)</th><th>Hold (m)</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {selectedJc.workSessions.map((ws: any) => (
                        <tr key={ws.sessionId}>
                          <td>{ws.user?.fullName || ws.userId}</td>
                          <td>{new Date(ws.startedAt).toLocaleString()}</td>
                          <td>{ws.endedAt ? new Date(ws.endedAt).toLocaleString() : '—'}</td>
                          <td>{ws.activeMinutes}{ws.isManualCorrection && ' (Corrected)'}</td>
                          <td>{ws.holdMinutes}</td>
                          <td><span className="badge badge-indigo">{ws.status}</span></td>
                          <td>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setCorrectingSession(ws);
                                setSessionCorrectionForm({
                                  startedAt: new Date(ws.startedAt).toISOString().slice(0, 16),
                                  endedAt: ws.endedAt ? new Date(ws.endedAt).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
                                  activeMinutes: ws.activeMinutes || 0,
                                  correctionReason: ws.correctionReason || '',
                                });
                              }}
                            >
                              <Edit3 size={12} /> Correct Time
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No work sessions recorded yet.</div>
                )}

                {correctingSession && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px 1.2fr auto', gap: '0.4rem', alignItems: 'end', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                    <div><label className="form-label">Start</label><input type="datetime-local" className="input" value={sessionCorrectionForm.startedAt} onChange={(e) => setSessionCorrectionForm({ ...sessionCorrectionForm, startedAt: e.target.value })} /></div>
                    <div><label className="form-label">End</label><input type="datetime-local" className="input" value={sessionCorrectionForm.endedAt} onChange={(e) => setSessionCorrectionForm({ ...sessionCorrectionForm, endedAt: e.target.value })} /></div>
                    <div><label className="form-label">Active (m)</label><input type="number" min={0} className="input" value={sessionCorrectionForm.activeMinutes} onChange={(e) => setSessionCorrectionForm({ ...sessionCorrectionForm, activeMinutes: Number(e.target.value) })} /></div>
                    <div><label className="form-label">Reason *</label><input className="input" value={sessionCorrectionForm.correctionReason} onChange={(e) => setSessionCorrectionForm({ ...sessionCorrectionForm, correctionReason: e.target.value })} /></div>
                    <button
                      className="btn btn-cyan btn-sm"
                      onClick={() =>
                        runJcAction(async () => {
                          await api.correctWorkSession(correctingSession.sessionId, sessionCorrectionForm);
                          setCorrectingSession(null);
                        }, 'Work session time corrected.')
                      }
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>

              {/* Log Labour Entry */}
              <div className="card" style={{ padding: '1rem', display: 'grid', gap: '0.65rem' }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem' }}>Log Employee Labour Time</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 80px 1fr auto', gap: '0.45rem', alignItems: 'end' }}>
                  <div>
                    <label className="form-label">Employee</label>
                    <select className="input" value={labourForm.userId} onChange={(e) => setLabourForm({ ...labourForm, userId: e.target.value })}>
                      <option value="">-- Select --</option>
                      {users.map((u: any) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
                    </select>
                  </div>
                  <div><label className="form-label">Start Time</label><input type="datetime-local" className="input" value={labourForm.startTime} onChange={(e) => setLabourForm({ ...labourForm, startTime: e.target.value })} /></div>
                  <div><label className="form-label">End Time</label><input type="datetime-local" className="input" value={labourForm.endTime} onChange={(e) => setLabourForm({ ...labourForm, endTime: e.target.value })} /></div>
                  <div><label className="form-label">Break (m)</label><input type="number" min={0} className="input" value={labourForm.breakMinutes} onChange={(e) => setLabourForm({ ...labourForm, breakMinutes: Number(e.target.value) })} /></div>
                  <div><label className="form-label">Activity</label><input className="input" value={labourForm.activityType} onChange={(e) => setLabourForm({ ...labourForm, activityType: e.target.value })} /></div>
                  <button
                    className="btn btn-cyan btn-sm"
                    disabled={!labourForm.userId}
                    onClick={() =>
                      runJcAction(
                        () => api.recordJobCardLabour(selectedJc.jobCardId, { ...labourForm, userId: Number(labourForm.userId) }),
                        'Labour entry logged.',
                      )
                    }
                  >
                    Log Labour
                  </button>
                </div>
                {(selectedJc.labourEntries || []).length > 0 && (
                  <table className="table">
                    <thead><tr><th>Employee</th><th>Activity</th><th>Hours</th><th>Status</th></tr></thead>
                    <tbody>
                      {selectedJc.labourEntries.map((le: any) => (
                        <tr key={le.labourEntryId}>
                          <td>{le.user?.fullName || le.userId}</td>
                          <td>{le.activityType}</td>
                          <td>{le.activeHours} hrs</td>
                          <td><span className="badge badge-cyan">{le.approvalStatus}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Linked Material Consumptions & Audit Histories */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="card" style={{ padding: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>Status History</h4>
                  <table className="table">
                    <thead><tr><th>From → To</th><th>By</th><th>Reason</th></tr></thead>
                    <tbody>
                      {(selectedJc.statusHistory || []).map((h: any) => (
                        <tr key={h.historyId}>
                          <td>{h.fromStatus || '—'} → <strong>{h.toStatus}</strong></td>
                          <td>{h.changer?.fullName || h.changedBy}</td>
                          <td>{h.reason || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="card" style={{ padding: '1rem' }}>
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>Assignment &amp; Material Consumptions</h4>
                  <table className="table">
                    <thead><tr><th>Type / Ref</th><th>Detail</th><th>When</th></tr></thead>
                    <tbody>
                      {(selectedJc.assignmentHistory || []).map((ah: any) => (
                        <tr key={`a-${ah.assignmentId}`}>
                          <td><span className="badge badge-indigo">ASSIGN</span></td>
                          <td>{ah.assignedUser?.fullName || ah.assignedTeam?.teamName || '—'} @ {ah.workstationName || '—'}</td>
                          <td>{new Date(ah.assignedAt).toLocaleString()}</td>
                        </tr>
                      ))}
                      {(selectedJc.materialConsumptions || []).map((mc: any) => (
                        <tr key={`m-${mc.consumptionId}`}>
                          <td><span className="badge badge-emerald">MAT</span></td>
                          <td>{mc.consumptionNumber} · Qty {mc.consumedQuantity}</td>
                          <td>{new Date(mc.consumedAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setSelectedJc(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {jcAttachmentId && (
        <EntityAttachmentsModal
          isOpen={true}
          entityType="job_card"
          entityId={jcAttachmentId}
          title={`Job Card Attachments — #${jcAttachmentId}`}
          onClose={() => setJcAttachmentId(null)}
        />
      )}

      {/* MODAL: WORKSTATION WORKLOAD */}
      {wsWorkloadModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '780px', width: '95vw' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Workstation Workload — {wsWorkloadModal.workstation?.workstationCode}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setWsWorkloadModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <table className="table">
                <thead><tr><th>Job Card</th><th>Order</th><th>Unit</th><th>Operation</th><th>Assignee</th><th>Status</th></tr></thead>
                <tbody>
                  {(wsWorkloadModal.jobCards || []).map((jc: any) => (
                    <tr key={jc.jobCardId}>
                      <td><strong>{jc.jobCardNumber}</strong></td>
                      <td>{jc.order?.orderNumber}</td>
                      <td>{jc.productionUnit?.unitCode || '—'}</td>
                      <td>{jc.operationCode} — {jc.operationName}</td>
                      <td>{jc.assignee?.fullName || jc.assignedTeam?.teamName || '—'}</td>
                      <td><span className="badge badge-cyan">{jc.status}</span></td>
                    </tr>
                  ))}
                  {(!wsWorkloadModal.jobCards || wsWorkloadModal.jobCards.length === 0) && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No job cards assigned to this workstation</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setWsWorkloadModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE STAGE */}
      {showStageModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '580px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{editingStageId ? 'Edit Assembly Stage' : 'Create Assembly Stage'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowStageModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                const payload = {
                  ...stageForm,
                  itemId: stageForm.itemId || undefined,
                  sequenceNo: Number(stageForm.sequenceNo),
                };
                if (editingStageId) {
                  await api.updateAssemblyStage(editingStageId, payload);
                  setMsg('Assembly stage updated.');
                } else {
                  await api.createAssemblyStage(payload);
                  setMsg('Assembly stage created.');
                }
                setShowStageModal(false);
                await loadAll();
              } catch (ex) { setModalError(formatApiError(ex)); }
            }}>
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div><label className="form-label">Stage Code *</label><input className="input" required disabled={!!editingStageId} value={stageForm.stageCode} onChange={(e) => setStageForm({ ...stageForm, stageCode: e.target.value })} placeholder="STG-01" /></div>
                  <div><label className="form-label">Stage Name *</label><input className="input" required value={stageForm.stageName} onChange={(e) => setStageForm({ ...stageForm, stageName: e.target.value })} placeholder="Chassis & Frame Prep" /></div>
                  <div><label className="form-label">Sequence # *</label><input type="number" min={1} className="input" required value={stageForm.sequenceNo} onChange={(e) => setStageForm({ ...stageForm, sequenceNo: Number(e.target.value) })} /></div>
                  <div><label className="form-label">Department</label><input className="input" value={stageForm.responsibleDepartment} onChange={(e) => setStageForm({ ...stageForm, responsibleDepartment: e.target.value })} /></div>
                </div>
                <div>
                  <label className="form-label">Vehicle Model (Optional)</label>
                  <select className="input" value={stageForm.itemId} onChange={(e) => setStageForm({ ...stageForm, itemId: e.target.value })}>
                    <option value="">All Models</option>
                    {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Description</label>
                  <input className="input" value={stageForm.description} onChange={(e) => setStageForm({ ...stageForm, description: e.target.value })} placeholder="Optional stage notes" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowStageModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingStageId ? 'Update Stage' : 'Save Stage'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT WORKSTATION */}
      {showWsModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '680px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{editingWsId ? 'Edit Workstation' : 'Create Workstation'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowWsModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                workstationCode: wsForm.workstationCode,
                workstationName: wsForm.workstationName,
                productionLine: wsForm.productionLine || undefined,
                stageId: wsForm.stageId || undefined,
                workstationType: wsForm.workstationType || undefined,
                physicalLocation: wsForm.physicalLocation || undefined,
                warehouseId: wsForm.warehouseId ? Number(wsForm.warehouseId) : undefined,
                supervisorUserId: wsForm.supervisorUserId ? Number(wsForm.supervisorUserId) : undefined,
                capacity: Number(wsForm.capacity),
                operationCodes: wsForm.operationCodesText.split(',').map((s) => s.trim()).filter(Boolean),
                applicableItemIds: wsForm.applicableItemIds,
              };
              try {
                if (editingWsId) {
                  await api.updateWorkstation(editingWsId, payload);
                  setMsg('Workstation updated.');
                } else {
                  await api.createWorkstation(payload);
                  setMsg('Workstation created.');
                }
                setShowWsModal(false);
                await loadAll();
              } catch (ex) { setModalError(formatApiError(ex)); }
            }}>
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div><label className="form-label">Workstation Code *</label><input className="input" required value={wsForm.workstationCode} onChange={(e) => setWsForm({ ...wsForm, workstationCode: e.target.value })} placeholder="WS-01" /></div>
                  <div><label className="form-label">Workstation Name *</label><input className="input" required value={wsForm.workstationName} onChange={(e) => setWsForm({ ...wsForm, workstationName: e.target.value })} placeholder="Motor & Drive Bay 1" /></div>
                  <div><label className="form-label">Workstation Type</label><input className="input" value={wsForm.workstationType} onChange={(e) => setWsForm({ ...wsForm, workstationType: e.target.value })} placeholder="ASSEMBLY_BAY / QC_STATION" /></div>
                  <div><label className="form-label">Production Line</label><input className="input" value={wsForm.productionLine} onChange={(e) => setWsForm({ ...wsForm, productionLine: e.target.value })} /></div>
                  <div>
                    <label className="form-label">Assembly Stage</label>
                    <select className="input" value={wsForm.stageId} onChange={(e) => setWsForm({ ...wsForm, stageId: e.target.value })}>
                      <option value="">-- Optional --</option>
                      {stages.map((s) => <option key={s.stageId} value={s.stageId}>{s.stageName}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Linked Store / Warehouse</label>
                    <select className="input" value={wsForm.warehouseId} onChange={(e) => setWsForm({ ...wsForm, warehouseId: e.target.value })}>
                      <option value="">-- Optional --</option>
                      {warehouses.map((wh: any) => <option key={wh.warehouseId} value={wh.warehouseId}>{wh.warehouseName} ({wh.warehouseClassification})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Supervisor</label>
                    <select className="input" value={wsForm.supervisorUserId} onChange={(e) => setWsForm({ ...wsForm, supervisorUserId: e.target.value })}>
                      <option value="">-- Optional --</option>
                      {users.map((u: any) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
                    </select>
                  </div>
                  <div><label className="form-label">Capacity</label><input type="number" min={1} className="input" value={wsForm.capacity} onChange={(e) => setWsForm({ ...wsForm, capacity: Number(e.target.value) })} /></div>
                </div>
                <div><label className="form-label">Associated Operation Codes (comma-separated)</label><input className="input" placeholder="OP-10, OP-20" value={wsForm.operationCodesText} onChange={(e) => setWsForm({ ...wsForm, operationCodesText: e.target.value })} /></div>
                <div>
                  <label className="form-label">Applicable Vehicle Models (Ctrl/Cmd+Click)</label>
                  <select multiple className="input" style={{ height: '68px' }} value={wsForm.applicableItemIds} onChange={(e) => setWsForm({ ...wsForm, applicableItemIds: Array.from(e.target.selectedOptions).map((o) => o.value) })}>
                    {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowWsModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingWsId ? 'Update Workstation' : 'Save Workstation'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE TEAM */}
      {showTeamModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '560px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Create Assembly Team</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowTeamModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.createAssemblyTeam({ ...teamForm, supervisorUserId: teamForm.supervisorUserId ? Number(teamForm.supervisorUserId) : undefined });
                setShowTeamModal(false);
                setMsg('Assembly team created.');
                await loadAll();
              } catch (ex) { setModalError(formatApiError(ex)); }
            }}>
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div><label className="form-label">Team Code *</label><input className="input" required value={teamForm.teamCode} onChange={(e) => setTeamForm({ ...teamForm, teamCode: e.target.value })} placeholder="TEAM-A" /></div>
                  <div><label className="form-label">Team Name *</label><input className="input" required value={teamForm.teamName} onChange={(e) => setTeamForm({ ...teamForm, teamName: e.target.value })} placeholder="Electrical & Battery Team" /></div>
                  <div><label className="form-label">Production Line</label><input className="input" value={teamForm.productionLine} onChange={(e) => setTeamForm({ ...teamForm, productionLine: e.target.value })} /></div>
                  <div>
                    <label className="form-label">Supervisor</label>
                    <select className="input" value={teamForm.supervisorUserId} onChange={(e) => setTeamForm({ ...teamForm, supervisorUserId: e.target.value })}>
                      <option value="">-- Optional --</option>
                      {users.map((u: any) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTeamModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Save Team</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD TEAM MEMBER */}
      {addMemberTeamId && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '500px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Add Team Member</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setAddMemberTeamId(null)}><X size={15} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.addAssemblyTeamMember(addMemberTeamId, {
                  userId: Number(memberForm.userId),
                  roleInTeam: memberForm.roleInTeam,
                  hourlyRate: Number(memberForm.hourlyRate),
                  skills: memberForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
                });
                setAddMemberTeamId(null);
                setMsg('Member added to assembly team.');
                await loadAll();
              } catch (ex) { setModalError(formatApiError(ex)); }
            }}>
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div>
                  <label className="form-label">Employee *</label>
                  <select className="input" required value={memberForm.userId} onChange={(e) => setMemberForm({ ...memberForm, userId: e.target.value })}>
                    <option value="">-- Select Employee --</option>
                    {users.map((u: any) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div><label className="form-label">Role</label><input className="input" value={memberForm.roleInTeam} onChange={(e) => setMemberForm({ ...memberForm, roleInTeam: e.target.value })} /></div>
                  <div><label className="form-label">Hourly Rate</label><input type="number" min={0} step="0.01" className="input" value={memberForm.hourlyRate} onChange={(e) => setMemberForm({ ...memberForm, hourlyRate: Number(e.target.value) })} /></div>
                </div>
                <div><label className="form-label">Skills / Qualifications (comma-separated)</label><input className="input" placeholder="HIGH_VOLTAGE, TORQUE_CERTIFIED" value={memberForm.skillsText} onChange={(e) => setMemberForm({ ...memberForm, skillsText: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setAddMemberTeamId(null)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Add Member</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIN ASSEMBLY HISTORY */}
      {vinHistoryModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '880px', width: '96%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>
                VIN Assembly History — {vinHistoryModal.unit?.vinNumber || vinHistoryModal.unit?.unitCode}
              </h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setVinHistoryModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Model / Order</div>
                  <div style={{ fontWeight: 700 }}>{vinHistoryModal.unit?.item?.itemCode || '—'}</div>
                  <div style={{ fontSize: '0.75rem' }}>{vinHistoryModal.unit?.order?.orderNumber || '—'}</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>CKD/SKD Batch</div>
                  <div style={{ fontWeight: 700 }}>{vinHistoryModal.unit?.batch?.batchCode || '—'}</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Overall Progress</div>
                  <div style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--accent-cyan)' }}>{vinHistoryModal.progress?.progressPercent ?? 0}%</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total Labour Hours</div>
                  <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>{vinHistoryModal.totalLabourHours ?? 0} hrs</div>
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>Operations & Traceability</h4>
                <table className="table">
                  <thead>
                    <tr><th>Seq</th><th>Operation</th><th>Workstation</th><th>Status</th><th>Installed Serials</th><th>Hold / Correction</th></tr>
                  </thead>
                  <tbody>
                    {(vinHistoryModal.progress?.jobCards || vinHistoryModal.progress?.operations || []).map((op: any) => (
                      <tr key={op.jobCardId}>
                        <td>{op.sequenceNo}</td>
                        <td><strong>{op.operationCode}</strong> — {op.operationName}</td>
                        <td>{op.workstation || '—'}</td>
                        <td><span className="badge badge-indigo">{op.status}</span></td>
                        <td>{(op.installedSerialIds || []).join(', ') || '—'}</td>
                        <td style={{ fontSize: '0.78rem' }}>{op.holdReason || op.correctionReason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.9rem' }}>Linked Material Consumptions</h4>
                <table className="table">
                  <thead>
                    <tr><th>Consumption #</th><th>Component</th><th>Serial</th><th>Qty</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {(vinHistoryModal.materialConsumptions || []).map((c: any) => (
                      <tr key={c.consumptionId}>
                        <td>{c.consumptionNumber}</td>
                        <td>{c.componentItem?.itemName || c.componentItemId}</td>
                        <td>{c.serial?.serialNumber || c.serialId || '—'}</td>
                        <td>{c.consumedQuantity}</td>
                        <td><span className="badge badge-emerald">{c.status}</span></td>
                      </tr>
                    ))}
                    {(vinHistoryModal.materialConsumptions || []).length === 0 && (
                      <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No material consumptions recorded</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setVinHistoryModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: OPERATION SEQUENCE VIEW */}
      {sequenceModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '780px', width: '95%', maxHeight: '88vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Assembly Operation Sequence</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setSequenceModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'grid', gap: '0.85rem' }}>
              {(sequenceModal.stages || []).map((st: any) => (
                <div key={st.stageId} className="card" style={{ padding: '0.85rem' }}>
                  <div style={{ fontWeight: 700, marginBottom: '0.45rem' }}>
                    Stage {st.sequenceNo}: {st.stageCode} — {st.stageName}
                  </div>
                  {(st.operations || []).length === 0 ? (
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>No operations linked to this stage</div>
                  ) : (
                    <table className="table">
                      <thead><tr><th>Seq</th><th>Operation</th><th>Duration</th><th>Skills</th><th>QC</th></tr></thead>
                      <tbody>
                        {st.operations.map((op: any) => (
                          <tr key={op.templateId}>
                            <td>{op.sequenceNo}</td>
                            <td><strong>{op.operationCode}</strong> — {op.operationName}</td>
                            <td>{op.expectedDurationMinutes} min</td>
                            <td>{(op.requiredSkills || []).join(', ') || '—'}</td>
                            <td>{op.isQualityCheckpoint ? <span className="badge badge-amber">QC</span> : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ))}
              {(sequenceModal.unassignedOperations || []).length > 0 && (
                <div className="card" style={{ padding: '0.85rem' }}>
                  <div style={{ fontWeight: 700, marginBottom: '0.45rem' }}>Unassigned Stage Operations</div>
                  {sequenceModal.unassignedOperations.map((op: any) => (
                    <div key={op.templateId} style={{ fontSize: '0.84rem' }}>
                      #{op.sequenceNo} <strong>{op.operationCode}</strong> — {op.operationName}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setSequenceModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
