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
  Trash2,
} from 'lucide-react';
import { api, ProductItem } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatApiError } from '../../utils/error';
import { EntityAttachmentsModal } from '../../components/EntityAttachmentsModal';
import { ProductionOrderDetailModal } from './ProductionOrderDetailModal';

type TabKey = 'dashboard' | 'plans' | 'boms' | 'orders' | 'templates';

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

export const ProductionManagementPage: React.FC<{ onOpenQuality?: () => void }> = ({ onOpenQuality }) => {
  const { hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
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
  const [cancelPlanTarget, setCancelPlanTarget] = useState<any>(null);
  const [cancelPlanReason, setCancelPlanReason] = useState('');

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
  const [newBomVersionTarget, setNewBomVersionTarget] = useState<any>(null);
  const [newBomVersion, setNewBomVersion] = useState('');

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
  });

  // Create / Edit Operation Template Modal + Sequence View
  const [stages, setStages] = useState<any[]>([]);
  const [showTplModal, setShowTplModal] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [showSequenceModal, setShowSequenceModal] = useState(false);
  const [sequenceData, setSequenceData] = useState<any>(null);
  const [tplForm, setTplForm] = useState({
    itemId: '',
    stageId: '',
    operationCode: '',
    operationName: '',
    sequenceNo: 10,
    expectedDurationMinutes: 30,
    workstation: 'Station 1',
    responsibleDepartment: 'Assembly',
    version: '1.0',
    status: 'APPROVED',
    effectiveFrom: '',
    effectiveTo: '',
    stageWeight: 1,
    prerequisiteTemplateIds: [] as string[],
    requiredSkillsText: '',
    checklistText: '',
    isMandatory: true,
    isQualityCheckpoint: false,
    trackingMode: 'UNIT',
  });

  const loadAll = async () => {
    setLoading(true);
    setErr(null);
    try {
      const results = await Promise.allSettled([
        hasPermission('PRODUCTION_VIEW') ? api.getProductionDashboard() : Promise.resolve(null),
        hasPermission('PRODUCTION_PLANS_VIEW') ? api.getProductionPlans() : Promise.resolve([]),
        hasPermission('PRODUCTION_PLANS_VIEW') ? api.getProductionPlanCalendar() : Promise.resolve([]),
        hasPermission('BOM_VIEW') ? api.getProductionBoms() : Promise.resolve([]),
        hasPermission('PRODUCTION_ORDERS_VIEW')
          ? api.getProductionOrders({
              status: orderFilters.status,
              itemId: orderFilters.itemId || undefined,
              planId: orderFilters.planId || undefined,
              warehouseId: orderFilters.warehouseId ? Number(orderFilters.warehouseId) : undefined,
              startDate: orderFilters.startDate || undefined,
              endDate: orderFilters.endDate || undefined,
            })
          : Promise.resolve([]),
        hasPermission('JOB_CARDS_VIEW') ? api.getOperationTemplates() : Promise.resolve([]),
        hasPermission('PRODUCTS_VIEW') ? api.getItems({ limit: 500 }) : Promise.resolve({ items: [] }),
        hasPermission('WAREHOUSES_MANAGE') ? api.getCkdSkdWarehouses() : Promise.resolve([]),
        hasPermission('JOB_CARDS_VIEW') ? api.getAssemblyStages() : Promise.resolve([]),
      ]);

      const failures: string[] = [];
      const applyResult = <T,>(
        result: PromiseSettledResult<T>,
        label: string,
        setter: (value: T) => void,
      ) => {
        if (result.status === 'fulfilled') {
          setter(result.value);
        } else {
          failures.push(`${label}: ${formatApiError(result.reason)}`);
        }
      };

      // Keep each section usable when this user lacks access to an unrelated section.
      applyResult(results[0], 'Dashboard', setDashboard);
      applyResult(results[1], 'Production plans', setPlans);
      applyResult(results[2], 'Plan calendar', setCalendarLines);
      applyResult(results[3], 'BOMs', setBoms);
      applyResult(results[4], 'Production orders', setOrders);
      applyResult(results[5], 'Operation templates', setTemplates);
      applyResult(results[6], 'Products', (value) => setProducts((value as any)?.items || []));
      applyResult(results[7], 'Warehouses', setWarehouses);
      applyResult(results[8], 'Assembly stages', setStages);

      setErr(failures.length ? `Some sections could not load. ${failures.join(' | ')}` : null);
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

  const submitPlanCancellation = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = cancelPlanReason.trim();
    if (!cancelPlanTarget || !reason) return;
    const target = cancelPlanTarget;
    setCancelPlanTarget(null);
    setCancelPlanReason('');
    await runAction(() => api.cancelProductionPlan(target.planId, reason), 'Plan cancelled.');
  };

  const submitNewBomVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    const version = newBomVersion.trim();
    if (!newBomVersionTarget || !version) return;
    const target = newBomVersionTarget;
    setNewBomVersionTarget(null);
    setNewBomVersion('');
    await runAction(() => api.createNewBomVersion(target.bomId, version), `Cloned to v${version} (DRAFT).`);
  };

  const openNewPlanModal = () => {
    setModalError(null);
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
    setModalError(null);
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
    setModalError(null);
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
    try {
      if (editingPlanId) {
        if (['APPROVED', 'IN_PROGRESS'].includes(editingPlanStatus)) {
          payload.changeSummary = planForm.changeSummary || 'Plan revised';
          const existingPlan = plans.find((x) => x.planId === editingPlanId);
          const hasOrders = (existingPlan?.lines || []).some((l: any) => Number(l.orderedQuantity || 0) > 0);
          if (hasOrders) delete payload.lines;
        }
        await api.updateProductionPlan(editingPlanId, payload);
        setMsg('Production plan updated.');
      } else {
        await api.createProductionPlan(payload);
        setMsg('Production plan created.');
      }
      setShowPlanModal(false);
      await loadAll();
    } catch (e) {
      setModalError(formatApiError(e));
    }
  };

  const openNewBomModal = () => {
    setModalError(null);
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
    setModalError(null);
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
    setModalError(null);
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
    try {
      if (editingBomId) {
        await api.updateProductionBom(editingBomId, payload);
        setMsg('Draft BOM updated.');
      } else {
        await api.createProductionBom(payload);
        setMsg('Draft BOM created.');
      }
      setShowBomModal(false);
      await loadAll();
    } catch (e) {
      setModalError(formatApiError(e));
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    try {
      await api.createProductionOrder({
        ...orderForm,
        warehouseId: Number(orderForm.warehouseId),
        plannedQuantity: Number(orderForm.plannedQuantity),
      });
      setShowOrderModal(false);
      setMsg('Production order created and BOM exploded.');
      await loadAll();
    } catch (e) {
      setModalError(formatApiError(e));
    }
  };

  const openNewTplModal = () => {
    setModalError(null);
    setEditingTplId(null);
    setTplForm({
      itemId: '',
      stageId: '',
      operationCode: '',
      operationName: '',
      sequenceNo: 10,
      expectedDurationMinutes: 30,
      workstation: 'Station 1',
      responsibleDepartment: 'Assembly',
      version: '1.0',
      status: 'APPROVED',
      effectiveFrom: '',
      effectiveTo: '',
      stageWeight: 1,
      prerequisiteTemplateIds: [],
      requiredSkillsText: '',
      checklistText: '',
      isMandatory: true,
      isQualityCheckpoint: false,
      trackingMode: 'UNIT',
    });
    setShowTplModal(true);
  };

  const openEditTplModal = (t: any) => {
    setModalError(null);
    setEditingTplId(t.templateId);
    setTplForm({
      itemId: t.itemId ? String(t.itemId) : '',
      stageId: t.stageId ? String(t.stageId) : '',
      operationCode: t.operationCode || '',
      operationName: t.operationName || '',
      sequenceNo: t.sequenceNo || 10,
      expectedDurationMinutes: t.expectedDurationMinutes || 30,
      workstation: t.workstation || '',
      responsibleDepartment: t.responsibleDepartment || '',
      version: t.version || '1.0',
      status: t.status || 'APPROVED',
      effectiveFrom: t.effectiveFrom || '',
      effectiveTo: t.effectiveTo || '',
      stageWeight: Number(t.stageWeight || 1),
      prerequisiteTemplateIds: (t.prerequisiteTemplateIds || []).map(String),
      requiredSkillsText: (t.requiredSkills || []).join(', '),
      checklistText: (t.checklistItems || []).map((c: any) => `${c.code}:${c.label}`).join('\n'),
      isMandatory: Boolean(t.isMandatory),
      isQualityCheckpoint: Boolean(t.isQualityCheckpoint),
      trackingMode: t.trackingMode || 'UNIT',
    });
    setShowTplModal(true);
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const requiredSkills = tplForm.requiredSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const checklistItems = tplForm.checklistText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, i) => {
        const [code, ...rest] = line.split(':');
        return rest.length > 0
          ? { code: code.trim(), label: rest.join(':').trim(), required: true }
          : { code: `CHK-${i + 1}`, label: code.trim(), required: true };
      });
    const payload = {
      itemId: tplForm.itemId || undefined,
      stageId: tplForm.stageId || undefined,
      operationCode: tplForm.operationCode,
      operationName: tplForm.operationName,
      sequenceNo: Number(tplForm.sequenceNo),
      expectedDurationMinutes: Number(tplForm.expectedDurationMinutes),
      workstation: tplForm.workstation || undefined,
      responsibleDepartment: tplForm.responsibleDepartment || undefined,
      version: tplForm.version || '1.0',
      status: tplForm.status || 'APPROVED',
      effectiveFrom: tplForm.effectiveFrom || undefined,
      effectiveTo: tplForm.effectiveTo || undefined,
      stageWeight: Number(tplForm.stageWeight || 1),
      prerequisiteTemplateIds: tplForm.prerequisiteTemplateIds,
      requiredSkills,
      checklistItems,
      isMandatory: tplForm.isMandatory,
      isQualityCheckpoint: tplForm.isQualityCheckpoint,
      trackingMode: tplForm.trackingMode,
    };
    try {
      if (editingTplId) {
        await api.updateOperationTemplate(editingTplId, payload);
        setMsg('Operation template updated.');
      } else {
        await api.createOperationTemplate(payload);
        setMsg('Operation template saved.');
      }
      setShowTplModal(false);
      await loadAll();
    } catch (e) {
      setModalError(formatApiError(e));
    }
  };

  const handleCompareBoms = async () => {
    if (!compareIds.bomIdA || !compareIds.bomIdB) return;
    setModalError(null);
    try {
      const res = await api.compareProductionBoms(compareIds.bomIdA, compareIds.bomIdB);
      setCompareResult(res);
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
            Manufacturing &amp; Assembly Operations
          </div>
          <h1 style={{ margin: '0.2rem 0 0.25rem', fontSize: '1.55rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Production Planning, BOM &amp; Production Orders
          </h1>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Master planning, versioned BOM explosion, inventory reservation, VIN assignment, and assembly job cards.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
          {onOpenQuality && <button className="btn btn-secondary btn-sm" onClick={onOpenQuality}>Quality inspections</button>}
          <button className="btn btn-secondary btn-sm" onClick={loadAll} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          </button>
        </div>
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
              className={`btn btn-sm ${activeTab === t.id ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setActiveTab(t.id as TabKey)}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && dashboard && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.85rem' }}>
            {[
              { label: 'PLANNED QUANTITY', value: dashboard.plannedProductionQuantity, color: 'var(--accent-cyan)' },
              { label: 'APPROVED ORDERS', value: dashboard.approvedOrders, color: 'var(--accent-emerald)' },
              { label: 'AWAITING MATERIALS', value: dashboard.awaitingMaterials, color: 'var(--accent-amber)' },
              { label: 'READY FOR RELEASE', value: dashboard.readyForRelease, color: 'var(--accent-cyan)' },
              { label: 'IN PRODUCTION', value: dashboard.ordersInProduction, color: 'var(--accent-emerald)' },
              { label: 'COMPLETED UNITS', value: dashboard.completedUnits, color: 'var(--accent-emerald)' },
              { label: 'DELAYED ORDERS', value: dashboard.delayedProductionOrders, color: 'var(--accent-rose)' },
              { label: 'APPROVED PLANS', value: `${dashboard.approvedPlans} / ${dashboard.totalPlans}`, color: 'var(--text-primary)' },
            ].map((kpi) => (
              <div key={kpi.label} className="card" style={{ padding: '1rem' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>{kpi.label}</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: kpi.color, marginTop: '0.25rem' }}>{kpi.value}</div>
              </div>
            ))}
          </div>

          {dashboard.materialShortageSummary && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertTriangle size={17} color="var(--accent-amber)" /> Material Shortage Summary
                </h3>
                <span className="badge badge-amber">
                  {dashboard.materialShortageSummary.ordersWithShortages} orders with shortages ·{' '}
                  {dashboard.materialShortageSummary.totalShortageComponents} components
                </span>
              </div>
              {dashboard.materialShortageSummary.topShortages?.length > 0 ? (
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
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
                          <td style={{ fontWeight: 700 }}>{s.componentCode}</td>
                          <td>{s.componentName}</td>
                          <td style={{ color: 'var(--accent-rose)', fontWeight: 700 }}>{s.totalShortage}</td>
                          <td>{s.affectedOrders}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  No material shortages across active or planned production orders.
                </div>
              )}
            </div>
          )}

          <div className="card" style={{ padding: '1rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-cyan btn-sm" onClick={() => { setActiveTab('plans'); openNewPlanModal(); }}>
              <Plus size={14} /> New Production Plan
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => { setActiveTab('boms'); openNewBomModal(); }}>
              <Plus size={14} /> New BOM Version
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => { setActiveTab('orders'); setModalError(null); setShowOrderModal(true); }}>
              <Plus size={14} /> New Production Order
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTION PLANS */}
      {activeTab === 'plans' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Production Plans</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowCalendarView(!showCalendarView)}>
                <Calendar size={14} /> {showCalendarView ? 'List View' : 'Calendar / Timeline View'}
              </button>
              <button className="btn btn-cyan btn-sm" onClick={openNewPlanModal}>
                <Plus size={14} /> Create Plan
              </button>
            </div>
          </div>

          {showCalendarView ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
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
                  {calendarLines.length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No scheduled production lines</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {plans.map((p: any) => (
                <div key={p.planId} className="card" style={{ padding: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.98rem' }}>{p.planNumber}</strong>
                        <span>— {p.planName}</span>
                        <span className="badge badge-cyan">{p.status}</span>
                        <span className="badge badge-indigo">Rev {p.revisionNumber}</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        Period: {p.planningPeriod} · {p.plannedStartDate} → {p.plannedCompletionDate} · Warehouse: {p.warehouse?.warehouseName}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {!['COMPLETED', 'CANCELLED'].includes(p.status) && (
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditPlanModal(p)}>
                          <Edit3 size={13} /> {['APPROVED', 'IN_PROGRESS'].includes(p.status) ? 'Revise' : 'Edit'}
                        </button>
                      )}
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={async () => {
                          try {
                            setPlanRevisionsModal(await api.getProductionPlan(p.planId));
                          } catch (e) { setErr(formatApiError(e)); }
                        }}
                      >
                        <History size={13} /> Revisions
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={async () => {
                          try {
                            setPlanAvailModal(await api.getProductionPlanAvailability(p.planId));
                          } catch (e) { setErr(formatApiError(e)); }
                        }}
                      >
                        <AlertTriangle size={13} /> Material Check
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setPlanAttachmentTarget({ id: p.planId, number: p.planNumber })}
                      >
                        <Paperclip size={13} /> Files
                      </button>
                      {p.status === 'DRAFT' && (
                        <button className="btn btn-cyan btn-sm" onClick={() => runAction(() => api.submitProductionPlan(p.planId), 'Plan submitted.')}>
                          Submit
                        </button>
                      )}
                      {['DRAFT', 'SUBMITTED'].includes(p.status) && (
                        <button className="btn btn-emerald btn-sm" onClick={() => runAction(() => api.approveProductionPlan(p.planId), 'Plan approved.')}>
                          <CheckCircle2 size={13} /> Approve
                        </button>
                      )}
                      {!['COMPLETED', 'CANCELLED'].includes(p.status) && (
                        <button
                          className="btn btn-rose btn-sm"
                          onClick={() => {
                            setCancelPlanReason('');
                            setCancelPlanTarget(p);
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
                    <table className="table">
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
                                    className="btn btn-cyan btn-sm"
                                    onClick={() =>
                                      runAction(
                                        () => api.createOrderFromPlanLine(l.planLineId, remaining),
                                        `Production Order generated for ${remaining} units.`,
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
                </div>
              ))}
              {plans.length === 0 && (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  No production plans created yet.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BOM MANAGEMENT */}
      {activeTab === 'boms' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Bill of Materials (Versioned)</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => { setModalError(null); setShowCompareModal(true); }}>
                <GitCompare size={14} /> Compare Versions
              </button>
              <button className="btn btn-cyan btn-sm" onClick={openNewBomModal}>
                <Plus size={14} /> Create BOM
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="table">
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
                      <span className={`badge ${b.status === 'APPROVED' ? 'badge-emerald' : b.status === 'DRAFT' ? 'badge-amber' : 'badge-indigo'}`}>
                        {b.status}
                      </span>
                    </td>
                    <td>{b.lines?.length || 0} lines</td>
                    <td>{b.effectiveFrom || '—'}{b.effectiveTo ? ` → ${b.effectiveTo}` : ''}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-secondary btn-sm"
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
                            <button className="btn btn-secondary btn-sm" onClick={() => openEditBomModal(b)}>
                              <Edit3 size={13} /> Edit
                            </button>
                            <button
                              className="btn btn-emerald btn-sm"
                              onClick={() => runAction(() => api.approveProductionBom(b.bomId), `BOM ${b.bomCode} approved.`)}
                            >
                              Approve
                            </button>
                          </>
                        )}
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            const nextVersion = `${parseFloat(b.version || '1.0') + 1}.0`;
                            setNewBomVersion(nextVersion);
                            setNewBomVersionTarget(b);
                          }}
                        >
                          <Copy size={13} /> New Version
                        </button>
                        {b.status === 'APPROVED' && (
                          <button
                            className="btn btn-rose btn-sm"
                            onClick={() => runAction(() => api.obsoleteProductionBom(b.bomId), `BOM ${b.bomCode} marked obsolete.`)}
                          >
                            Obsolete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {boms.length === 0 && (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No BOMs defined yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PRODUCTION ORDERS */}
      {activeTab === 'orders' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Production Orders</h3>
            <button className="btn btn-cyan btn-sm" onClick={() => { setModalError(null); setShowOrderModal(true); }}>
              <Plus size={14} /> New Production Order
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.6rem', marginBottom: '1rem' }}>
            <select className="input" value={orderFilters.status} onChange={(e) => setOrderFilters({ ...orderFilters, status: e.target.value })}>
              <option value="ALL">All Statuses</option>
              {['DRAFT', 'PLANNED', 'SUBMITTED_FOR_APPROVAL', 'APPROVED', 'MATERIALS_RESERVED', 'RELEASED', 'IN_PRODUCTION', 'COMPLETED', 'CANCELLED'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select className="input" value={orderFilters.itemId} onChange={(e) => setOrderFilters({ ...orderFilters, itemId: e.target.value })}>
              <option value="">All Vehicle Models</option>
              {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
            </select>
            <select className="input" value={orderFilters.planId} onChange={(e) => setOrderFilters({ ...orderFilters, planId: e.target.value })}>
              <option value="">All Plans</option>
              {plans.map((p) => <option key={p.planId} value={p.planId}>{p.planNumber}</option>)}
            </select>
            <select className="input" value={orderFilters.warehouseId} onChange={(e) => setOrderFilters({ ...orderFilters, warehouseId: e.target.value })}>
              <option value="">All Warehouses</option>
              {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
            </select>
            <input type="date" className="input" value={orderFilters.startDate} onChange={(e) => setOrderFilters({ ...orderFilters, startDate: e.target.value })} title="Planned Start From" />
            <input type="date" className="input" value={orderFilters.endDate} onChange={(e) => setOrderFilters({ ...orderFilters, endDate: e.target.value })} title="Planned Completion To" />
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="table">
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
                      <div style={{ color: 'var(--text-muted)' }}>Act: {o.actualStartDate || '—'} → {o.actualCompletionDate || '—'}</div>
                    </td>
                    <td><span className="badge badge-cyan">{o.status}</span></td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={() => setSelectedOrderId(o.orderId)}>
                        <Eye size={13} /> Manage
                      </button>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No production orders match the current filters</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: OPERATION TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Assembly Operation Templates</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  try {
                    setSequenceData(await api.getAssemblySequence());
                    setShowSequenceModal(true);
                  } catch (ex) { setErr(formatApiError(ex)); }
                }}
              >
                <GitBranch size={14} /> Sequence View
              </button>
              <button className="btn btn-cyan btn-sm" onClick={openNewTplModal}>
                <Plus size={14} /> Add Operation Template
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Seq</th>
                  <th>Code / Ver</th>
                  <th>Operation Name</th>
                  <th>Stage</th>
                  <th>Vehicle Model</th>
                  <th>Workstation</th>
                  <th>Duration / Wt</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((t: any) => (
                  <tr key={t.templateId}>
                    <td>{t.sequenceNo}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <strong>{t.operationCode}</strong> <span className="badge badge-indigo">v{t.version || '1.0'}</span>
                    </td>
                    <td>
                      {t.operationName}
                      <div style={{ marginTop: '0.2rem' }}>
                        {t.isMandatory && <span className="badge badge-cyan" style={{ marginRight: '0.25rem' }}>Mandatory</span>}
                        {t.isQualityCheckpoint && <span className="badge badge-amber" style={{ marginRight: '0.25rem' }}>QC Gate</span>}
                        <span className="badge badge-indigo">{t.trackingMode}</span>
                      </div>
                    </td>
                    <td>{t.stageId ? (stages.find((s) => String(s.stageId) === String(t.stageId))?.stageName || `Stage #${t.stageId}`) : '—'}</td>
                    <td>{t.item ? `${t.item.itemCode} — ${t.item.itemName}` : 'All Models (Default)'}</td>
                    <td>{t.workstation || '—'}</td>
                    <td>{t.expectedDurationMinutes}m · wt {t.stageWeight || 1}</td>
                    <td>
                      <span className={`badge ${t.status === 'APPROVED' ? 'badge-emerald' : t.status === 'DRAFT' ? 'badge-amber' : 'badge-indigo'}`}>
                        {t.status || 'APPROVED'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditTplModal(t)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        {t.status === 'DRAFT' && (
                          <button
                            className="btn btn-emerald btn-sm"
                            onClick={() => runAction(() => api.approveOperationTemplate(t.templateId), `Template ${t.operationCode} approved.`)}
                          >
                            Approve
                          </button>
                        )}
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            const v = window.prompt('New template version (e.g. 2.0):', `${parseFloat(t.version || '1.0') + 1}.0`);
                            if (v) runAction(() => api.cloneOperationTemplate(t.templateId, v), `Cloned ${t.operationCode} to v${v} (DRAFT).`);
                          }}
                        >
                          <Copy size={13} /> Clone
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {templates.length === 0 && (
                  <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No operation templates configured yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DETAIL & ATTACHMENT MODALS */}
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

      {/* MODAL: PLAN REVISIONS */}
      {planRevisionsModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '760px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Revision History — {planRevisionsModal.planNumber}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setPlanRevisionsModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <table className="table">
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
                    <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No post-approval revisions recorded</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setPlanRevisionsModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PLAN AVAILABILITY */}
      {planAvailModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '800px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Plan Material Availability — {planAvailModal.planNumber} ({planAvailModal.warehouseName})</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setPlanAvailModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <table className="table">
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
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setPlanAvailModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VIEW BOM LINES */}
      {viewingBom && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '880px', width: '95%' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>{viewingBom.bomCode} (v{viewingBom.version}) — {viewingBom.status}</h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {viewingBom.item?.itemCode} — {viewingBom.item?.itemName} · Approved by: {viewingBom.approver?.fullName || '—'}
                </div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setViewingBom(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <table className="table">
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
                        {l.isOptional && <span className="badge badge-indigo">Optional</span>}{' '}
                        {l.isSerialized && <span className="badge badge-cyan">{l.serialType || 'Serialized'}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setViewingBom(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT PLAN */}
      {showPlanModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '880px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{editingPlanId ? 'Edit / Revise Production Plan' : 'Create Production Plan'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowPlanModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSavePlan}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Plan Name</label>
                    <input className="input" required placeholder="e.g. Dec 2026 Assembly Plan" value={planForm.planName} onChange={(e) => setPlanForm({ ...planForm, planName: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Planning Period</label>
                    <input className="input" required placeholder="e.g. 2026-12" value={planForm.planningPeriod} onChange={(e) => setPlanForm({ ...planForm, planningPeriod: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Planned Start Date</label>
                    <input type="date" className="input" required value={planForm.plannedStartDate} onChange={(e) => setPlanForm({ ...planForm, plannedStartDate: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Planned Completion Date</label>
                    <input type="date" className="input" required value={planForm.plannedCompletionDate} onChange={(e) => setPlanForm({ ...planForm, plannedCompletionDate: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Production Warehouse</label>
                    <select className="input" required value={planForm.warehouseId} onChange={(e) => setPlanForm({ ...planForm, warehouseId: e.target.value })}>
                      <option value="">-- Select Warehouse --</option>
                      {warehouses.map((w: any) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName} ({w.warehouseClassification})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Priority</label>
                    <select className="input" value={planForm.priority} onChange={(e) => setPlanForm({ ...planForm, priority: e.target.value })}>
                      <option value="NORMAL">NORMAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Description</label>
                    <input className="input" placeholder="Plan scope & notes" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Remarks</label>
                    <input className="input" placeholder="Additional remarks" value={planForm.remarks} onChange={(e) => setPlanForm({ ...planForm, remarks: e.target.value })} />
                  </div>
                </div>
                {editingPlanId && ['APPROVED', 'IN_PROGRESS'].includes(editingPlanStatus) && (
                  <div>
                    <label className="form-label">Revision Change Summary (Required)</label>
                    <input className="input" required placeholder="Describe why this approved plan is being revised" value={planForm.changeSummary} onChange={(e) => setPlanForm({ ...planForm, changeSummary: e.target.value })} />
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <label className="form-label" style={{ margin: 0 }}>Planned Vehicle Models</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setPlanForm({
                        ...planForm,
                        lines: [...planForm.lines, { itemId: '', bomId: '', plannedQuantity: 10, plannedStartDate: planForm.plannedStartDate, plannedCompletionDate: planForm.plannedCompletionDate, productionLine: 'Line A' }],
                      })}
                    >
                      <Plus size={13} /> Add Vehicle Line
                    </button>
                  </div>
                  {planForm.lines.map((l, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.2fr 0.65fr 1fr 1fr auto', gap: '0.45rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                      <select className="input" required value={l.itemId} onChange={(e) => {
                        const next = [...planForm.lines];
                        next[idx].itemId = e.target.value;
                        next[idx].bomId = '';
                        setPlanForm({ ...planForm, lines: next });
                      }}>
                        <option value="">-- Vehicle Model --</option>
                        {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                      </select>
                      <select className="input" required value={l.bomId} onChange={(e) => {
                        const next = [...planForm.lines];
                        next[idx].bomId = e.target.value;
                        setPlanForm({ ...planForm, lines: next });
                      }}>
                        <option value="">-- Approved BOM --</option>
                        {approvedBoms.filter((b) => !l.itemId || String(b.itemId) === String(l.itemId)).map((b) => (
                          <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>
                        ))}
                      </select>
                      <input type="number" min={1} className="input" required value={l.plannedQuantity} onChange={(e) => {
                        const next = [...planForm.lines];
                        next[idx].plannedQuantity = Number(e.target.value);
                        setPlanForm({ ...planForm, lines: next });
                      }} />
                      <input type="date" className="input" required value={l.plannedStartDate} onChange={(e) => {
                        const next = [...planForm.lines];
                        next[idx].plannedStartDate = e.target.value;
                        setPlanForm({ ...planForm, lines: next });
                      }} />
                      <input type="date" className="input" required value={l.plannedCompletionDate} onChange={(e) => {
                        const next = [...planForm.lines];
                        next[idx].plannedCompletionDate = e.target.value;
                        setPlanForm({ ...planForm, lines: next });
                      }} />
                      {planForm.lines.length > 1 && (
                        <button type="button" className="btn btn-rose btn-sm" onClick={() => setPlanForm({ ...planForm, lines: planForm.lines.filter((_, i) => i !== idx) })}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPlanModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingPlanId ? 'Save Revision' : 'Save Draft Plan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT BOM */}
      {showBomModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '960px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{editingBomId ? 'Edit Draft BOM' : 'Create Versioned BOM (Draft)'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowBomModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSaveBom}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 0.7fr 1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Vehicle Model</label>
                    <select className="input" required disabled={Boolean(editingBomId)} value={bomForm.itemId} onChange={(e) => setBomForm({ ...bomForm, itemId: e.target.value })}>
                      <option value="">-- Select Vehicle --</option>
                      {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Version</label>
                    <input className="input" required placeholder="1.0" value={bomForm.version} onChange={(e) => setBomForm({ ...bomForm, version: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Effective From</label>
                    <input type="date" className="input" value={bomForm.effectiveFrom} onChange={(e) => setBomForm({ ...bomForm, effectiveFrom: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Effective To</label>
                    <input type="date" className="input" value={bomForm.effectiveTo} onChange={(e) => setBomForm({ ...bomForm, effectiveTo: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="form-label">Notes / Remarks</label>
                  <input className="input" placeholder="Engineering notes or change summary" value={bomForm.notes} onChange={(e) => setBomForm({ ...bomForm, notes: e.target.value })} />
                </div>

                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <label className="form-label" style={{ margin: 0 }}>Component Lines</label>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setBomForm({
                        ...bomForm,
                        lines: [...bomForm.lines, { componentItemId: '', requiredQuantity: 1, specification: '', applicableVariant: '', wastagePercent: 0, isOptional: false, isCritical: false, isSerialized: false, serialType: '' }],
                      })}
                    >
                      <Plus size={13} /> Add Component Line
                    </button>
                  </div>
                  {bomForm.lines.map((l, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.6fr 0.6fr 0.9fr 0.8fr auto auto 0.85fr auto', gap: '0.4rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                      <select className="input" required value={l.componentItemId} onChange={(e) => {
                        const next = [...bomForm.lines];
                        next[idx].componentItemId = e.target.value;
                        setBomForm({ ...bomForm, lines: next });
                      }}>
                        <option value="">-- Component --</option>
                        {componentProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                      </select>
                      <input type="number" step="0.001" min="0.001" className="input" required placeholder="Qty" title="Required Qty per Vehicle" value={l.requiredQuantity} onChange={(e) => {
                        const next = [...bomForm.lines];
                        next[idx].requiredQuantity = Number(e.target.value);
                        setBomForm({ ...bomForm, lines: next });
                      }} />
                      <input type="number" step="0.1" min="0" max="100" className="input" placeholder="Waste%" title="Wastage %" value={l.wastagePercent} onChange={(e) => {
                        const next = [...bomForm.lines];
                        next[idx].wastagePercent = Number(e.target.value);
                        setBomForm({ ...bomForm, lines: next });
                      }} />
                      <input className="input" placeholder="Spec" value={l.specification} onChange={(e) => {
                        const next = [...bomForm.lines];
                        next[idx].specification = e.target.value;
                        setBomForm({ ...bomForm, lines: next });
                      }} />
                      <input className="input" placeholder="Variant" value={l.applicableVariant} onChange={(e) => {
                        const next = [...bomForm.lines];
                        next[idx].applicableVariant = e.target.value;
                        setBomForm({ ...bomForm, lines: next });
                      }} />
                      <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={l.isCritical} onChange={(e) => {
                          const next = [...bomForm.lines];
                          next[idx].isCritical = e.target.checked;
                          setBomForm({ ...bomForm, lines: next });
                        }} /> Crit
                      </label>
                      <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={l.isOptional} onChange={(e) => {
                          const next = [...bomForm.lines];
                          next[idx].isOptional = e.target.checked;
                          setBomForm({ ...bomForm, lines: next });
                        }} /> Opt
                      </label>
                      <select className="input" value={l.isSerialized ? (l.serialType || 'BATTERY') : ''} onChange={(e) => {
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
                      {bomForm.lines.length > 1 && (
                        <button type="button" className="btn btn-rose btn-sm" onClick={() => setBomForm({ ...bomForm, lines: bomForm.lines.filter((_, i) => i !== idx) })}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowBomModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingBomId ? 'Update Draft BOM' : 'Save Draft BOM'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: COMPARE BOMS */}
      {showCompareModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '820px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Compare BOM Versions</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowCompareModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.6rem', alignItems: 'end' }}>
                <div>
                  <label className="form-label">BOM Version A</label>
                  <select className="input" value={compareIds.bomIdA} onChange={(e) => setCompareIds({ ...compareIds, bomIdA: e.target.value })}>
                    <option value="">-- Select BOM A --</option>
                    {boms.map((b) => <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">BOM Version B</label>
                  <select className="input" value={compareIds.bomIdB} onChange={(e) => setCompareIds({ ...compareIds, bomIdB: e.target.value })}>
                    <option value="">-- Select BOM B --</option>
                    {boms.map((b) => <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>)}
                  </select>
                </div>
                <button className="btn btn-cyan" onClick={handleCompareBoms}>Compare</button>
              </div>
              {compareResult && (
                <table className="table">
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
                        <td><span className={`badge ${d.changeType === 'ADDED' ? 'badge-emerald' : d.changeType === 'REMOVED' ? 'badge-rose' : d.changeType === 'MODIFIED' ? 'badge-amber' : 'badge-indigo'}`}>{d.changeType}</span></td>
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
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCompareModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE DIRECT ORDER */}
      {showOrderModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '680px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Create Production Order</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowOrderModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleCreateOrder}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div>
                  <label className="form-label">Vehicle Model</label>
                  <select className="input" required value={orderForm.itemId} onChange={(e) => setOrderForm({ ...orderForm, itemId: e.target.value, bomId: '' })}>
                    <option value="">-- Select Vehicle Model --</option>
                    {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Approved BOM</label>
                  <select className="input" required value={orderForm.bomId} onChange={(e) => setOrderForm({ ...orderForm, bomId: e.target.value })}>
                    <option value="">-- Select Approved BOM --</option>
                    {approvedBoms.filter((b) => !orderForm.itemId || String(b.itemId) === String(orderForm.itemId)).map((b) => (
                      <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Production Quantity</label>
                    <input type="number" min={1} className="input" required value={orderForm.plannedQuantity} onChange={(e) => setOrderForm({ ...orderForm, plannedQuantity: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label">Production Warehouse</label>
                    <select className="input" required value={orderForm.warehouseId} onChange={(e) => setOrderForm({ ...orderForm, warehouseId: e.target.value })}>
                      <option value="">-- Select Warehouse --</option>
                      {warehouses.map((w: any) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName} ({w.warehouseClassification})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Planned Start Date</label>
                    <input type="date" className="input" required value={orderForm.plannedStartDate} onChange={(e) => setOrderForm({ ...orderForm, plannedStartDate: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Planned Completion Date</label>
                    <input type="date" className="input" required value={orderForm.plannedCompletionDate} onChange={(e) => setOrderForm({ ...orderForm, plannedCompletionDate: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Production Line</label>
                    <input className="input" placeholder="e.g. Line A" value={orderForm.productionLine} onChange={(e) => setOrderForm({ ...orderForm, productionLine: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Priority</label>
                    <select className="input" value={orderForm.priority} onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}>
                      <option value="NORMAL">NORMAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label">Remarks / Instructions</label>
                  <input className="input" placeholder="Optional production instructions" value={orderForm.remarks} onChange={(e) => setOrderForm({ ...orderForm, remarks: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowOrderModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Create Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT OPERATION TEMPLATE */}
      {showTplModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '780px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{editingTplId ? 'Edit Assembly Operation Template' : 'Create Assembly Operation Template'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowTplModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleCreateTemplate}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {modalError && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalError}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Vehicle Model (Optional)</label>
                    <select className="input" value={tplForm.itemId} onChange={(e) => setTplForm({ ...tplForm, itemId: e.target.value })}>
                      <option value="">All Vehicle Models (Default)</option>
                      {vehicleProducts.map((p) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Assembly Stage</label>
                    <select className="input" value={tplForm.stageId} onChange={(e) => setTplForm({ ...tplForm, stageId: e.target.value })}>
                      <option value="">-- Optional Stage --</option>
                      {stages.map((s) => <option key={s.stageId} value={s.stageId}>{s.sequenceNo}. {s.stageName}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Operation Code *</label>
                    <input className="input" required placeholder="e.g. OP-10" value={tplForm.operationCode} onChange={(e) => setTplForm({ ...tplForm, operationCode: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Operation Name *</label>
                    <input className="input" required placeholder="e.g. Chassis & Motor Mount" value={tplForm.operationName} onChange={(e) => setTplForm({ ...tplForm, operationName: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Sequence # *</label>
                    <input type="number" min={1} className="input" required value={tplForm.sequenceNo} onChange={(e) => setTplForm({ ...tplForm, sequenceNo: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label">Expected Duration (min) *</label>
                    <input type="number" min={1} className="input" required value={tplForm.expectedDurationMinutes} onChange={(e) => setTplForm({ ...tplForm, expectedDurationMinutes: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label">Workstation</label>
                    <input className="input" value={tplForm.workstation} onChange={(e) => setTplForm({ ...tplForm, workstation: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Tracking Mode</label>
                    <select className="input" value={tplForm.trackingMode} onChange={(e) => setTplForm({ ...tplForm, trackingMode: e.target.value })}>
                      <option value="UNIT">UNIT (Per Vehicle/VIN)</option>
                      <option value="ORDER">ORDER (Shared Batch)</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Version &amp; Status</label>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <input className="input" value={tplForm.version} onChange={(e) => setTplForm({ ...tplForm, version: e.target.value })} placeholder="1.0" />
                      <select className="input" value={tplForm.status} onChange={(e) => setTplForm({ ...tplForm, status: e.target.value })}>
                        <option value="DRAFT">DRAFT</option>
                        <option value="APPROVED">APPROVED</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="form-label">Stage Weight</label>
                    <input type="number" min={0.1} step="0.1" className="input" value={tplForm.stageWeight} onChange={(e) => setTplForm({ ...tplForm, stageWeight: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label">Effective From</label>
                    <input type="date" className="input" value={tplForm.effectiveFrom} onChange={(e) => setTplForm({ ...tplForm, effectiveFrom: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Effective To</label>
                    <input type="date" className="input" value={tplForm.effectiveTo} onChange={(e) => setTplForm({ ...tplForm, effectiveTo: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="form-label">Required Skills (comma-separated)</label>
                  <input className="input" placeholder="e.g. HIGH_VOLTAGE, TORQUE_CERTIFIED" value={tplForm.requiredSkillsText} onChange={(e) => setTplForm({ ...tplForm, requiredSkillsText: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Prerequisite Operations (Ctrl/Cmd+Click to select)</label>
                  <select
                    multiple
                    className="input"
                    style={{ height: '72px' }}
                    value={tplForm.prerequisiteTemplateIds}
                    onChange={(e) =>
                      setTplForm({
                        ...tplForm,
                        prerequisiteTemplateIds: Array.from(e.target.selectedOptions).map((o) => o.value),
                      })
                    }
                  >
                    {templates
                      .filter((x) => String(x.templateId) !== String(editingTplId || ''))
                      .map((x) => (
                        <option key={x.templateId} value={x.templateId}>
                          #{x.sequenceNo} {x.operationCode} — {x.operationName}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Checklist Items (one per line, e.g. CHK-1:Verify motor torque)</label>
                  <textarea className="input" rows={2} value={tplForm.checklistText} onChange={(e) => setTplForm({ ...tplForm, checklistText: e.target.value })} />
                </div>
                <div style={{ display: 'flex', gap: '1.25rem', paddingTop: '0.25rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem' }}>
                    <input type="checkbox" checked={tplForm.isMandatory} onChange={(e) => setTplForm({ ...tplForm, isMandatory: e.target.checked })} /> Mandatory Operation
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem' }}>
                    <input type="checkbox" checked={tplForm.isQualityCheckpoint} onChange={(e) => setTplForm({ ...tplForm, isQualityCheckpoint: e.target.checked })} /> Quality Checkpoint
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTplModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">{editingTplId ? 'Update Template' : 'Save Template'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: OPERATION SEQUENCE VIEW */}
      {showSequenceModal && sequenceData && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '880px', width: '95vw' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Assembly Stage &amp; Operation Sequence</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowSequenceModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'grid', gap: '0.85rem' }}>
              {(sequenceData.stages || []).map((stg: any) => {
                const ops = (sequenceData.templates || []).filter((t: any) => String(t.stageId) === String(stg.stageId));
                return (
                  <div key={stg.stageId} className="card" style={{ padding: '0.9rem' }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.4rem' }}>
                      Stage {stg.sequenceNo}: {stg.stageCode} — {stg.stageName}
                    </div>
                    {ops.length === 0 ? (
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No operations linked to this stage</div>
                    ) : (
                      <div style={{ display: 'grid', gap: '0.35rem' }}>
                        {ops.map((op: any) => (
                          <div key={op.templateId} style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                            <span>
                              <strong>#{op.sequenceNo} {op.operationCode}</strong> — {op.operationName} ({op.expectedDurationMinutes}m)
                            </span>
                            <span className="badge badge-cyan">{op.workstation || 'Any Station'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="card" style={{ padding: '0.9rem' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.4rem' }}>Unstaged / General Operations</div>
                {(sequenceData.templates || [])
                  .filter((t: any) => !t.stageId)
                  .map((op: any) => (
                    <div key={op.templateId} style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between', padding: '0.2rem 0' }}>
                      <span><strong>#{op.sequenceNo} {op.operationCode}</strong> — {op.operationName}</span>
                      <span className="badge badge-indigo">{op.workstation || 'Any Station'}</span>
                    </div>
                  ))}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowSequenceModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CANCEL PRODUCTION PLAN */}
      {cancelPlanTarget && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '520px', width: '95%' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Cancel Production Plan</h3>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                  {cancelPlanTarget.planNumber} — {cancelPlanTarget.planName}
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCancelPlanTarget(null)} aria-label="Close">
                <X size={15} />
              </button>
            </div>
            <form onSubmit={submitPlanCancellation}>
              <div className="modal-body">
                <label className="form-label" htmlFor="plan-cancellation-reason">Cancellation Reason (required)</label>
                <textarea
                  id="plan-cancellation-reason"
                  className="input"
                  rows={3}
                  required
                  autoFocus
                  placeholder="Explain why this production plan is being cancelled"
                  value={cancelPlanReason}
                  onChange={(e) => setCancelPlanReason(e.target.value)}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setCancelPlanTarget(null)}>Keep Plan</button>
                <button type="submit" className="btn btn-rose" disabled={!cancelPlanReason.trim()}>Cancel Plan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE BOM VERSION */}
      {newBomVersionTarget && (
        <div className="modal-backdrop" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '480px', width: '95%' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Create New BOM Version</h3>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                  Clone {newBomVersionTarget.bomCode} (v{newBomVersionTarget.version}) as a draft version.
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNewBomVersionTarget(null)} aria-label="Close">
                <X size={15} />
              </button>
            </div>
            <form onSubmit={submitNewBomVersion}>
              <div className="modal-body">
                <label className="form-label" htmlFor="new-bom-version">New Version Number</label>
                <input
                  id="new-bom-version"
                  className="input"
                  required
                  autoFocus
                  value={newBomVersion}
                  onChange={(e) => setNewBomVersion(e.target.value)}
                  placeholder="e.g. 2.0"
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setNewBomVersionTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-cyan" disabled={!newBomVersion.trim()}>Create Version</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
