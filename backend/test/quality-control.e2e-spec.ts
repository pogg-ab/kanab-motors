import { randomUUID } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { E2EHarness } from './e2e-helper';

describe('Package 5 quality gates (e2e)', () => {
  const app = new E2EHarness();
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const quality = '/production/quality';
  let admin: string;
  let inspector: string;
  let viewer: string;
  let employee: number;
  let item: string;
  let warehouse: number;
  let order: string;
  let unit: string;
  let firstCard: string;
  let nextCard: string;
  let firstOperation: string;
  let finalOperation: string;
  const vin = `WP5-VIN-${suffix}`;

  beforeAll(async () => {
    await app.init();
    const sql = app.dataSource;
    const [role] = await sql.query(`INSERT INTO role(role_name) VALUES($1) RETURNING role_id`, [`QUALITY_${suffix}`]);
    const jwt = app.app.get(JwtService);
    async function account(name: string, permissions: string[]) {
      const [account] = await sql.query(`INSERT INTO app_user(username,full_name,role_id,permissions) VALUES($1,$1,$2,$3) RETURNING user_id`,
        [`WP5_${name}_${suffix}`, role.role_id, permissions]);
      return { id: account.user_id, token: jwt.sign({ sub: account.user_id }) };
    }
    const supervisor = await account('MANAGER', ['ALL_PERMISSIONS']);
    admin = supervisor.token;
    const operator = await account('INSPECTOR', ['QUALITY_INSPECT']);
    employee = operator.id;
    inspector = operator.token;
    viewer = (await account('VIEWER', ['QUALITY_VIEW'])).token;
    const [category] = await sql.query(`INSERT INTO product_category(category_name) VALUES($1) RETURNING category_id`, [`WP5-${suffix}`]);
    const [uom] = await sql.query(`INSERT INTO unit_of_measure(uom_name) VALUES($1) RETURNING uom_id`, [`WP5-${suffix}`]);
    const [product] = await sql.query(`INSERT INTO product_item(item_code,item_name,category_id,uom_id,selling_price)
      VALUES($1,$1,$2,$3,1) RETURNING item_id`, [`WP5-${suffix}`, category.category_id, uom.uom_id]);
    item = product.item_id;
    const [location] = await sql.query(`INSERT INTO warehouse(warehouse_name,warehouse_classification) VALUES($1,'PRODUCTION') RETURNING warehouse_id`, [`WP5-${suffix}`]);
    warehouse = location.warehouse_id;
    const [bom] = await sql.query(`INSERT INTO bom(bom_code,item_id,created_by) VALUES($1,$2,$3) RETURNING bom_id`, [`WP5-${suffix}`, item, supervisor.id]);
    const [productionOrder] = await sql.query(`INSERT INTO production_order(order_number,item_id,bom_id,bom_version,planned_quantity,
      planned_start_date,planned_completion_date,warehouse_id,status,created_by) VALUES($1,$2,$3,'1.0',1,CURRENT_DATE,CURRENT_DATE,$4,'APPROVED',$5) RETURNING order_id`,
      [`WP5-${suffix}`, item, bom.bom_id, warehouse, supervisor.id]);
    order = productionOrder.order_id;
    const [productionUnit] = await sql.query(`INSERT INTO production_unit(unit_code,order_id,item_id,vin_number,status)
      VALUES($1,$2,$3,$4,'VIN_ASSIGNED') RETURNING production_unit_id`, [`WP5-${suffix}`, order, item, vin]);
    unit = productionUnit.production_unit_id;
    const [stage] = await sql.query(`INSERT INTO assembly_stage(stage_code,stage_name,sequence_no,item_id,created_by)
      VALUES($1,$1,10,$2,$3) RETURNING stage_id`, [`WP5-${suffix}`, item, supervisor.id]);
    const operations = await sql.query(`INSERT INTO assembly_operation_template(item_id,operation_code,operation_name,sequence_no,stage_id,created_by)
      VALUES($1,$2,'Install brakes',10,$4,$5),($1,$3,'Close assembly',20,$4,$5) RETURNING template_id,sequence_no,operation_code,operation_name`,
      [item, `WP5-A-${suffix}`, `WP5-B-${suffix}`, stage.stage_id, supervisor.id]);
    const cards = [];
    for (const operation of operations) {
      const [card] = await sql.query(`INSERT INTO job_card(job_card_number,order_id,production_unit_id,template_id,operation_code,
        operation_name,sequence_no,stage_id,created_by) VALUES($1,$2,$3,$4,$1,$5,$6,$7,$8) RETURNING job_card_id`,
        [operation.operation_code, order, unit, operation.template_id, operation.operation_name, operation.sequence_no, stage.stage_id, supervisor.id]);
      cards.push(card.job_card_id);
    }
    [firstCard, nextCard] = cards;
    firstOperation = operations[0].template_id;
    finalOperation = operations[1].template_id;
  });

  afterAll(async () => { await app.close(); });

  async function write(path: string, body: object, token = admin, method = 'POST', expected = method === 'POST' ? 201 : 200) {
    const response = await app.request(path, { token, method, body });
    if (response.status !== expected) throw new Error(`${method} ${path}: expected ${expected}, got ${response.status} ${response.text}`);
    return response.body;
  }

  function transition(card: string, status: string, expected = 200) {
    return write(`/production/assembly/job-cards/${card}/transition`, { status }, admin, 'PATCH', expected);
  }

  it('pins versions and enforces a critical hold through failed and successful re-inspections', async () => {
    const checkpoint = { code: `BRAKES_${suffix}`, name: 'Brake check', itemId: item, templateId: firstOperation,
      inspectionType: 'IN_PROCESS', mandatory: true, safetyCritical: true, samplePercent: 100, sequence: 10,
      criteria: [{ code: 'BRAKES', description: 'Brake lever operates', responseType: 'PASS_FAIL', mandatory: true,
        evidenceRequired: false, category: 'BRAKES_SUSPENSION', severity: 'CRITICAL' }] };
    const config = await write(`${quality}/checkpoints`, checkpoint);
    await write(`${quality}/checkpoints`, { ...checkpoint, code: `TRIM_${suffix}`, name: 'Final trim check', templateId: finalOperation,
      inspectionType: 'FINAL_ASSEMBLY', safetyCritical: false, sequence: 20,
      criteria: [{ ...checkpoint.criteria[0], code: 'TRIM', category: 'APPEARANCE', severity: 'MINOR', evidenceRequired: true, allowDisposition: true }] });
    await app.dataSource.query(`UPDATE production_order SET status='RELEASED' WHERE order_id=$1`, [order]);
    await write(`${quality}/checkpoints/${config.id}/versions`, { ...checkpoint, name: 'Updated brake check' });
    await transition(nextCard, 'IN_PROGRESS', 400);
    await transition(firstCard, 'IN_PROGRESS');
    await transition(firstCard, 'COMPLETED');
    const queue = await app.request<any[]>(`${quality}/inspections`, { token: viewer });
    expect(queue.status).toBe(200);
    const [initial] = queue.body.filter((inspection) => inspection.unit_id === unit);
    expect(initial.version).toBe(1);
    const original = await app.request(`${quality}/inspections/${initial.id}`, { token: viewer });
    expect(original.body.name).toBe('Brake check');
    await write(`${quality}/inspections/${initial.id}/submit`, { responses: [] }, inspector, 'POST', 400);
    const fail = { responses: [{ code: 'BRAKES', value: 'FAIL', notes: 'Lever binds' }] };
    await write(`${quality}/inspections/${initial.id}/submit`, fail, viewer, 'POST', 403);
    const concurrent = await Promise.all([
      write(`${quality}/inspections/${initial.id}/submit`, fail, inspector),
      write(`${quality}/inspections/${initial.id}/submit`, fail, inspector),
    ]);
    expect(concurrent.map(({ outcome }) => outcome)).toEqual(['FAIL','FAIL']);
    const defects = await app.request<any[]>(`${quality}/defects`, { token: viewer });
    const unitDefects = defects.body.filter((defect) => defect.unit_id === unit);
    expect(unitDefects).toHaveLength(1);
    const [defect] = unitDefects;
    expect(defect.blocking).toBe(true);
    await write(`${quality}/defects/${defect.id}/disposition`, { reason: 'Requested waiver', conditions: 'This VIN' }, admin, 'POST', 400);
    await transition(nextCard, 'IN_PROGRESS', 400);
    await write(`/production/orders/${order}/complete-units`, { productionUnitIds: [unit] }, admin, 'POST', 400);
    await expect(app.dataSource.query(`INSERT INTO production_receipt(item_id,chassis_number,engine_number,warehouse_id,assembled_at)
      VALUES($1,$2,$3,$4,CURRENT_DATE)`, [item, vin, `ENG-${suffix}`, warehouse])).rejects.toThrow('Quality hold');
    const [issue] = await app.dataSource.query(`INSERT INTO material_issue(issue_number,order_id,source_warehouse_id,issued_by)
      VALUES ($1,$2,$3,$4) RETURNING issue_id`, [`WP5-${suffix}`,order,warehouse,employee]);
    const [line] = await app.dataSource.query(`INSERT INTO material_issue_line(issue_id,component_item_id,issued_quantity)
      VALUES ($1,$2,2) RETURNING issue_line_id`, [issue.issue_id,item]);
    for (const result of ['FAIL', 'PASS']) {
      await write(`${quality}/defects/${defect.id}/action`, { instructions: 'Correct brake lever', employeeId: employee, dueDate: '2030-01-01', priority: 'URGENT' });
      const rework = await write(`${quality}/defects/${defect.id}/rework`, { instructions: 'Align lever' });
      await write(`${quality}/rework/${rework.id}/status`, { status: 'IN_PROGRESS' }, admin, 'PATCH');
      if (result === 'FAIL') {
        const usage = { issueLineId: line.issue_line_id, quantity: '1', requestKey: 'same-request' };
        const entries = await Promise.all([write(`${quality}/rework/${rework.id}/consumption`, usage), write(`${quality}/rework/${rework.id}/consumption`, usage)]);
        expect(entries[0].consumptionId).toBe(entries[1].consumptionId);
        await write(`${quality}/rework/${rework.id}/labour`, { startTime: '2030-01-01T10:00:00Z', endTime: '2030-01-01T11:00:00Z' });
      }
      await write(`${quality}/rework/${rework.id}/status`, { status: 'COMPLETED', reason: 'Lever alignment corrected' }, admin, 'PATCH');
      await transition(nextCard, 'IN_PROGRESS', 400);
      const rows = await app.request<any[]>(`${quality}/inspections`, { token: inspector });
      const attempt = rows.body.find(({ rework_id }) => rework_id === rework.id);
      expect(attempt.version).toBe(1);
      await write(`${quality}/inspections/${attempt.id}/submit`, { responses: [{ code: 'BRAKES', value: result }] }, inspector);
    }
    await transition(nextCard, 'IN_PROGRESS');
    await transition(nextCard, 'COMPLETED');
    const finalQueue = await app.request<any[]>(`${quality}/inspections`, { token: inspector });
    const finalCheck = finalQueue.body.find((inspection) => inspection.unit_id === unit && inspection.code === `TRIM_${suffix}`);
    await write(`${quality}/inspections/${finalCheck.id}/submit`, { responses: [{ code: 'TRIM', value: 'FAIL' }] }, inspector, 'POST', 400);
    const data = new FormData();
    data.append('file', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aW1sAAAAASUVORK5CYII=', 'base64')],
      { type: 'image/png' }), 'trim.png');
    const upload = await app.request(`${quality}/inspections/${finalCheck.id}/evidence`, { token: inspector, method: 'POST', formData: data });
    expect(upload.status).toBe(201);
    await write(`${quality}/inspections/${finalCheck.id}/submit`, { responses: [{ code: 'TRIM', value: 'FAIL', evidence: [upload.body.id] }] }, inspector);
    const register = await app.request<any[]>(`${quality}/defects`, { token: viewer });
    const trim = register.body.find((row) => row.inspection_id === finalCheck.id);
    expect(trim.disposition_allowed).toBe(true);
    const approval = { reason: 'Cosmetic mark within accepted tolerance', conditions: 'This VIN and this cosmetic mark only' };
    const releases = await Promise.all([admin, admin].map((token) => app.request(`${quality}/defects/${trim.id}/disposition`,
      { token, method: 'POST', body: approval })));
    expect(releases.map(({ status }) => status).sort()).toEqual([201, 409]);
    const history = await app.request(`${quality}/history/${vin}`, { token: viewer });
    if (history.status !== 200) throw new Error(history.text);
    expect(history.body.unit.status).toBe('COMPLETED');
    expect(history.body.inspections.map(({ outcome }) => outcome)).toEqual(['FAIL', 'FAIL', 'PASS', 'FAIL']);
    expect(history.body.blockers).toEqual([]);
    expect(history.body.events.filter(({ event }) => event === 'CONDITIONAL_DISPOSITION_APPROVED')).toHaveLength(1);
    expect(history.body.events.filter(({ event }) => event === 'QUALITY_HOLD_RELEASED')).toHaveLength(2);
    expect(history.body.rework[0].consumption).toHaveLength(1);
    expect(history.body.rework[0].labour).toHaveLength(1);
    await write(`${quality}/defects/${defect.id}/reopen`, { reason: 'Repeated failure observed before receipt' });
    const reopened = await app.request(`${quality}/history/${vin}`, { token: viewer });
    expect(reopened.body.unit.status).toBe('IN_PRODUCTION');
    expect(reopened.body.blockers).toHaveLength(1);
    expect((await app.request(`${quality}/dashboard`, { token: viewer })).status).toBe(200);
    expect((await app.request(`${quality}/catalog`, { token: admin })).status).toBe(200);
  });
});
