import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { qualityApi, qualityLabel } from '../../api/quality';
import type { Catalog, Category, Checkpoint, Criterion, Option } from '../../api/quality';

const blankCriterion = (): Criterion => ({ code: '', description: '', section: '', instructions: '', responseType: 'PASS_FAIL',
  mandatory: true, evidenceRequired: false, category: 'MECHANICAL', severity: 'MAJOR' });

const blankCheckpoint = (): Checkpoint => ({ id: '', code: '', name: '', active: true, version: 0, item_id: null, stage_id: null,
  template_id: null, inspection_type: 'IN_PROCESS', mandatory: true, safety_critical: false, sample_percent: 100,
  sequence: 10, responsible_role_id: null, criteria: [blankCriterion()] });

export function QualityOptions({ options, empty }: { options: Option[]; empty: string }) {
  return <><option value="">{empty}</option>{options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</>;
}

export function CategoryForm({ catalog, busy, run }: { catalog: Catalog; busy: boolean; run: (work: () => Promise<unknown>, message: string) => Promise<boolean> }) {
  const [category, setCategory] = useState<Category>({ code: '', name: '', active: true });
  return <details className="qc-panel">
    <summary>Defect categories</summary>
    <form className="qc-form" onSubmit={(event) => { event.preventDefault(); void run(() => qualityApi.saveCategory(category), 'Defect category saved'); }}>
      <div className="qc-fields">
        <label>Existing category<select value={catalog.categories.some(({ code }) => code === category.code) ? category.code : ''}
          onChange={(event) => setCategory(catalog.categories.find(({ code }) => code === event.target.value) || { code: '', name: '', active: true })}>
          <option value="">New category</option>{catalog.categories.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </select></label>
        <label>Code<input required value={category.code} pattern="[A-Z][A-Z0-9_\-]{0,49}" onChange={(event) => setCategory({ ...category, code: event.target.value.toUpperCase() })} /></label>
        <label>Name<input required value={category.name} onChange={(event) => setCategory({ ...category, name: event.target.value })} /></label>
        <label className="qc-check"><input type="checkbox" checked={category.active} onChange={(event) => setCategory({ ...category, active: event.target.checked })} /> Active</label>
      </div>
      <button type="submit" className="btn btn-cyan" disabled={busy}>Save category</button>
    </form>
  </details>;
}

export function QualityConfiguration({ catalog, busy, run }: { catalog: Catalog; busy: boolean; run: (work: () => Promise<unknown>, message: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState<Checkpoint | null>(null);
  function update(fields: Partial<Checkpoint>) { setDraft((current) => current && { ...current, ...fields }); }
  function updateCriterion(index: number, fields: Partial<Criterion>) {
    setDraft((current) => current && { ...current, criteria: current.criteria.map((criterion, i) => i === index ? { ...criterion, ...fields } : criterion) });
  }
  async function save() {
    if (!draft) return;
    const payload = {
      code: draft.code, name: draft.name, itemId: draft.item_id, stageId: draft.stage_id, templateId: draft.template_id,
      inspectionType: draft.inspection_type, mandatory: draft.mandatory, safetyCritical: draft.safety_critical,
      samplePercent: draft.sample_percent, sequence: draft.sequence, responsibleRoleId: draft.responsible_role_id,
      criteria: draft.criteria,
    };
    if (await run(() => qualityApi.saveCheckpoint(payload, draft.id || undefined), 'Checkpoint version saved')) setDraft(null);
  }
  return <>
    <section className="qc-panel">
      <div className="qc-row"><h2>Checkpoints</h2><button className="btn btn-cyan" onClick={() => setDraft(blankCheckpoint())}><Plus size={16} /> New checkpoint</button></div>
      <div className="qc-scroll"><table>
        <thead><tr><th>Checkpoint</th><th>Scope</th><th>Version</th><th>Sampling</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{catalog.checkpoints.map((checkpoint) => <tr key={checkpoint.id}>
          <td><strong>{checkpoint.name}</strong><small>{checkpoint.code}</small></td>
          <td>{catalog.items.find(({ id }) => id === checkpoint.item_id)?.name || 'All models'}<small>{qualityLabel(checkpoint.inspection_type)}</small></td>
          <td>{checkpoint.version}</td><td>{checkpoint.sample_percent}%</td><td>{checkpoint.active ? 'Active' : 'Inactive'}</td>
          <td><div className="qc-actions"><button className="btn" onClick={() => setDraft(checkpoint)}>New version</button>
            <button className="btn" disabled={busy} onClick={() => void run(() => qualityApi.active(checkpoint.id, !checkpoint.active), 'Checkpoint status updated')}>
              {checkpoint.active ? 'Deactivate' : 'Activate'}</button></div></td>
        </tr>)}</tbody>
      </table></div>
      {!catalog.checkpoints.length && <p className="qc-muted">No checkpoints configured.</p>}
    </section>
    {draft && <section className="qc-panel">
      <div className="qc-row"><h2>{draft.id ? `${draft.code} · Version ${draft.version + 1}` : 'New checkpoint'}</h2>
        <button className="btn" aria-label="Close checkpoint editor" onClick={() => setDraft(null)}><X size={16} /></button></div>
      <form className="qc-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <div className="qc-fields">
          <label>Checkpoint code<input required disabled={!!draft.id} pattern="[A-Z][A-Z0-9_\-]{0,49}" value={draft.code} onChange={(e) => update({ code: e.target.value.toUpperCase() })} /></label>
          <label>Checkpoint name<input required maxLength={150} value={draft.name} onChange={(e) => update({ name: e.target.value })} /></label>
          <label>Vehicle model or variant<select value={draft.item_id || ''} onChange={(e) => update({ item_id: e.target.value || null, stage_id: null, template_id: null })}>
            <QualityOptions options={catalog.items} empty="All models" /></select></label>
          <label>Assembly stage<select value={draft.stage_id || ''} onChange={(e) => update({ stage_id: e.target.value || null, template_id: null })}>
            <QualityOptions options={catalog.stages.filter((stage) => !draft.item_id || !stage.item_id || stage.item_id === draft.item_id)} empty="Any stage" /></select></label>
          <label>Operation<select value={draft.template_id || ''} onChange={(e) => update({ template_id: e.target.value || null })}>
            <QualityOptions options={catalog.operations.filter((op) => (!draft.stage_id || op.stage_id === draft.stage_id) && (!draft.item_id || !op.item_id || op.item_id === draft.item_id))} empty="Any operation" /></select></label>
          <label>Inspection type<select value={draft.inspection_type} onChange={(e) => update({ inspection_type: e.target.value })}>
            <option value="IN_PROCESS">In-process</option><option value="STAGE_COMPLETION">Stage completion</option><option value="FINAL_ASSEMBLY">Final assembly</option></select></label>
          <label>Sampling (%)<input type="number" min="1" max="100" required value={draft.sample_percent} disabled={draft.safety_critical} onChange={(e) => update({ sample_percent: Number(e.target.value) })} /></label>
          <label>Inspection sequence<input type="number" min="1" max="10000" required value={draft.sequence} onChange={(e) => update({ sequence: Number(e.target.value) })} /></label>
          <label>Responsible role<select value={draft.responsible_role_id ?? ''} onChange={(e) => update({ responsible_role_id: e.target.value ? Number(e.target.value) : null })}>
            <QualityOptions options={catalog.roles} empty="Any authorized inspector" /></select></label>
          <label className="qc-check"><input type="checkbox" checked={draft.mandatory} disabled={draft.safety_critical} onChange={(e) => update({ mandatory: e.target.checked })} /> Mandatory</label>
          <label className="qc-check"><input type="checkbox" checked={draft.safety_critical} onChange={(e) => update(e.target.checked ? { safety_critical: true, mandatory: true, sample_percent: 100,
            criteria: draft.criteria.map((item) => ({ ...item, mandatory: true, allowDisposition: false, allowNotApplicable: false })) } : { safety_critical: false })} /> Safety-critical</label>
        </div>
        <div className="qc-row"><h3>Inspection criteria</h3><button type="button" className="btn" onClick={() => update({ criteria: [...draft.criteria, blankCriterion()] })}><Plus size={16} /> Add criterion</button></div>
        {draft.criteria.map((criterion, index) => <fieldset key={index}>
          <legend>Criterion {index + 1}</legend>
          <div className="qc-fields">
            <label>Code<input required pattern="[A-Z][A-Z0-9_\-]{0,49}" value={criterion.code} onChange={(e) => updateCriterion(index, { code: e.target.value.toUpperCase() })} /></label>
            <label>Description<input required value={criterion.description} onChange={(e) => updateCriterion(index, { description: e.target.value })} /></label>
            <label>Section<input value={criterion.section || ''} onChange={(e) => updateCriterion(index, { section: e.target.value })} /></label>
            <label>Instructions<input value={criterion.instructions || ''} onChange={(e) => updateCriterion(index, { instructions: e.target.value })} /></label>
            <label>Response type<select value={criterion.responseType} onChange={(e) => updateCriterion(index, { responseType: e.target.value as Criterion['responseType'], expected: undefined, minimum: undefined, maximum: undefined, options: undefined })}>
              {['PASS_FAIL', 'YES_NO', 'NUMBER', 'MEASUREMENT', 'DROPDOWN', 'TEXT', 'SERIAL'].map((value) => <option key={value} value={value}>{qualityLabel(value)}</option>)}
            </select></label>
            {['NUMBER', 'MEASUREMENT'].includes(criterion.responseType) && <>
              <label>Minimum<input type="number" step="any" value={criterion.minimum ?? ''} onChange={(e) => updateCriterion(index, { minimum: e.target.value === '' ? undefined : e.target.valueAsNumber })} /></label>
              <label>Maximum<input type="number" step="any" value={criterion.maximum ?? ''} onChange={(e) => updateCriterion(index, { maximum: e.target.value === '' ? undefined : e.target.valueAsNumber })} /></label>
              <label>Unit of measure<input value={criterion.unit || ''} onChange={(e) => updateCriterion(index, { unit: e.target.value })} /></label>
            </>}
            {criterion.responseType === 'DROPDOWN' && <label>Choices (comma separated)<input required value={criterion.options?.join(',') || ''}
              onChange={(e) => updateCriterion(index, { options: e.target.value.split(',').map((choice) => choice.trimStart()) })} /></label>}
            {['DROPDOWN', 'TEXT'].includes(criterion.responseType) && <label>Expected answer<input required={criterion.responseType === 'DROPDOWN'} value={criterion.expected || ''}
              onChange={(e) => updateCriterion(index, { expected: e.target.value || undefined })} /></label>}
            <label>Defect category<select value={criterion.category} onChange={(e) => updateCriterion(index, { category: e.target.value })}>
              {catalog.categories.filter(({ active, code }) => active || code === criterion.category).map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
            </select></label>
            <label>Severity<select value={criterion.severity} onChange={(e) => updateCriterion(index, e.target.value === 'CRITICAL' ?
              { severity: 'CRITICAL', mandatory: true, allowDisposition: false, allowNotApplicable: false } : { severity: e.target.value as Criterion['severity'] })}>
              {['CRITICAL', 'MAJOR', 'MINOR', 'OBSERVATION'].map((value) => <option key={value} value={value}>{qualityLabel(value)}</option>)}
            </select></label>
          </div>
          <div className="qc-actions">{([
            ['mandatory', 'Mandatory'], ['evidenceRequired', 'Evidence required'], ['requiresVerification', 'Re-inspection required'],
            ['allowNotApplicable', 'Allow not applicable'], ['allowDisposition', 'Allow conditional disposition'],
          ] as const).map(([key, label]) => <label key={key} className="qc-check"><input type="checkbox" checked={!!criterion[key]}
            disabled={(draft.safety_critical || criterion.severity === 'CRITICAL') && ['mandatory', 'allowDisposition', 'allowNotApplicable'].includes(key)}
            onChange={(e) => updateCriterion(index, { [key]: e.target.checked })} /> {label}</label>)}</div>
          {draft.criteria.length > 1 && <button type="button" className="btn" onClick={() => update({ criteria: draft.criteria.filter((_, i) => i !== index) })}>Remove criterion</button>}
        </fieldset>)}
        <button type="submit" className="btn btn-cyan" disabled={busy}>Save version</button>
      </form>
    </section>}
    <CategoryForm catalog={catalog} busy={busy} run={run} />
  </>;
}
