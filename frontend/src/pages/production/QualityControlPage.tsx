import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, History as HistoryIcon, RefreshCw, Search, ShieldAlert, Wrench } from 'lucide-react';
import { qualityApi, qualityLabel } from '../../api/quality';
import type { Dashboard, Defect, History, Inspection, Rework } from '../../api/quality';
import { useAuth } from '../../context/AuthContext';
import { formatApiError } from '../../utils/error';
import { QualityConfiguration } from './QualityConfiguration';
import { DefectForm, InspectionForm, ReworkForm } from './QualityWorkForms';
import type { DefectMode, QualityRun, ReworkMode } from './QualityWorkForms';
import './QualityControlPage.css';

const closed = ['VERIFIED', 'WAIVED', 'CLOSED'];
type Page = 'Overview' | 'Inspections' | 'Defects & rework' | 'VIN history' | 'Configuration';

async function loadQualityWorkspace() {
  const [catalog, dashboard, inspections, defects] = await Promise.all([
    qualityApi.catalog(), qualityApi.dashboard(), qualityApi.inspections(), qualityApi.defects(),
  ]);
  return { catalog, dashboard, inspections, defects };
}

function Status({ value }: { value: string }) {
  return <span className="qc-status" data-status={value}>{qualityLabel(value)}</span>;
}

function ReworkTable({ rows, execute, select }: { rows: Rework[]; execute: boolean; select: (row: Rework, mode: ReworkMode) => void }) {
  if (!rows.length) return <p className="qc-muted">No rework job cards.</p>;
  return <div className="qc-scroll"><table><thead><tr><th>Job card</th><th>Defect</th><th>Assignee</th><th>Status</th><th>Recorded work</th>{execute && <th>Actions</th>}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td><strong>{row.job_card_number}</strong>{row.instructions && <small>{row.instructions}</small>}</td><td>QD-{row.defect_id}</td><td>{row.assignee || '—'}</td>
      <td><Status value={row.status} /></td><td>{row.actual_start_at ? new Date(row.actual_start_at).toLocaleString() : '—'}
        {row.actual_end_at && <small>Completed {new Date(row.actual_end_at).toLocaleString()}</small>}
        {row.sessions?.map((session) => <small key={session.session_id}>Session {session.session_id} · {session.active_minutes} min · {qualityLabel(session.status)}</small>)}
        {row.labour?.map((labour) => <small key={labour.labour_entry_id}>Labour {labour.labour_entry_id} · {labour.active_hours} h · {qualityLabel(labour.approval_status)}</small>)}
        {row.consumption?.map((material) => <small key={material.consumption_id}>{material.consumption_number} · {material.consumed_quantity} · {qualityLabel(material.status)}</small>)}</td>
      {execute && <td><div className="qc-actions">
        {['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(row.status) && <button className="btn" onClick={() => select(row, 'transition')}>Update status</button>}
        {['IN_PROGRESS', 'ON_HOLD', 'COMPLETED'].includes(row.status) && <button className="btn" onClick={() => select(row, 'labour')}>Record labour</button>}
        {row.status === 'IN_PROGRESS' && <button className="btn" onClick={() => select(row, 'consumption')}>Post material</button>}
      </div></td>}
    </tr>)}</tbody></table></div>;
}

