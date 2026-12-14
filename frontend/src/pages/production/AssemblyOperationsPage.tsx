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
} from 'lucide-react';
import { api, ProductItem } from '../../api/client';
import { formatApiError } from '../../utils/error';

type TabKey = 'supervisor' | 'stages' | 'workstations' | 'labour';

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

export const AssemblyOperationsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('supervisor');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<any>(null);
  const [stages, setStages] = useState<any[]>([]);
  const [workstations, setWorkstations] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [labourEntries, setLabourEntries] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);

  const [jcFilters, setJcFilters] = useState({ status: 'ALL', workstation: '', assignedUserId: '' });
  const [labourFilter, setLabourFilter] = useState('ALL');

  // Job Card Execution Modal
  const [selectedJc, setSelectedJc] = useState<any>(null);
  const [jcAssign, setJcAssign] = useState({ assignedUserId: '', assignedTeamId: '', workstationId: '', reason: '' });
  const [jcActionForm, setJcActionForm] = useState({
    reason: '',
    completionComments: '',
    issuesEncountered: '',
    actualDurationMinutes: '',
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

  // Create Modals
  const [showStageModal, setShowStageModal] = useState(false);
  const [stageForm, setStageForm] = useState({
    stageCode: '',
    stageName: '',
    sequenceNo: 10,
    itemId: '',
    responsibleDepartment: 'Assembly',
    description: '',
  });

  const [showWsModal, setShowWsModal] = useState(false);
  const [wsForm, setWsForm] = useState({
    workstationCode: '',
    workstationName: '',
    productionLine: 'Line A',
    stageId: '',
    workstationType: 'ASSEMBLY_BAY',
    physicalLocation: '',
    capacity: 1,
  });

  const [showTeamModal, setShowTeamModal] = useState(false);
  const [teamForm, setTeamForm] = useState({
    teamCode: '',
    teamName: '',
    productionLine: 'Line A',
    supervisorUserId: '',
  });

  const [addMemberTeamId, setAddMemberTeamId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState({ userId: '', roleInTeam: 'TECHNICIAN', hourlyRate: 0 });

  const loadAll = async () => {
    setLoading(true);
    setErr(null);
    try {
      const [dash, stg, ws, tm, lab, usr, prods] = await Promise.all([
        api.getAssemblySupervisorDashboard({
          status: jcFilters.status,
          workstation: jcFilters.workstation || undefined,
          assignedUserId: jcFilters.assignedUserId ? Number(jcFilters.assignedUserId) : undefined,
        }),
        api.getAssemblyStages(),
        api.getWorkstations(),
        api.getAssemblyTeams(),
        api.getLabourEntries({ approvalStatus: labourFilter }),
        api.getUsers().catch(() => []),
        api.getItems({ limit: 500 }).catch(() => ({ items: [] })),
      ]);
      setDashboard(dash);
      setStages(stg);
      setWorkstations(ws);
      setTeams(tm);
      setLabourEntries(lab);
      setUsers(Array.isArray(usr) ? usr : (usr as any)?.users || []);
      setProducts((prods as any)?.items || []);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [jcFilters.status, jcFilters.workstation, jcFilters.assignedUserId, labourFilter]);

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
      setJcActionForm({ reason: '', completionComments: '', issuesEncountered: '', actualDurationMinutes: '' });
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
            Supervisor job card monitoring, assembly stages, workstation capacity, team assignments, and labour hours.
          </p>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={loadAll} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      {err && (
        <div style={errorBannerStyle}>
          <AlertTriangle size={16} /> <span>{err}</span>
        </div>
      )}
      {msg && (
        <div style={successBannerStyle}>
          <CheckCircle2 size={16} /> <span>{msg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {[
          { id: 'supervisor', label: 'Supervisor Dashboard', icon: Activity },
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
            {[
              { label: 'ACTIVE JOB CARDS', value: dashboard.summary.totalActive, color: 'var(--accent-cyan)' },
              { label: 'UNASSIGNED', value: dashboard.summary.unassigned, color: 'var(--accent-amber)' },
              { label: 'IN PROGRESS', value: dashboard.summary.inProgress, color: 'var(--accent-emerald)' },
              { label: 'ON HOLD', value: dashboard.summary.onHold, color: 'var(--accent-amber)' },
              { label: 'RETURNED FOR FIX', value: dashboard.summary.returnedForCorrection, color: 'var(--accent-rose)' },
              { label: 'DELAYED', value: dashboard.summary.delayed, color: 'var(--accent-rose)' },
              { label: 'COMPLETED', value: dashboard.summary.completed, color: 'var(--accent-emerald)' },
            ].map((kpi) => (
              <div key={kpi.label} className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>{kpi.label}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: kpi.color, marginTop: '0.25rem' }}>{kpi.value}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Shop-Floor Job Card Queue</h3>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <select className="input" style={{ width: '175px' }} value={jcFilters.status} onChange={(e) => setJcFilters({ ...jcFilters, status: e.target.value })}>
                  <option value="ALL">All Statuses</option>
                  {['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'RETURNED_FOR_CORRECTION', 'COMPLETED'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  className="input"
                  placeholder="Filter workstation..."
                  style={{ width: '175px' }}
                  value={jcFilters.workstation}
                  onChange={(e) => setJcFilters({ ...jcFilters, workstation: e.target.value })}
                />
                <select className="input" style={{ width: '175px' }} value={jcFilters.assignedUserId} onChange={(e) => setJcFilters({ ...jcFilters, assignedUserId: e.target.value })}>
                  <option value="">All Employees</option>
                  {users.map((u: any) => (
                    <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>
                  ))}
                </select>
              </div>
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
                    <th>Status</th>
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
                      <td>
                        {jc.assignee?.fullName || jc.assignedTeam?.teamName || <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={`badge ${jc.status === 'COMPLETED' ? 'badge-emerald' : jc.status === 'ON_HOLD' || jc.status === 'RETURNED_FOR_CORRECTION' ? 'badge-rose' : 'badge-cyan'}`}>
                          {jc.status}
                        </span>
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

      {/* TAB 2: STAGES */}
      {activeTab === 'stages' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Assembly Stages</h3>
            <button className="btn btn-cyan btn-sm" onClick={() => { setModalError(null); setShowStageModal(true); }}>
              <Plus size={14} /> Add Assembly Stage
            </button>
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
                  </tr>
                ))}
                {stages.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No assembly stages defined yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: WORKSTATIONS & TEAMS */}
      {activeTab === 'workstations' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Assembly Workstations</h3>
              <button className="btn btn-cyan btn-sm" onClick={() => { setModalError(null); setShowWsModal(true); }}>
                <Plus size={14} /> Add Workstation
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Workstation Name</th>
                    <th>Line</th>
                    <th>Stage</th>
                    <th>Capacity</th>
                    <th>Status</th>
                    <th>Change Status</th>
                  </tr>
                </thead>
                <tbody>
                  {workstations.map((w: any) => (
                    <tr key={w.workstationId}>
                      <td><strong>{w.workstationCode}</strong></td>
                      <td>{w.workstationName}</td>
                      <td>{w.productionLine || '—'}</td>
                      <td>{w.stage?.stageName || '—'}</td>
                      <td>{w.capacity}</td>
                      <td><span className={`badge ${w.status === 'AVAILABLE' ? 'badge-emerald' : w.status === 'INACTIVE' || w.status === 'MAINTENANCE' ? 'badge-rose' : 'badge-amber'}`}>{w.status}</span></td>
                      <td>
                        <select
                          className="input"
                          style={{ width: '150px' }}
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
                  <tr>
                    <th>Team Code</th>
                    <th>Team Name</th>
                    <th>Line</th>
                    <th>Members</th>
                    <th>Action</th>
                  </tr>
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

      {/* TAB 4: LABOUR & TIMESHEETS */}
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
                <tr>
                  <th>Employee</th>
                  <th>Job Card</th>
                  <th>Order / Unit</th>
                  <th>Activity</th>
                  <th>Active Hours</th>
                  <th>Cost</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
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
                    <td>
                      <span className={`badge ${le.approvalStatus === 'APPROVED' ? 'badge-emerald' : le.approvalStatus === 'REJECTED' ? 'badge-rose' : 'badge-amber'}`}>
                        {le.approvalStatus}
                      </span>
                    </td>
                    <td>
                      {le.approvalStatus === 'PENDING' && (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            className="btn btn-emerald btn-sm"
                            onClick={async () => {
                              try {
                                await api.approveLabourEntry(le.labourEntryId, { approvalStatus: 'APPROVED' });
                                setMsg('Labour entry approved.');
                                await loadAll();
                              } catch (ex) { setErr(formatApiError(ex)); }
                            }}
                          >
                            Approve
                          </button>
                          <button
                            className="btn btn-rose btn-sm"
                            onClick={async () => {
                              try {
                                await api.approveLabourEntry(le.labourEntryId, { approvalStatus: 'REJECTED' });
                                setMsg('Labour entry rejected.');
                                await loadAll();
                              } catch (ex) { setErr(formatApiError(ex)); }
                            }}
                          >
                            Reject
                          </button>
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

      {/* MODAL: JOB CARD EXECUTION & LABOUR */}
      {selectedJc && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '960px', width: '95vw', maxHeight: '92vh' }}>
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
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedJc(null)}><X size={15} /></button>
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

              {/* Execution & Checklist */}
              <div className="card" style={{ padding: '1rem', display: 'grid', gap: '0.75rem' }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem' }}>Operation Execution &amp; Completion</h4>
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
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: '0.5rem' }}>
                  <input className="input" placeholder="Completion comments / Hold or Correction reason..." value={jcActionForm.completionComments || jcActionForm.reason} onChange={(e) => setJcActionForm({ ...jcActionForm, completionComments: e.target.value, reason: e.target.value })} />
                  <input className="input" placeholder="Issues encountered (optional)" value={jcActionForm.issuesEncountered} onChange={(e) => setJcActionForm({ ...jcActionForm, issuesEncountered: e.target.value })} />
                  <input type="number" min={1} className="input" placeholder="Min" value={jcActionForm.actualDurationMinutes} onChange={(e) => setJcActionForm({ ...jcActionForm, actualDurationMinutes: e.target.value })} />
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
                </div>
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
                  <div>
                    <label className="form-label">Start Time</label>
                    <input type="datetime-local" className="input" value={labourForm.startTime} onChange={(e) => setLabourForm({ ...labourForm, startTime: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">End Time</label>
                    <input type="datetime-local" className="input" value={labourForm.endTime} onChange={(e) => setLabourForm({ ...labourForm, endTime: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Break (m)</label>
                    <input type="number" min={0} className="input" value={labourForm.breakMinutes} onChange={(e) => setLabourForm({ ...labourForm, breakMinutes: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label">Activity</label>
                    <input className="input" value={labourForm.activityType} onChange={(e) => setLabourForm({ ...labourForm, activityType: e.target.value })} />
                  </div>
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
                    <thead>
                      <tr><th>Employee</th><th>Activity</th><th>Hours</th><th>Status</th></tr>
                    </thead>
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
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setSelectedJc(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE STAGE */}
      {showStageModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '580px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Create Assembly Stage</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowStageModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.createAssemblyStage({ ...stageForm, itemId: stageForm.itemId || undefined, sequenceNo: Number(stageForm.sequenceNo) });
                setShowStageModal(false);
                setMsg('Assembly stage created.');
                await loadAll();
              } catch (ex) { setModalError(formatApiError(ex)); }
            }}>
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div><label className="form-label">Stage Code *</label><input className="input" required value={stageForm.stageCode} onChange={(e) => setStageForm({ ...stageForm, stageCode: e.target.value })} placeholder="STG-01" /></div>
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
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowStageModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Save Stage</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE WORKSTATION */}
      {showWsModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '600px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Create Workstation</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowWsModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.createWorkstation({ ...wsForm, stageId: wsForm.stageId || undefined, capacity: Number(wsForm.capacity) });
                setShowWsModal(false);
                setMsg('Workstation created.');
                await loadAll();
              } catch (ex) { setModalError(formatApiError(ex)); }
            }}>
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div><label className="form-label">Workstation Code *</label><input className="input" required value={wsForm.workstationCode} onChange={(e) => setWsForm({ ...wsForm, workstationCode: e.target.value })} placeholder="WS-01" /></div>
                  <div><label className="form-label">Workstation Name *</label><input className="input" required value={wsForm.workstationName} onChange={(e) => setWsForm({ ...wsForm, workstationName: e.target.value })} placeholder="Motor & Drive Bay 1" /></div>
                  <div><label className="form-label">Production Line</label><input className="input" value={wsForm.productionLine} onChange={(e) => setWsForm({ ...wsForm, productionLine: e.target.value })} /></div>
                  <div>
                    <label className="form-label">Assembly Stage</label>
                    <select className="input" value={wsForm.stageId} onChange={(e) => setWsForm({ ...wsForm, stageId: e.target.value })}>
                      <option value="">-- Optional --</option>
                      {stages.map((s) => <option key={s.stageId} value={s.stageId}>{s.stageName}</option>)}
                    </select>
                  </div>
                  <div><label className="form-label">Location</label><input className="input" value={wsForm.physicalLocation} onChange={(e) => setWsForm({ ...wsForm, physicalLocation: e.target.value })} /></div>
                  <div><label className="form-label">Capacity</label><input type="number" min={1} className="input" value={wsForm.capacity} onChange={(e) => setWsForm({ ...wsForm, capacity: Number(e.target.value) })} /></div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowWsModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Save Workstation</button>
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
                await api.addAssemblyTeamMember(addMemberTeamId, { ...memberForm, userId: Number(memberForm.userId), hourlyRate: Number(memberForm.hourlyRate) });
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
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setAddMemberTeamId(null)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Add Member</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
