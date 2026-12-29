import { useEffect, useState } from 'react';
import { qualityApi, qualityLabel } from '../../api/quality';
import type { Answer, Catalog, Defect, Inspection, Rework } from '../../api/quality';
import { QualityOptions } from './QualityConfiguration';
import { formatApiError } from '../../utils/error';

export type QualityRun = (work: () => Promise<unknown>, message: string, reload?: boolean) => Promise<boolean>;

export function Evidence({ entries, run }: { entries: string[]; run: QualityRun }) {
  return <div className="qc-actions">{entries.map((entry, index) => entry.startsWith('file:') ?
    <button type="button" className="btn" key={index} onClick={() => void run(async () => {
      const response = await qualityApi.download(entry.slice(5));
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      const filename = /filename\*=UTF-8''([^;]+)/.exec(response.headers['content-disposition'] || '')?.[1];
      link.href = url;
      link.download = filename ? decodeURIComponent(filename) : `inspection-evidence-${entry.slice(5)}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, '', false)}>Download evidence {index + 1}</button> : /^https?:\/\//i.test(entry) ?
      <a key={index} href={entry} target="_blank" rel="noreferrer">Evidence link {index + 1}</a> : <span key={index}>{entry}</span>)}</div>;
}

export function InspectionForm({ inspection, canSubmit, busy, run, onClose }: {
  inspection: Inspection; canSubmit: boolean; busy: boolean; run: QualityRun; onClose: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>(Object.fromEntries(inspection.responses.map((answer) => [answer.code, answer])));
  const [remarks, setRemarks] = useState(inspection.remarks || '');
  const [generalEvidence, setGeneralEvidence] = useState<string[]>(inspection.evidence || []);
  const [filenames, setFilenames] = useState<Record<string, string>>({});
  const latest = inspection.outcome === 'PENDING' && canSubmit;
  const criteria = inspection.criteria.filter(({ code }) => !inspection.reinspection_criterion || code === inspection.reinspection_criterion);
  function update(code: string, fields: Partial<Answer>) {
    setAnswers((current) => ({ ...current, [code]: { ...(current[code] || { code, value: '' }), ...fields } }));
  }
  async function attach(file: File | undefined, code?: string) {
    if (!file) return;
    await run(async () => {
      const evidence = await qualityApi.upload(inspection.id, file);
      setFilenames((current) => ({ ...current, [evidence.id]: evidence.filename }));
      if (code) update(code, { evidence: [...(answers[code]?.evidence || []), evidence.id] });
      else setGeneralEvidence((current) => [...current, evidence.id]);
    }, 'Evidence uploaded', false);
  }
  return <section className="qc-panel">
    <div className="qc-row"><div><h2>{inspection.name}</h2><p className="qc-muted">
      {inspection.vin || inspection.unit_code} · {inspection.item_name} · {inspection.stage_name || inspection.operation_name} · {inspection.job_card_number} · Version {inspection.version}
    </p></div><button type="button" className="btn" onClick={onClose}>Close</button></div>
    <p><span className="qc-status" data-status={inspection.outcome}>{qualityLabel(inspection.outcome)}</span>{inspection.rework_id && ' · Re-inspection'}
      {inspection.inspected_at && ` · ${new Date(inspection.inspected_at).toLocaleString()}`}</p>
    <form className="qc-form" onSubmit={(event) => {
      event.preventDefault();
      const responses = Object.values(answers).filter(({ value, notApplicable }) => value.trim() || notApplicable).map(({ result: _result, ...answer }) => answer);
      void run(() => qualityApi.submit(inspection.id, { responses, remarks, evidence: generalEvidence }), 'Inspection recorded').then((ok) => { if (ok) onClose(); });
    }}>
      {criteria.map((criterion) => {
        const answer = answers[criterion.code];
        const choices = criterion.responseType === 'PASS_FAIL' ? ['PASS', 'FAIL'] : criterion.responseType === 'YES_NO' ? ['YES', 'NO'] : criterion.options;
        return <fieldset key={criterion.code}>
          <legend>{criterion.section ? `${criterion.section} · ` : ''}{criterion.description}{criterion.mandatory ? ' *' : ''}</legend>
          {criterion.instructions && <p>{criterion.instructions}</p>}
          <div className="qc-fields">
            <label>Response{criterion.unit && ` (${criterion.unit})`}{choices ?
              <select disabled={!latest || answer?.notApplicable} required={criterion.mandatory && !answer?.notApplicable} value={answer?.value || ''}
                onChange={(e) => update(criterion.code, { value: e.target.value })}>
                <option value="">Select outcome</option>{choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
              </select> : <input disabled={!latest || answer?.notApplicable} required={criterion.mandatory && !answer?.notApplicable}
                type={['NUMBER', 'MEASUREMENT'].includes(criterion.responseType) ? 'number' : 'text'} step="any" value={answer?.value || ''}
                onChange={(e) => update(criterion.code, { value: e.target.value })} />}</label>
            <label>{answer?.notApplicable ? 'Not-applicable reason' : 'Criterion notes'}<input disabled={!latest} required={answer?.notApplicable}
              value={answer?.notes || ''} onChange={(e) => update(criterion.code, { notes: e.target.value })} /></label>
            {latest && criterion.allowNotApplicable && !inspection.rework_id && <label className="qc-check"><input type="checkbox"
              checked={!!answer?.notApplicable} onChange={(e) => update(criterion.code, { notApplicable: e.target.checked })} /> Not applicable</label>}
            {latest && <label>Photo or PDF{criterion.evidenceRequired ? ' (required)' : ''}<input type="file" accept=".png,.jpg,.jpeg,.pdf" disabled={busy}
              onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void attach(file, criterion.code); }} /></label>}
          </div>
          {answer?.result && <p>Result · {qualityLabel(answer.result)}</p>}
          <Evidence entries={answer?.evidence || []} run={run} />
          {answer?.evidence?.map((entry) => filenames[entry] && <small key={entry}>{filenames[entry]}</small>)}
        </fieldset>;
      })}
      <label>Inspection remarks<textarea value={remarks} disabled={!latest} onChange={(e) => setRemarks(e.target.value)} /></label>
      <Evidence entries={generalEvidence} run={run} />
      {latest && <><label>Supporting photo or PDF<input type="file" accept=".png,.jpg,.jpeg,.pdf" disabled={busy}
        onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void attach(file); }} /></label>
        <button className="btn btn-cyan" type="submit" disabled={busy}>Submit inspection</button></>}
    </form>
  </section>;
}

export type DefectMode = 'assign' | 'actionStatus' | 'rework' | 'disposition' | 'reopen';
const defectLabels: Record<DefectMode, string> = { assign: 'Assign corrective action', actionStatus: 'Update corrective action',
  rework: 'Create rework job card', disposition: 'Approve conditional disposition', reopen: 'Reopen defect' };

export function DefectForm({ defect, mode, catalog, busy, run, close }: {
  defect: Defect; mode: DefectMode; catalog: Catalog; busy: boolean; run: QualityRun; close: () => void;
}) {
  const action = defect.action;
  const nextAction: Record<string, string[]> = { ASSIGNED: ['IN_PROGRESS','ON_HOLD','CANCELLED'],
    IN_PROGRESS: ['ON_HOLD','COMPLETED','CANCELLED'], ON_HOLD: ['IN_PROGRESS','CANCELLED'] };
  const next = (nextAction[action?.status || ''] || []).filter((status) =>
    !(status === 'COMPLETED' && defect.verification_required) && !(defect.status === 'IN_REWORK' && ['COMPLETED','CANCELLED'].includes(status)));
  return <section className="qc-panel"><div className="qc-row"><h2>{defectLabels[mode]} · QD-{defect.id}</h2><button className="btn" onClick={close}>Close</button></div>
    <form className="qc-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const value = (key: string) => String(form.get(key) || '').trim();
      let payload: object;
      if (mode === 'assign') payload = { instructions: value('instructions'), employeeId: Number(value('employeeId')),
        teamId: value('teamId') || undefined, supervisorId: Number(value('supervisorId')) || undefined,
        dueDate: value('dueDate'), priority: value('priority'), evidence: value('evidence') ? [value('evidence')] : [] };
      else if (mode === 'rework') payload = { instructions: value('instructions'), workstationId: value('workstationId') || undefined };
      else if (mode === 'actionStatus') payload = { status: value('status'), remarks: value('reason') };
      else payload = { reason: value('reason'), conditions: value('conditions') || undefined };
      void run(() => qualityApi[mode](defect.id, payload), `${defectLabels[mode]} saved`).then((ok) => { if (ok) close(); });
    }}>
      {(mode === 'assign' || mode === 'rework') && <label>Work instructions<textarea name="instructions" required defaultValue={action?.instructions} /></label>}
      {mode === 'assign' && <div className="qc-fields">
        <label>Accountable employee<select name="employeeId" required defaultValue={action?.user_id || ''}><QualityOptions options={catalog.employees} empty="Select employee" /></select></label>
        <label>Supporting team<select name="teamId" defaultValue={action?.team_id || ''}><QualityOptions options={catalog.teams} empty="No team" /></select></label>
        <label>Supervisor<select name="supervisorId" defaultValue={action?.supervisor_id || ''}><QualityOptions options={catalog.employees} empty="No supervisor" /></select></label>
        <label>Due date<input name="dueDate" type="date" required defaultValue={action?.due_date.slice(0, 10)} /></label>
        <label>Priority<select name="priority" defaultValue={action?.priority || 'NORMAL'}>{['LOW','NORMAL','HIGH','URGENT'].map((priority) => <option key={priority}>{priority}</option>)}</select></label>
        <label>Supporting document link<input name="evidence" type="url" /></label>
      </div>}
      {mode === 'rework' && <label>Workstation<select name="workstationId"><QualityOptions options={catalog.workstations} empty="Select workstation (optional)" /></select></label>}
      {mode === 'actionStatus' && <label>New status<select name="status" required>{next.map((status) => <option value={status} key={status}>{qualityLabel(status)}</option>)}</select></label>}
      {['actionStatus', 'disposition', 'reopen'].includes(mode) && <label>Reason or remarks<textarea name="reason" required /></label>}
      {mode === 'disposition' && <label>Conditions and scope<textarea name="conditions" required /></label>}
      <button className="btn btn-cyan" type="submit" disabled={busy || (mode === 'actionStatus' && !next.length)}>{defectLabels[mode]}</button>
    </form>
  </section>;
}

export type ReworkMode = 'transition' | 'labour' | 'consumption';

export function ReworkForm({ rework, mode, supervisor, busy, run, close }: {
  rework: Rework; mode: ReworkMode; supervisor: boolean; busy: boolean; run: QualityRun; close: () => void;
}) {
  const [requestKey] = useState(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [issueLines, setIssueLines] = useState<Awaited<ReturnType<typeof qualityApi.issueLines>>>();
  const [issueError, setIssueError] = useState('');
  const [issueId, setIssueId] = useState('');
  useEffect(() => {
    if (mode === 'consumption') void qualityApi.issueLines(rework.id).then(setIssueLines).catch((err) => setIssueError(formatApiError(err)));
  }, [mode, rework.id]);
  const label = { transition: 'Update job card', labour: 'Record labour', consumption: 'Post issued material consumption' }[mode];
  const statuses: Record<string, string[]> = { ASSIGNED: ['IN_PROGRESS','ON_HOLD','CANCELLED'],
    IN_PROGRESS: ['COMPLETED','ON_HOLD'], ON_HOLD: ['IN_PROGRESS','CANCELLED'] };
  return <section className="qc-panel"><div className="qc-row"><h2>{label} · {rework.job_card_number}</h2><button className="btn" onClick={close}>Close</button></div>
    {rework.instructions && <p>{rework.instructions}</p>}
    <form className="qc-form" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const value = (key: string) => String(form.get(key) || '').trim();
      const payload = mode === 'transition' ? { status: value('status'), reason: value('reason') } :
        mode === 'labour' ? { startTime: new Date(value('startTime')).toISOString(), endTime: new Date(value('endTime')).toISOString(),
          breakMinutes: Number(value('breakMinutes')), remarks: value('reason') } : { issueLineId: value('issueLineId'), quantity: value('quantity'), requestKey };
      void run(() => qualityApi[mode](rework.id, payload), `${label} saved`).then((ok) => { if (ok) close(); });
    }}>
      {mode === 'transition' && <label>Status<select name="status" required>{(statuses[rework.status] || []).filter((status) => status !== 'CANCELLED' || supervisor)
        .map((status) => <option key={status} value={status}>{qualityLabel(status)}</option>)}</select></label>}
      {mode === 'labour' && <div className="qc-fields"><label>Start time<input name="startTime" type="datetime-local" required /></label>
        <label>End time<input name="endTime" type="datetime-local" required /></label><label>Break minutes<input name="breakMinutes" type="number" min="0" defaultValue="0" /></label></div>}
      {mode !== 'consumption' && <label>Reason or completion remarks<textarea name="reason" required={mode === 'transition'} /></label>}
      {mode === 'consumption' && <>
        {issueError && <p role="alert">{issueError}</p>}
        <div className="qc-fields"><label>Posted WP3 issue line<select name="issueLineId" required value={issueId} onChange={(event) => setIssueId(event.target.value)}>
          <option value="">{!issueLines ? 'Loading issue lines…' : issueLines.length ? 'Select issued material' : 'No issued quantities are available'}</option>
          {issueLines?.map((line) => <option key={line.id} value={line.id}>{line.item_name} · {line.issue_number} · {line.available} available</option>)}
        </select></label>
        <label>Quantity<input name="quantity" type="number" min="0.0001" max={issueLines?.find(({ id }) => id === issueId)?.available} step="0.0001" required /></label></div>
      </>}
      <button className="btn btn-cyan" type="submit" disabled={busy || (mode === 'consumption' && !issueLines?.length)}>{label}</button>
    </form>
  </section>;
}