function Overview({ dashboard, openVin }: { dashboard: Dashboard; openVin: (vin: string) => void }) {
  const pending = dashboard.outcomes.find(({ outcome }) => outcome === 'PENDING')?.count || 0;
  const critical = dashboard.severity.find(({ severity }) => severity === 'CRITICAL')?.count || 0;
  return <>
    <div className="qc-metrics">
      <div><ClipboardCheck size={18} /><strong>{pending}</strong><span>Pending inspections</span></div>
      <div><ShieldAlert size={18} /><strong>{critical}</strong><span>Open critical defects</span></div>
      <div><Wrench size={18} /><strong>{dashboard.rework.filter(({ status }) => !['COMPLETED', 'CANCELLED'].includes(status)).length}</strong><span>Active rework cards</span></div>
      <div><HistoryIcon size={18} /><strong>{dashboard.firstPass.percent == null ? '—' : `${dashboard.firstPass.percent}%`}</strong><span>First-pass yield</span>
        <small>{dashboard.firstPass.first_pass} of {dashboard.firstPass.inspected} inspected units</small></div>
    </div>
    <div className="qc-report-grid">{[
      ['Inspection summary', dashboard.outcomes], ['Open defects by severity', dashboard.severity],
      ['Re-inspection outcomes', dashboard.reinspections], ['Quality by vehicle model', dashboard.byModel],
      ['Defects by assembly stage', dashboard.byStage], ['Actions by employee or team', dashboard.byEmployee],
    ].map(([title, data]) => {
      const rows = data as Dashboard['outcomes'];
      return <section className="qc-panel" key={String(title)}><h2>{String(title)}</h2>{rows.length ? <ul className="qc-report-list">
        {rows.map((metric, index) => <li key={index}><span>{metric.name || qualityLabel(metric.outcome || metric.severity || '')}{metric.team_name && ` · ${metric.team_name}`}</span>
          <span>{metric.count}{metric.failed != null && ` total · ${metric.failed} failed`}</span></li>)}
      </ul> : <p className="qc-muted">No results.</p>}</section>;
    })}</div>
    <section className="qc-panel"><h2>Quality holds</h2>
      {dashboard.holds.length ? <div className="qc-scroll"><table><thead><tr><th>Vehicle</th><th>Blocking conditions</th></tr></thead><tbody>
        {dashboard.holds.map((row) => <tr key={row.unit_code}><td><button className="btn" onClick={() => openVin(row.vin_number || row.unit_code)}>{row.vin_number || row.unit_code}</button></td>
          <td>{row.reasons.map((reason) => <small key={reason}>{reason}</small>)}</td></tr>)}
      </tbody></table></div> : <p className="qc-muted">No units on quality hold.</p>}
    </section>
  </>;
}

