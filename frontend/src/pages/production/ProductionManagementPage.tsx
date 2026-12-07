import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  GitBranch,
  ClipboardList,
  Wrench,
  Plus,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  GitCompare,
  Copy,
  Eye,
  X,
  Edit3,
  History,
  AlertTriangle,
  Paperclip,
} from 'lucide-react';
import { api, ProductItem } from '../../api/client';
import { formatApiError } from '../../utils/error';
import { EntityAttachmentsModal } from '../../components/EntityAttachmentsModal';
import { ProductionOrderDetailModal } from './ProductionOrderDetailModal';

type TabKey = 'dashboard' | 'plans' | 'boms' | 'orders' | 'templates';

export const ProductionManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [calendarLines, setCalendarLines] = useState<any[]>([]);
  const [showCalendarView, setShowCalendarView] = useState(false);
  const [boms, setBoms] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);

  const [orderFilters, setOrderFilters] = useState({
    status: 'ALL',
    itemId: '',
    planId: '',
    warehouseId: '',
    startDate: '',
    endDate: '',
  });
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Plan Create/Edit + Revision + Availability + Attachments
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingPlanStatus, setEditingPlanStatus] = useState<string>('DRAFT');
  const [planForm, setPlanForm] = useState({
    planName: '',
    description: '',
    remarks: '',
    changeSummary: '',
    planningPeriod: new Date().toISOString().slice(0, 7),
    plannedStartDate: new Date().toISOString().slice(0, 10),
    plannedCompletionDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    warehouseId: '',
    priority: 'NORMAL',
    lines: [
      {
        itemId: '',
        bomId: '',
        plannedQuantity: 10,
        plannedStartDate: new Date().toISOString().slice(0, 10),
        plannedCompletionDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        productionLine: 'Line A',
      },
    ],
  });
  const [planRevisionsModal, setPlanRevisionsModal] = useState<any>(null);
  const [planAvailModal, setPlanAvailModal] = useState<any>(null);
  const [planAttachmentTarget, setPlanAttachmentTarget] = useState<{ id: string; number: string } | null>(null);

  // BOM Create/Edit/View/Compare
  const [showBomModal, setShowBomModal] = useState(false);
  const [editingBomId, setEditingBomId] = useState<string | null>(null);
  const [bomForm, setBomForm] = useState({
    itemId: '',
    version: '1.0',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: '',
    notes: '',
    lines: [
      {
        componentItemId: '',
        requiredQuantity: 1,
        specification: '',
        applicableVariant: '',
        wastagePercent: 0,
        isOptional: false,
        isCritical: true,
        isSerialized: false,
        serialType: '',
      },
    ],
  });
  const [viewingBom, setViewingBom] = useState<any>(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareIds, setCompareIds] = useState({ bomIdA: '', bomIdB: '' });
  const [compareResult, setCompareResult] = useState<any>(null);

  // Create Direct Order Modal
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    itemId: '',
    bomId: '',
    plannedQuantity: 10,
    plannedStartDate: new Date().toISOString().slice(0, 10),
    plannedCompletionDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    warehouseId: '',
    productionLine: 'Line A',
    priority: 'NORMAL',
    remarks: '',
    isPlanException: false,
    planExceptionReason: '',
  });

  // Create Operation Template Modal
  const [showTplModal, setShowTplModal] = useState(false);
  const [tplForm, setTplForm] = useState({
    itemId: '',
    operationCode: '',
    operationName: '',
    sequenceNo: 10,
    expectedDurationMinutes: 30,
    workstation: 'Station 1',
    responsibleDepartment: 'Assembly',
    isMandatory: true,
    isQualityCheckpoint: false,
    trackingMode: 'UNIT',
  });

  const loadAll = async () => {
    setLoading(true);
    setErr(null);
    try {
      const [dash, pl, cal, bm, ord, tpl, prods, whs] = await Promise.all([
        api.getProductionDashboard(),
        api.getProductionPlans(),
        api.getProductionPlanCalendar(),
        api.getProductionBoms(),
        api.getProductionOrders({
          status: orderFilters.status,
          itemId: orderFilters.itemId || undefined,
          planId: orderFilters.planId || undefined,
          warehouseId: orderFilters.warehouseId ? Number(orderFilters.warehouseId) : undefined,
          startDate: orderFilters.startDate || undefined,
          endDate: orderFilters.endDate || undefined,
        }),
        api.getOperationTemplates(),
        api.getItems({ limit: 500 }),
        api.getCkdSkdWarehouses(),
      ]);
      setDashboard(dash);
      setPlans(pl);
      setCalendarLines(cal);
      setBoms(bm);
      setOrders(ord);
      setTemplates(tpl);
      setProducts((prods as any)?.items || []);
      setWarehouses(whs);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [
    orderFilters.status,
    orderFilters.itemId,
    orderFilters.planId,
    orderFilters.warehouseId,
    orderFilters.startDate,
    orderFilters.endDate,
  ]);

  const vehicleProducts = products.filter((p: any) => (p.itemType || 'VEHICLE') === 'VEHICLE' && p.isActive);
  const componentProducts = products.filter((p: any) => p.isActive && p.usageType !== 'SALES_ONLY');
  const approvedBoms = boms.filter((b) => ['APPROVED', 'ACTIVE'].includes(b.status));

  const runAction = async (fn: () => Promise<any>, successText: string) => {
    setErr(null);
    setMsg(null);
    try {
      await fn();
      setMsg(successText);
      await loadAll();
    } catch (e) {
      setErr(formatApiError(e));
    }
  };

  const openNewPlanModal = () => {
    setEditingPlanId(null);
    setEditingPlanStatus('DRAFT');
    setPlanForm({
      planName: '',
      description: '',
      remarks: '',
      changeSummary: '',
      planningPeriod: new Date().toISOString().slice(0, 7),
      plannedStartDate: new Date().toISOString().slice(0, 10),
      plannedCompletionDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      warehouseId: '',
      priority: 'NORMAL',
      lines: [
        {
          itemId: '',
          bomId: '',
          plannedQuantity: 10,
          plannedStartDate: new Date().toISOString().slice(0, 10),
          plannedCompletionDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
          productionLine: 'Line A',
        },
      ],
    });
    setShowPlanModal(true);
  };

  const openEditPlanModal = (p: any) => {
    setEditingPlanId(p.planId);
    setEditingPlanStatus(p.status);
    setPlanForm({
      planName: p.planName || '',
      description: p.description || '',
      remarks: p.remarks || '',
      changeSummary: '',
      planningPeriod: p.planningPeriod || '',
      plannedStartDate: p.plannedStartDate || '',
      plannedCompletionDate: p.plannedCompletionDate || '',
      warehouseId: String(p.warehouseId || ''),
      priority: p.priority || 'NORMAL',
      lines: (p.lines || []).map((l: any) => ({
        itemId: String(l.itemId),
        bomId: String(l.bomId),
        plannedQuantity: Number(l.plannedQuantity),
        plannedStartDate: l.plannedStartDate,
        plannedCompletionDate: l.plannedCompletionDate,
        productionLine: l.productionLine || 'Line A',
      })),
    });
    setShowPlanModal(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      planName: planForm.planName,
      description: planForm.description || undefined,
      remarks: planForm.remarks || undefined,
      planningPeriod: planForm.planningPeriod,
      plannedStartDate: planForm.plannedStartDate,
      plannedCompletionDate: planForm.plannedCompletionDate,
      warehouseId: Number(planForm.warehouseId),
      priority: planForm.priority,
      lines: planForm.lines.map((l) => ({
        ...l,
        plannedQuantity: Number(l.plannedQuantity),
      })),
    };
    if (editingPlanId) {
      if (['APPROVED', 'IN_PROGRESS'].includes(editingPlanStatus)) {
        payload.changeSummary = planForm.changeSummary || 'Plan revised';
        // Avoid replacing lines if orders already exist; only send lines if untouched or DRAFT
        const existingPlan = plans.find((x) => x.planId === editingPlanId);
        const hasOrders = (existingPlan?.lines || []).some((l: any) => Number(l.orderedQuantity || 0) > 0);
        if (hasOrders) delete payload.lines;
      }
      await runAction(async () => {
        await api.updateProductionPlan(editingPlanId, payload);
        setShowPlanModal(false);
      }, 'Production plan updated');
    } else {
      await runAction(async () => {
        await api.createProductionPlan(payload);
        setShowPlanModal(false);
      }, 'Production plan created');
    }
  };

  const openNewBomModal = () => {
    setEditingBomId(null);
    setBomForm({
      itemId: '',
      version: '1.0',
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      notes: '',
      lines: [
        {
          componentItemId: '',
          requiredQuantity: 1,
          specification: '',
          applicableVariant: '',
          wastagePercent: 0,
          isOptional: false,
          isCritical: true,
          isSerialized: false,
          serialType: '',
        },
      ],
    });
    setShowBomModal(true);
  };

  const openEditBomModal = (b: any) => {
    setEditingBomId(b.bomId);
    setBomForm({
      itemId: String(b.itemId),
      version: b.version || '1.0',
      effectiveFrom: b.effectiveFrom || '',
      effectiveTo: b.effectiveTo || '',
      notes: b.notes || '',
      lines: (b.lines || []).map((l: any) => ({
        componentItemId: String(l.componentItemId),
        requiredQuantity: Number(l.requiredQuantity),
        specification: l.specification || '',
        applicableVariant: l.applicableVariant || '',
        wastagePercent: Number(l.wastagePercent || 0),
        isOptional: Boolean(l.isOptional),
        isCritical: Boolean(l.isCritical),
        isSerialized: Boolean(l.isSerialized),
        serialType: l.serialType || '',
      })),
    });
    setShowBomModal(true);
  };

  const handleSaveBom = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...bomForm,
      effectiveFrom: bomForm.effectiveFrom || undefined,
      effectiveTo: bomForm.effectiveTo || undefined,
      notes: bomForm.notes || undefined,
      lines: bomForm.lines.map((l) => ({
        ...l,
        requiredQuantity: Number(l.requiredQuantity),
        wastagePercent: Number(l.wastagePercent || 0),
        serialType: l.isSerialized ? l.serialType || 'BATTERY' : undefined,
      })),
    };
    if (editingBomId) {
      await runAction(async () => {
        await api.updateProductionBom(editingBomId, payload);
        setShowBomModal(false);
      }, 'Draft BOM updated');
    } else {
      await runAction(async () => {
        await api.createProductionBom(payload);
        setShowBomModal(false);
      }, 'Draft BOM created');
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      await api.createProductionOrder({
        ...orderForm,
        warehouseId: Number(orderForm.warehouseId),
        plannedQuantity: Number(orderForm.plannedQuantity),
      });
      setShowOrderModal(false);
    }, 'Production order created & BOM exploded');
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      await api.createOperationTemplate({
        ...tplForm,
        itemId: tplForm.itemId || undefined,
        sequenceNo: Number(tplForm.sequenceNo),
        expectedDurationMinutes: Number(tplForm.expectedDurationMinutes),
      });
      setShowTplModal(false);
    }, 'Operation template saved');
  };

  const handleCompareBoms = async () => {
    if (!compareIds.bomIdA || !compareIds.bomIdB) return;
    try {
      const res = await api.compareProductionBoms(compareIds.bomIdA, compareIds.bomIdB);
      setCompareResult(res);
    } catch (e) {
      setErr(formatApiError(e));
    }
  };

  return (
    <div style={{ padding: '1.5rem', maxWidth: '1440px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800 }}>
            Production Planning, BOM & Production Orders
          </h2>
          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Work Package 2 — Master planning, versioned BOM explosion, inventory reservation, VIN assignment & job cards
          </p>
        </div>
        <button className="btn btn-secondary" onClick={loadAll} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {err && <div className="alert alert-danger" style={{ marginBottom: '1rem' }}>{err}</div>}
      {msg && <div className="alert alert-success" style={{ marginBottom: '1rem' }}>{msg}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {[
          { id: 'dashboard', label: 'Production Dashboard', icon: LayoutDashboard },
          { id: 'plans', label: `Production Plans (${plans.length})`, icon: Calendar },
          { id: 'boms', label: `BOM Management (${boms.length})`, icon: GitBranch },
          { id: 'orders', label: `Production Orders (${orders.length})`, icon: ClipboardList },
          { id: 'templates', label: `Operation Templates (${templates.length})`, icon: Wrench },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`btn ${activeTab === t.id ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setActiveTab(t.id as TabKey)}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && dashboard && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            {[
              { label: 'Planned Production Qty', value: dashboard.plannedProductionQuantity, color: 'var(--accent-cyan)' },
              { label: 'Approved Orders', value: dashboard.approvedOrders, color: 'var(--accent-emerald)' },
              { label: 'Awaiting Materials', value: dashboard.awaitingMaterials, color: 'var(--accent-amber)' },
              { label: 'Ready for Release', value: dashboard.readyForRelease, color: 'var(--accent-cyan)' },
              { label: 'Orders In Production', value: dashboard.ordersInProduction, color: 'var(--accent-emerald)' },
              { label: 'Completed Units', value: dashboard.completedUnits, color: 'var(--accent-emerald)' },
              { label: 'Delayed Orders', value: dashboard.delayedProductionOrders, color: 'var(--accent-rose)' },
              { label: 'Approved Plans', value: `${dashboard.approvedPlans} / ${dashboard.totalPlans}`, color: 'var(--text-primary)' },
            ].map((kpi) => (
              <div key={kpi.label} className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{kpi.label}</div>
                <div style={{ fontSize: '1.65rem', fontWeight: 800, color: kpi.color, marginTop: '0.35rem' }}>{kpi.value}</div>
              </div>
            ))}
          </div>

          {dashboard.materialShortageSummary && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertTriangle size={18} color="var(--accent-amber)" /> Material Shortage Summary
                </h3>
                <span className="badge badge-amber">
                  {dashboard.materialShortageSummary.ordersWithShortages} orders with shortages ·{' '}
                  {dashboard.materialShortageSummary.totalShortageComponents} components
                </span>
              </div>
              {dashboard.materialShortageSummary.topShortages?.length > 0 ? (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Component Code</th>
                      <th>Component Name</th>
                      <th>Total Shortage Qty</th>
                      <th>Affected Orders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.materialShortageSummary.topShortages.map((s: any) => (
                      <tr key={s.componentCode}>
                        <td><strong>{s.componentCode}</strong></td>
                        <td>{s.componentName}</td>
                        <td style={{ color: 'var(--accent-rose)', fontWeight: 700 }}>{s.totalShortage}</td>
                        <td>{s.affectedOrders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  No material shortages across active/planned production orders.
                </div>
              )}
            </div>
          )}

          <div className="card" style={{ padding: '1rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-cyan" onClick={() => { setActiveTab('plans'); openNewPlanModal(); }}>
              <Plus size={15} /> New Production Plan
            </button>
            <button className="btn btn-secondary" onClick={() => { setActiveTab('boms'); openNewBomModal(); }}>
              <Plus size={15} /> New BOM Version
            </button>
            <button className="btn btn-secondary" onClick={() => { setActiveTab('orders'); setShowOrderModal(true); }}>
              <Plus size={15} /> New Production Order
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTION PLANS */}
      {activeTab === 'plans' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>Production Plans</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary" onClick={() => setShowCalendarView(!showCalendarView)}>
                <Calendar size={15} /> {showCalendarView ? 'List View' : 'Calendar / Timeline View'}
              </button>
              <button className="btn btn-cyan" onClick={openNewPlanModal}>
                <Plus size={15} /> Create Plan
              </button>
            </div>
          </div>

          {showCalendarView ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Start Date</th>
                  <th>Completion Date</th>
                  <th>Plan</th>
                  <th>Vehicle Model</th>
                  <th>BOM</th>
                  <th>Line</th>
                  <th>Planned Qty</th>
                  <th>Remaining</th>
                </tr>
              </thead>
              <tbody>
                {calendarLines.map((cl: any) => (
                  <tr key={cl.planLineId}>
                    <td>{cl.plannedStartDate}</td>
                    <td>{cl.plannedCompletionDate}</td>
                    <td><strong>{cl.planNumber}</strong> ({cl.planStatus})</td>
                    <td>{cl.itemCode} — {cl.itemName}</td>
                    <td>{cl.bomCode} v{cl.bomVersion}</td>
                    <td>{cl.productionLine || '—'}</td>
                    <td>{cl.plannedQuantity}</td>
                    <td>{cl.remainingQuantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {plans.map((p: any) => (
                <div key={p.planId} style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <strong>{p.planNumber}</strong> — {p.planName}{' '}
                      <span className="badge badge-cyan">{p.status}</span>{' '}
                      <span className="badge badge-secondary">Rev {p.revisionNumber}</span>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                        Period: {p.planningPeriod} | {p.plannedStartDate} → {p.plannedCompletionDate} | Warehouse: {p.warehouse?.warehouseName}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {!['COMPLETED', 'CANCELLED'].includes(p.status) && (
                        <button className="btn btn-secondary" onClick={() => openEditPlanModal(p)}>
                          <Edit3 size={14} /> {['APPROVED', 'IN_PROGRESS'].includes(p.status) ? 'Revise' : 'Edit'}
                        </button>
                      )}
                      <button
                        className="btn btn-secondary"
                        onClick={async () => {
                          try {
                            const full = await api.getProductionPlan(p.planId);
                            setPlanRevisionsModal(full);
                          } catch (e) { setErr(formatApiError(e)); }
                        }}
                      >
                        <History size={14} /> Revisions
                      </button>
                      <button
                        className="btn btn-secondary"
                        onClick={async () => {
                          try {
                            const avail = await api.getProductionPlanAvailability(p.planId);
                            setPlanAvailModal(avail);
                          } catch (e) { setErr(formatApiError(e)); }
                        }}
                      >
                        <AlertTriangle size={14} /> Material Check
                      </button>
                      <button
                        className="btn btn-secondary"
                        onClick={() => setPlanAttachmentTarget({ id: p.planId, number: p.planNumber })}
                      >
                        <Paperclip size={14} /> Files
                      </button>
                      {p.status === 'DRAFT' && (
                        <button className="btn btn-cyan" onClick={() => runAction(() => api.submitProductionPlan(p.planId), 'Plan submitted')}>
                          Submit
                        </button>
                      )}
                      {['DRAFT', 'SUBMITTED'].includes(p.status) && (
                        <button className="btn btn-emerald" onClick={() => runAction(() => api.approveProductionPlan(p.planId), 'Plan approved')}>
                          <CheckCircle2 size={14} /> Approve
                        </button>
                      )}
                      {!['COMPLETED', 'CANCELLED'].includes(p.status) && (
                        <button
                          className="btn btn-rose"
                          onClick={() => {
                            const r = window.prompt('Cancellation reason:');
                            if (r) runAction(() => api.cancelProductionPlan(p.planId, r), 'Plan cancelled');
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  <table className="data-table" style={{ marginTop: '0.75rem' }}>
                    <thead>
                      <tr>
                        <th>Vehicle Model</th>
                        <th>BOM</th>
                        <th>Planned Qty</th>
                        <th>Ordered Qty</th>
                        <th>Dates</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(p.lines || []).map((l: any) => {
                        const remaining = Math.max(0, Number(l.plannedQuantity) - Number(l.orderedQuantity || 0));
                        return (
                          <tr key={l.planLineId}>
                            <td>{l.item?.itemCode} — {l.item?.itemName}</td>
                            <td>{l.bom?.bomCode} (v{l.bom?.version})</td>
                            <td>{l.plannedQuantity}</td>
                            <td>{l.orderedQuantity || 0}</td>
                            <td>{l.plannedStartDate} → {l.plannedCompletionDate}</td>
                            <td>
                              {['APPROVED', 'IN_PROGRESS'].includes(p.status) && remaining > 0 && (
                                <button
                                  className="btn btn-cyan"
                                  style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
                                  onClick={() =>
                                    runAction(
                                      () => api.createOrderFromPlanLine(l.planLineId, remaining),
                                      `Production Order generated for ${remaining} units`,
                                    )
                                  }
                                >
                                  <ArrowRight size={13} /> Generate Order ({remaining})
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BOM MANAGEMENT */}
      {activeTab === 'boms' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>Bill of Materials (Versioned)</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary" onClick={() => setShowCompareModal(true)}>
                <GitCompare size={15} /> Compare Versions
              </button>
              <button className="btn btn-cyan" onClick={openNewBomModal}>
                <Plus size={15} /> Create BOM
              </button>
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>BOM Code</th>
                <th>Vehicle Model</th>
                <th>Version</th>
                <th>Status</th>
                <th>Components</th>
                <th>Effective</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {boms.map((b: any) => (
                <tr key={b.bomId}>
                  <td><strong>{b.bomCode}</strong></td>
                  <td>{b.item?.itemCode} — {b.item?.itemName}</td>
                  <td>v{b.version}</td>
                  <td>
                    <span className={`badge ${b.status === 'APPROVED' ? 'badge-emerald' : b.status === 'DRAFT' ? 'badge-amber' : 'badge-secondary'}`}>
                      {b.status}
                    </span>
                  </td>
                  <td>{b.lines?.length || 0} lines</td>
                  <td>{b.effectiveFrom || '—'}{b.effectiveTo ? ` → ${b.effectiveTo}` : ''}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-secondary"
                        onClick={async () => {
                          try {
                            setViewingBom(await api.getProductionBom(b.bomId));
                          } catch (e) { setErr(formatApiError(e)); }
                        }}
                      >
                        <Eye size={13} /> Lines
                      </button>
                      {b.status === 'DRAFT' && (
                        <>
                          <button className="btn btn-secondary" onClick={() => openEditBomModal(b)}>
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            className="btn btn-emerald"
                            onClick={() => runAction(() => api.approveProductionBom(b.bomId), `BOM ${b.bomCode} approved`)}
                          >
                            Approve
                          </button>
                        </>
                      )}
                      <button
                        className="btn btn-secondary"
                        onClick={() => {
                          const v = window.prompt('New version number (e.g. 2.0):', `${parseFloat(b.version || '1.0') + 1}.0`);
                          if (v) runAction(() => api.createNewBomVersion(b.bomId, v), `Cloned to v${v} (DRAFT)`);
                        }}
                      >
                        <Copy size={13} /> New Version
                      </button>
                      {b.status === 'APPROVED' && (
                        <button
                          className="btn btn-rose"
                          onClick={() => runAction(() => api.obsoleteProductionBom(b.bomId), `BOM ${b.bomCode} marked obsolete`)}
                        >
                          Obsolete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: PRODUCTION ORDERS */}
      {activeTab === 'orders' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0 }}>Production Orders</h3>
            <button className="btn btn-cyan" onClick={() => setShowOrderModal(true)}>
              <Plus size={15} /> New Production Order
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <select
              className="form-input"
              value={orderFilters.status}
              onChange={(e) => setOrderFilters({ ...orderFilters, status: e.target.value })}
              style={{ width: '175px' }}
            >
              <option value="ALL">All Statuses</option>
              {['DRAFT', 'PLANNED', 'SUBMITTED_FOR_APPROVAL', 'APPROVED', 'MATERIALS_RESERVED', 'RELEASED', 'IN_PRODUCTION', 'COMPLETED', 'CANCELLED'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              className="form-input"
              value={orderFilters.itemId}
              onChange={(e) => setOrderFilters({ ...orderFilters, itemId: e.target.value })}
              style={{ width: '185px' }}
            >
              <option value="">All Vehicle Models</option>
              {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
            </select>
            <select
              className="form-input"
              value={orderFilters.planId}
              onChange={(e) => setOrderFilters({ ...orderFilters, planId: e.target.value })}
              style={{ width: '175px' }}
            >
              <option value="">All Plans</option>
              {plans.map((p) => <option key={p.planId} value={p.planId}>{p.planNumber}</option>)}
            </select>
            <select
              className="form-input"
              value={orderFilters.warehouseId}
              onChange={(e) => setOrderFilters({ ...orderFilters, warehouseId: e.target.value })}
              style={{ width: '175px' }}
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
            </select>
            <input
              type="date"
              className="form-input"
              style={{ width: '145px' }}
              value={orderFilters.startDate}
              onChange={(e) => setOrderFilters({ ...orderFilters, startDate: e.target.value })}
              title="Planned Start From"
            />
            <input
              type="date"
              className="form-input"
              style={{ width: '145px' }}
              value={orderFilters.endDate}
              onChange={(e) => setOrderFilters({ ...orderFilters, endDate: e.target.value })}
              title="Planned Completion To"
            />
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Vehicle Model</th>
                <th>BOM</th>
                <th>Plan</th>
                <th>Qty (Done / Rel / Plan / Can)</th>
                <th>Planned vs Actual Dates</th>
                <th>Status</th>
                <th>Inspect</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o: any) => (
                <tr key={o.orderId}>
                  <td><strong>{o.orderNumber}</strong></td>
                  <td>{o.item?.itemCode} — {o.item?.itemName}</td>
                  <td>{o.bom?.bomCode} (v{o.bomVersion})</td>
                  <td>{o.plan?.planNumber || 'Direct'}</td>
                  <td>
                    <strong>{o.completedQuantity}</strong> / {o.releasedQuantity} / {o.plannedQuantity} / {o.cancelledQuantity}
                  </td>
                  <td style={{ fontSize: '0.78rem' }}>
                    <div>Plan: {o.plannedStartDate} → {o.plannedCompletionDate}</div>
                    <div>Act: {o.actualStartDate || '—'} → {o.actualCompletionDate || '—'}</div>
                  </td>
                  <td><span className="badge badge-cyan">{o.status}</span></td>
                  <td>
                    <button className="btn btn-secondary" onClick={() => setSelectedOrderId(o.orderId)}>
                      <Eye size={14} /> Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: OPERATION TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0 }}>Assembly Operation Templates</h3>
            <button className="btn btn-cyan" onClick={() => setShowTplModal(true)}>
              <Plus size={15} /> Add Operation Template
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Seq</th>
                <th>Code</th>
                <th>Operation Name</th>
                <th>Vehicle Model</th>
                <th>Workstation</th>
                <th>Duration (min)</th>
                <th>Tracking</th>
                <th>Flags</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((t: any) => (
                <tr key={t.templateId}>
                  <td>{t.sequenceNo}</td>
                  <td><strong>{t.operationCode}</strong></td>
                  <td>{t.operationName}</td>
                  <td>{t.item ? `${t.item.itemCode} — ${t.item.itemName}` : 'All Models (Default)'}</td>
                  <td>{t.workstation || '—'}</td>
                  <td>{t.expectedDurationMinutes}</td>
                  <td><span className="badge badge-secondary">{t.trackingMode}</span></td>
                  <td>
                    {t.isMandatory && <span className="badge badge-cyan">Mandatory</span>}{' '}
                    {t.isQualityCheckpoint && <span className="badge badge-amber">QC Gate</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODALS */}
      {selectedOrderId && (
        <ProductionOrderDetailModal
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
          onUpdated={loadAll}
        />
      )}

      {planAttachmentTarget && (
        <EntityAttachmentsModal
          isOpen={true}
          entityType="production_plan"
          entityId={planAttachmentTarget.id}
          title={`Attachments — ${planAttachmentTarget.number}`}
          onClose={() => setPlanAttachmentTarget(null)}
        />
      )}

      {/* Plan Revisions Modal */}
      {planRevisionsModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '760px', width: '95%', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>Revision History — {planRevisionsModal.planNumber}</h3>
              <button className="btn btn-secondary" onClick={() => setPlanRevisionsModal(null)}><X size={16} /></button>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rev #</th>
                  <th>Summary</th>
                  <th>Changed By</th>
                  <th>Changed At</th>
                </tr>
              </thead>
              <tbody>
                {(planRevisionsModal.revisions || []).map((r: any) => (
                  <tr key={r.revisionId}>
                    <td><strong>v{r.revisionNumber}</strong></td>
                    <td>{r.changeSummary}</td>
                    <td>{r.changer?.fullName || r.changedBy}</td>
                    <td>{new Date(r.changedAt).toLocaleString()}</td>
                  </tr>
                ))}
                {(!planRevisionsModal.revisions || planRevisionsModal.revisions.length === 0) && (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No post-approval revisions recorded</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Plan Availability Modal */}
      {planAvailModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '780px', width: '95%', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>Plan Material Availability — {planAvailModal.planNumber} ({planAvailModal.warehouseName})</h3>
              <button className="btn btn-secondary" onClick={() => setPlanAvailModal(null)}><X size={16} /></button>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Required</th>
                  <th>Eligible Available</th>
                  <th>Shortage</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(planAvailModal.items || []).map((it: any) => (
                  <tr key={it.componentItemId}>
                    <td><strong>{it.componentCode}</strong> — {it.componentName}</td>
                    <td>{it.requiredQuantity}</td>
                    <td>{it.eligibleAvailableQuantity}</td>
                    <td style={{ color: it.shortageQuantity > 0 ? 'var(--accent-rose)' : 'inherit', fontWeight: 700 }}>{it.shortageQuantity}</td>
                    <td><span className={`badge ${it.status === 'AVAILABLE' ? 'badge-emerald' : 'badge-rose'}`}>{it.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View BOM Lines Modal */}
      {viewingBom && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '860px', width: '95%', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: 0 }}>{viewingBom.bomCode} (v{viewingBom.version}) — {viewingBom.status}</h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {viewingBom.item?.itemCode} — {viewingBom.item?.itemName} | Approved by: {viewingBom.approver?.fullName || '—'}
                </div>
              </div>
              <button className="btn btn-secondary" onClick={() => setViewingBom(null)}><X size={16} /></button>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Qty / Vehicle</th>
                  <th>Wastage %</th>
                  <th>Spec / Variant</th>
                  <th>Flags</th>
                </tr>
              </thead>
              <tbody>
                {(viewingBom.lines || []).map((l: any) => (
                  <tr key={l.bomLineId}>
                    <td><strong>{l.componentItem?.itemCode}</strong> — {l.componentItem?.itemName}</td>
                    <td>{l.requiredQuantity} {l.uom?.uomName}</td>
                    <td>{l.wastagePercent}%</td>
                    <td>{l.specification || '—'} {l.applicableVariant ? `(${l.applicableVariant})` : ''}</td>
                    <td>
                      {l.isCritical && <span className="badge badge-amber">Critical</span>}{' '}
                      {l.isOptional && <span className="badge badge-secondary">Optional</span>}{' '}
                      {l.isSerialized && <span className="badge badge-cyan">{l.serialType || 'Serialized'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Plan Modal */}
      {showPlanModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '840px', width: '95%', padding: '1.25rem', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>{editingPlanId ? 'Edit / Revise Production Plan' : 'Create Production Plan'}</h3>
              <button className="btn btn-secondary" onClick={() => setShowPlanModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSavePlan} style={{ display: 'grid', gap: '0.85rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <input className="form-input" required placeholder="Plan Name" value={planForm.planName} onChange={(e) => setPlanForm({ ...planForm, planName: e.target.value })} />
                <input className="form-input" required placeholder="Period (e.g. 2026-12)" value={planForm.planningPeriod} onChange={(e) => setPlanForm({ ...planForm, planningPeriod: e.target.value })} />
                <input type="date" className="form-input" required value={planForm.plannedStartDate} onChange={(e) => setPlanForm({ ...planForm, plannedStartDate: e.target.value })} />
                <input type="date" className="form-input" required value={planForm.plannedCompletionDate} onChange={(e) => setPlanForm({ ...planForm, plannedCompletionDate: e.target.value })} />
                <select className="form-input" required value={planForm.warehouseId} onChange={(e) => setPlanForm({ ...planForm, warehouseId: e.target.value })}>
                  <option value="">-- Production Warehouse --</option>
                  {warehouses.map((w: any) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName} ({w.warehouseClassification})</option>)}
                </select>
                <select className="form-input" value={planForm.priority} onChange={(e) => setPlanForm({ ...planForm, priority: e.target.value })}>
                  <option value="NORMAL">NORMAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
              <input className="form-input" placeholder="Description" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
              <input className="form-input" placeholder="Remarks" value={planForm.remarks} onChange={(e) => setPlanForm({ ...planForm, remarks: e.target.value })} />
              {editingPlanId && ['APPROVED', 'IN_PROGRESS'].includes(editingPlanStatus) && (
                <input className="form-input" required placeholder="Revision change summary (required for approved plans)" value={planForm.changeSummary} onChange={(e) => setPlanForm({ ...planForm, changeSummary: e.target.value })} />
              )}
              <div>
                <strong>Vehicle Model Lines</strong>
                {planForm.lines.map((l, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 0.7fr 1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <select className="form-input" required value={l.itemId} onChange={(e) => {
                      const next = [...planForm.lines];
                      next[idx].itemId = e.target.value;
                      setPlanForm({ ...planForm, lines: next });
                    }}>
                      <option value="">-- Vehicle Model --</option>
                      {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                    </select>
                    <select className="form-input" required value={l.bomId} onChange={(e) => {
                      const next = [...planForm.lines];
                      next[idx].bomId = e.target.value;
                      setPlanForm({ ...planForm, lines: next });
                    }}>
                      <option value="">-- Approved BOM --</option>
                      {approvedBoms.filter((b) => !l.itemId || String(b.itemId) === String(l.itemId)).map((b) => (
                        <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>
                      ))}
                    </select>
                    <input type="number" min={1} className="form-input" required value={l.plannedQuantity} onChange={(e) => {
                      const next = [...planForm.lines];
                      next[idx].plannedQuantity = Number(e.target.value);
                      setPlanForm({ ...planForm, lines: next });
                    }} />
                    <input type="date" className="form-input" required value={l.plannedStartDate} onChange={(e) => {
                      const next = [...planForm.lines];
                      next[idx].plannedStartDate = e.target.value;
                      setPlanForm({ ...planForm, lines: next });
                    }} />
                    <input type="date" className="form-input" required value={l.plannedCompletionDate} onChange={(e) => {
                      const next = [...planForm.lines];
                      next[idx].plannedCompletionDate = e.target.value;
                      setPlanForm({ ...planForm, lines: next });
                    }} />
                  </div>
                ))}
                <button type="button" className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={() => setPlanForm({
                  ...planForm,
                  lines: [...planForm.lines, { itemId: '', bomId: '', plannedQuantity: 10, plannedStartDate: planForm.plannedStartDate, plannedCompletionDate: planForm.plannedCompletionDate, productionLine: 'Line A' }],
                })}>
                  + Add Vehicle Line
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowPlanModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingPlanId ? 'Save Revision' : 'Save Draft Plan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create/Edit BOM Modal */}
      {showBomModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '940px', width: '95%', padding: '1.25rem', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>{editingBomId ? 'Edit Draft BOM' : 'Create Versioned BOM (Draft)'}</h3>
              <button className="btn btn-secondary" onClick={() => setShowBomModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveBom} style={{ display: 'grid', gap: '0.85rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 0.7fr 1fr 1fr', gap: '0.75rem' }}>
                <select className="form-input" required disabled={Boolean(editingBomId)} value={bomForm.itemId} onChange={(e) => setBomForm({ ...bomForm, itemId: e.target.value })}>
                  <option value="">-- Vehicle Model --</option>
                  {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                </select>
                <input className="form-input" required placeholder="Version (e.g. 1.0)" value={bomForm.version} onChange={(e) => setBomForm({ ...bomForm, version: e.target.value })} />
                <input type="date" className="form-input" value={bomForm.effectiveFrom} onChange={(e) => setBomForm({ ...bomForm, effectiveFrom: e.target.value })} title="Effective From" />
                <input type="date" className="form-input" value={bomForm.effectiveTo} onChange={(e) => setBomForm({ ...bomForm, effectiveTo: e.target.value })} title="Effective To" />
              </div>
              <input className="form-input" placeholder="BOM Notes / Remarks" value={bomForm.notes} onChange={(e) => setBomForm({ ...bomForm, notes: e.target.value })} />
              <div>
                <strong>Component Lines</strong>
                {bomForm.lines.map((l, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.55fr 0.55fr 0.9fr 0.8fr 0.55fr 0.55fr 0.8fr', gap: '0.35rem', marginTop: '0.5rem', alignItems: 'center' }}>
                    <select className="form-input" required value={l.componentItemId} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].componentItemId = e.target.value;
                      setBomForm({ ...bomForm, lines: next });
                    }}>
                      <option value="">-- Component --</option>
                      {componentProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                    </select>
                    <input type="number" step="0.001" min="0.001" className="form-input" required placeholder="Qty" value={l.requiredQuantity} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].requiredQuantity = Number(e.target.value);
                      setBomForm({ ...bomForm, lines: next });
                    }} />
                    <input type="number" step="0.1" min="0" max="100" className="form-input" placeholder="Waste%" value={l.wastagePercent} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].wastagePercent = Number(e.target.value);
                      setBomForm({ ...bomForm, lines: next });
                    }} />
                    <input className="form-input" placeholder="Spec" value={l.specification} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].specification = e.target.value;
                      setBomForm({ ...bomForm, lines: next });
                    }} />
                    <input className="form-input" placeholder="Variant" value={l.applicableVariant} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].applicableVariant = e.target.value;
                      setBomForm({ ...bomForm, lines: next });
                    }} />
                    <label style={{ fontSize: '0.72rem' }}><input type="checkbox" checked={l.isCritical} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].isCritical = e.target.checked;
                      setBomForm({ ...bomForm, lines: next });
                    }} /> Crit</label>
                    <label style={{ fontSize: '0.72rem' }}><input type="checkbox" checked={l.isOptional} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].isOptional = e.target.checked;
                      setBomForm({ ...bomForm, lines: next });
                    }} /> Opt</label>
                    <select className="form-input" value={l.isSerialized ? (l.serialType || 'BATTERY') : ''} onChange={(e) => {
                      const next = [...bomForm.lines];
                      next[idx].isSerialized = Boolean(e.target.value);
                      next[idx].serialType = e.target.value;
                      setBomForm({ ...bomForm, lines: next });
                    }}>
                      <option value="">Non-Serial</option>
                      <option value="BATTERY">BATTERY</option>
                      <option value="MOTOR">MOTOR</option>
                      <option value="CONTROLLER">CONTROLLER</option>
                      <option value="ENGINE">ENGINE</option>
                    </select>
                  </div>
                ))}
                <button type="button" className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={() => setBomForm({
                  ...bomForm,
                  lines: [...bomForm.lines, { componentItemId: '', requiredQuantity: 1, specification: '', applicableVariant: '', wastagePercent: 0, isOptional: false, isCritical: false, isSerialized: false, serialType: '' }],
                })}>
                  + Add Component Line
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowBomModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingBomId ? 'Update Draft BOM' : 'Save Draft BOM'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BOM Compare Modal */}
      {showCompareModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '820px', width: '95%', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>Compare BOM Versions</h3>
              <button className="btn btn-secondary" onClick={() => setShowCompareModal(false)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
              <select className="form-input" value={compareIds.bomIdA} onChange={(e) => setCompareIds({ ...compareIds, bomIdA: e.target.value })}>
                <option value="">-- BOM Version A --</option>
                {boms.map((b) => <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>)}
              </select>
              <select className="form-input" value={compareIds.bomIdB} onChange={(e) => setCompareIds({ ...compareIds, bomIdB: e.target.value })}>
                <option value="">-- BOM Version B --</option>
                {boms.map((b) => <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>)}
              </select>
              <button className="btn btn-cyan" onClick={handleCompareBoms}>Compare</button>
            </div>
            {compareResult && (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Change</th>
                    <th>Component</th>
                    <th>Qty A</th>
                    <th>Qty B</th>
                    <th>Wastage A → B</th>
                  </tr>
                </thead>
                <tbody>
                  {compareResult.differences.map((d: any, i: number) => (
                    <tr key={i}>
                      <td><span className={`badge ${d.changeType === 'ADDED' ? 'badge-emerald' : d.changeType === 'REMOVED' ? 'badge-rose' : d.changeType === 'MODIFIED' ? 'badge-amber' : 'badge-secondary'}`}>{d.changeType}</span></td>
                      <td>{d.componentCode} — {d.componentName}</td>
                      <td>{d.qtyA ?? '—'}</td>
                      <td>{d.qtyB ?? '—'}</td>
                      <td>{d.wastageA ?? '—'}% → {d.wastageB ?? '—'}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Create Direct Order Modal */}
      {showOrderModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '680px', width: '95%', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>Create Production Order</h3>
              <button className="btn btn-secondary" onClick={() => setShowOrderModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleCreateOrder} style={{ display: 'grid', gap: '0.75rem' }}>
              <select className="form-input" required value={orderForm.itemId} onChange={(e) => setOrderForm({ ...orderForm, itemId: e.target.value, bomId: '' })}>
                <option value="">-- Vehicle Model --</option>
                {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
              </select>
              <select className="form-input" required value={orderForm.bomId} onChange={(e) => setOrderForm({ ...orderForm, bomId: e.target.value })}>
                <option value="">-- Approved BOM --</option>
                {approvedBoms.filter((b) => !orderForm.itemId || String(b.itemId) === String(orderForm.itemId)).map((b) => (
                  <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>
                ))}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <input type="number" min={1} className="form-input" required placeholder="Quantity" value={orderForm.plannedQuantity} onChange={(e) => setOrderForm({ ...orderForm, plannedQuantity: Number(e.target.value) })} />
                <select className="form-input" required value={orderForm.warehouseId} onChange={(e) => setOrderForm({ ...orderForm, warehouseId: e.target.value })}>
                  <option value="">-- Production Warehouse --</option>
                  {warehouses.map((w: any) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName} ({w.warehouseClassification})</option>)}
                </select>
                <input type="date" className="form-input" required value={orderForm.plannedStartDate} onChange={(e) => setOrderForm({ ...orderForm, plannedStartDate: e.target.value })} />
                <input type="date" className="form-input" required value={orderForm.plannedCompletionDate} onChange={(e) => setOrderForm({ ...orderForm, plannedCompletionDate: e.target.value })} />
                <input className="form-input" placeholder="Production Line (e.g. Line A)" value={orderForm.productionLine} onChange={(e) => setOrderForm({ ...orderForm, productionLine: e.target.value })} />
                <select className="form-input" value={orderForm.priority} onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}>
                  <option value="NORMAL">NORMAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
              <input className="form-input" placeholder="Remarks / Instructions" value={orderForm.remarks} onChange={(e) => setOrderForm({ ...orderForm, remarks: e.target.value })} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowOrderModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Create Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Operation Template Modal */}
      {showTplModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '620px', width: '95%', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>Create Assembly Operation Template</h3>
              <button className="btn btn-secondary" onClick={() => setShowTplModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleCreateTemplate} style={{ display: 'grid', gap: '0.75rem' }}>
              <select className="form-input" value={tplForm.itemId} onChange={(e) => setTplForm({ ...tplForm, itemId: e.target.value })}>
                <option value="">All Vehicle Models (Default Template)</option>
                {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <input className="form-input" required placeholder="Operation Code (e.g. OP-10)" value={tplForm.operationCode} onChange={(e) => setTplForm({ ...tplForm, operationCode: e.target.value })} />
                <input className="form-input" required placeholder="Operation Name" value={tplForm.operationName} onChange={(e) => setTplForm({ ...tplForm, operationName: e.target.value })} />
                <input type="number" min={1} className="form-input" required placeholder="Sequence #" value={tplForm.sequenceNo} onChange={(e) => setTplForm({ ...tplForm, sequenceNo: Number(e.target.value) })} />
                <input type="number" min={1} className="form-input" required placeholder="Duration (min)" value={tplForm.expectedDurationMinutes} onChange={(e) => setTplForm({ ...tplForm, expectedDurationMinutes: Number(e.target.value) })} />
                <input className="form-input" placeholder="Workstation" value={tplForm.workstation} onChange={(e) => setTplForm({ ...tplForm, workstation: e.target.value })} />
                <select className="form-input" value={tplForm.trackingMode} onChange={(e) => setTplForm({ ...tplForm, trackingMode: e.target.value })}>
                  <option value="UNIT">UNIT (Per Vehicle/VIN)</option>
                  <option value="ORDER">ORDER (Shared Batch)</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <label><input type="checkbox" checked={tplForm.isMandatory} onChange={(e) => setTplForm({ ...tplForm, isMandatory: e.target.checked })} /> Mandatory</label>
                <label><input type="checkbox" checked={tplForm.isQualityCheckpoint} onChange={(e) => setTplForm({ ...tplForm, isQualityCheckpoint: e.target.checked })} /> Quality Checkpoint</label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowTplModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Save Template</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