export function QualityControlPage() {
  const { hasPermission } = useAuth();
  const canConfigure = hasPermission('QUALITY_CONFIGURE');
  const canInspect = hasPermission('QUALITY_INSPECT');
  const canManage = hasPermission('QUALITY_REWORK');
  const canExecute = canManage || hasPermission('QUALITY_REWORK_EXECUTE');
  const canDispose = hasPermission('QUALITY_DISPOSITION');
  const [page, setPage] = useState<Page>('Overview');
  const [workspace, setWorkspace] = useState<Awaited<ReturnType<typeof loadQualityWorkspace>>>();
  const { catalog, dashboard, inspections = [], defects = [] } = workspace || {};
  const [inspection, setInspection] = useState<Inspection>();
  const [defectForm, setDefectForm] = useState<{ defect: Defect; mode: DefectMode }>();
  const [reworkForm, setReworkForm] = useState<{ rework: Rework; mode: ReworkMode }>();
  const [history, setHistory] = useState<History>();
  const [query, setQuery] = useState('');
  const [vin, setVin] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => loadQualityWorkspace().then(setWorkspace), []);

  const run: QualityRun = useCallback(async (work, message, reload = true) => {
    setError('');
    setNotice('');
    setBusy(true);
    try { await work(); } catch (err) {
      setError(formatApiError(err));
      setBusy(false);
      return false;
    }
    try { if (reload) await refresh(); } catch (err) { setError(formatApiError(err, 'Saved, but the quality workspace could not refresh')); }
    setBusy(false);
    setNotice(message);
    return true;
  }, [refresh]);

  useEffect(() => { void loadQualityWorkspace().then(setWorkspace).catch((err) => setError(formatApiError(err))); }, []);

  function openInspection(id: string) {
    setInspection(undefined);
    setPage('Inspections');
    void run(async () => setInspection(await qualityApi.inspection(id)), '', false);
  }

  function openVin(value: string) {
    setPage('VIN history');
    setVin(value);
    setHistory(undefined);
    void run(async () => setHistory(await qualityApi.history(value)), '', false);
  }

  function changePage(value: Page) {
    setPage(value);
    setQuery('');
    setDefectForm(undefined);
    setReworkForm(undefined);
  }

  const search = query.trim().toLowerCase();
  const filteredInspections = inspections.filter((row) => [row.vin, row.unit_code, row.name, row.outcome, row.job_card_id]
    .some((value) => value?.toLowerCase().includes(search)));
  const filteredDefects = defects.filter((row) => [`QD-${row.id}`, row.vin, row.unit_code, row.severity, row.status, row.category_name]
    .some((value) => value?.toLowerCase().includes(search)));
  const tabs: Page[] = ['Overview', 'Inspections', 'Defects & rework', 'VIN history'];
  if (canConfigure) tabs.push('Configuration');

  return <div className="qc-page">
    <header className="qc-row qc-header"><div><h1>In-process quality</h1><p>Inspect assembly checkpoints, resolve defects, and release vehicles for the next operation.</p></div>
      <button className="btn" disabled={busy} onClick={() => void run(refresh, '', false)}><RefreshCw size={16} /> Refresh</button></header>
    <nav className="qc-nav" aria-label="Quality workspace">{tabs.map((tab) => <button key={tab} type="button" aria-current={page === tab ? 'page' : undefined}
      className={page === tab ? 'active' : ''} onClick={() => changePage(tab)}>{tab}</button>)}</nav>
    {error && <p className="qc-message qc-error" role="alert">{error}</p>}
    {notice && <p className="qc-message" role="status">{notice}</p>}
    {!dashboard && !error && <p className="qc-muted" role="status">Loading quality data…</p>}
    {page === 'Overview' && dashboard && <Overview dashboard={dashboard} openVin={openVin} />}
    {page === 'Configuration' && catalog && canConfigure && <QualityConfiguration catalog={catalog} busy={busy} run={run} />}
    {page === 'Inspections' && <>
      {inspection && <InspectionForm key={inspection.id} inspection={inspection} canSubmit={canInspect} busy={busy} run={run} onClose={() => setInspection(undefined)} />}
      <section className="qc-panel"><div className="qc-row"><h2>Inspection queue</h2><label className="qc-search"><Search size={16} />
        <input aria-label="Search inspections" placeholder="VIN, checkpoint or outcome" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div>
        <div className="qc-scroll"><table><thead><tr><th>Checkpoint</th><th>Vehicle</th><th>Assembly operation</th><th>Result</th><th></th></tr></thead>
          <tbody>{filteredInspections.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.code} · v{row.version}{row.rework_id ? ' · Re-inspection' : ''}</small></td>
            <td>{row.vin || row.unit_code}</td><td>{row.operation_name || '—'}<small>{row.stage_name}</small></td><td><Status value={row.outcome} /></td>
            <td><button className="btn" disabled={busy} onClick={() => openInspection(row.id)}>{row.outcome === 'PENDING' && canInspect ? 'Inspect' : 'View'}</button></td></tr>)}</tbody></table></div>
        {!filteredInspections.length && <p className="qc-muted">No inspections match the current view.</p>}
      </section>
    </>}
    {page === 'Defects & rework' && <>
      {defectForm && catalog && <DefectForm key={`${defectForm.defect.id}-${defectForm.mode}`} {...defectForm} catalog={catalog} busy={busy} run={run} close={() => setDefectForm(undefined)} />}
      {reworkForm && <ReworkForm key={`${reworkForm.rework.id}-${reworkForm.mode}`} {...reworkForm} supervisor={canManage} busy={busy} run={run} close={() => setReworkForm(undefined)} />}
      <section className="qc-panel"><div className="qc-row"><h2>Defect register</h2><label className="qc-search"><Search size={16} />
        <input aria-label="Search defects" placeholder="Defect, VIN or severity" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div>
        <div className="qc-scroll"><table><thead><tr><th>Defect</th><th>Vehicle</th><th>Severity</th><th>Status</th><th>Corrective action</th><th>Actions</th></tr></thead>
          <tbody>{filteredDefects.map((defect) => <tr key={defect.id}><td><strong>QD-{defect.id} · {defect.category_name}</strong><small>{defect.description}</small></td>
            <td><button className="btn" onClick={() => openVin(defect.vin || defect.unit_code)}>{defect.vin || defect.unit_code}</button></td>
            <td><Status value={defect.severity} /></td><td><Status value={defect.status} />{defect.blocking && !closed.includes(defect.status) && <small>Progress blocked</small>}</td>
            <td>{defect.assignee || 'Unassigned'}{defect.action && <small>{qualityLabel(defect.action.status)} · Due {defect.action.due_date.slice(0, 10)}</small>}</td>
            <td><div className="qc-actions"><button className="btn" onClick={() => openInspection(defect.inspection_id)}>Inspection</button>
              {canManage && ['OPEN','ASSIGNED'].includes(defect.status) && <button className="btn" onClick={() => setDefectForm({ defect, mode: 'assign' })}>Assign</button>}
              {canManage && defect.action && ['ASSIGNED','IN_REWORK'].includes(defect.status) && <button className="btn" onClick={() => setDefectForm({ defect, mode: 'actionStatus' })}>Update action</button>}
              {canManage && defect.status === 'ASSIGNED' && <button className="btn" onClick={() => setDefectForm({ defect, mode: 'rework' })}>Create rework</button>}
              {canDispose && defect.disposition_allowed && ['OPEN','ASSIGNED','AWAITING_REINSPECTION'].includes(defect.status) && <button className="btn" onClick={() => setDefectForm({ defect, mode: 'disposition' })}>Disposition</button>}
              {canDispose && closed.includes(defect.status) && <button className="btn" onClick={() => setDefectForm({ defect, mode: 'reopen' })}>Reopen</button>}
            </div></td></tr>)}</tbody></table></div>
        {!filteredDefects.length && <p className="qc-muted">No defects match the current view.</p>}
      </section>
      <section className="qc-panel"><h2>Rework job cards</h2><ReworkTable execute={canExecute} rows={dashboard?.rework || []} select={(rework, mode) => setReworkForm({ rework, mode })} /></section>
    </>}
    {page === 'VIN history' && <>
      <section className="qc-panel"><form className="qc-actions" onSubmit={(event) => { event.preventDefault(); openVin(vin.trim()); }}>
        <label>VIN or production unit<input required value={vin} onChange={(e) => setVin(e.target.value)} /></label>
        <button className="btn btn-cyan" disabled={busy} type="submit"><Search size={16} /> View history</button></form></section>
      {history && <>
        <section className="qc-panel"><h2>{history.unit.vin_number || history.unit.unit_code}</h2>
          <p>{history.unit.item_name} · {history.unit.order_number} · <Status value={history.unit.status} /></p>
          {(history.unit.batch_code || history.unit.serial_number) && <p>{[history.unit.batch_code && `CKD/SKD batch ${history.unit.batch_code}`,
            history.unit.serial_number && `Assigned serial ${history.unit.serial_number}`].filter(Boolean).join(' · ')}</p>}
          {!!history.blockers.length && <ul>{history.blockers.map(({ reason }) => <li key={reason}>{reason}</li>)}</ul>}
          <h3>Inspections and re-inspections</h3>
          <ul className="qc-report-list">{history.inspections.map((row) => <li key={row.id}><button className="btn" onClick={() => openInspection(row.id)}>{row.name} · v{row.version}</button>
            <span>{row.inspector} {row.inspected_at && new Date(row.inspected_at).toLocaleDateString()} <Status value={row.outcome} /></span></li>)}</ul>
          <h3>Defects and corrective actions</h3>
          <ul className="qc-report-list">{history.defects.map((row) => <li key={row.id}><div><strong>QD-{row.id} · {row.description}</strong>
            {row.action && <small>{row.action.instructions} · {row.assignee} · {qualityLabel(row.action.status)}</small>}</div><Status value={row.status} /></li>)}</ul>
          <h3>Rework, labour and materials</h3><ReworkTable rows={history.rework} execute={false} select={() => {}} />
        </section>
        <section className="qc-panel"><h2>Quality events</h2><ul className="qc-report-list">{history.events.map((event) => <li key={event.id}>
          <div><strong>{qualityLabel(event.event)}</strong>{event.details.reason && <small>{event.details.reason}</small>}
            {event.details.conditions && <small>{event.details.conditions}</small>}</div><span>{event.actor} · {new Date(event.created_at).toLocaleString()}</span>
        </li>)}</ul></section>
      </>}
    </>}
  </div>;
}
