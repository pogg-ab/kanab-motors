import React, { useEffect, useState } from 'react';
import {
  X,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  PackageCheck,
  Play,
  Cpu,
  Wrench,
  FileText,
  Paperclip,
  Edit3,
  History,
} from 'lucide-react';
import { api } from '../../api/client';
import { formatApiError } from '../../utils/error';
import { EntityAttachmentsModal } from '../../components/EntityAttachmentsModal';

interface Props {
  orderId: string;
  onClose: () => void;
  onUpdated: () => void;
}

type DetailTab = 'overview' | 'materials' | 'reservations' | 'units' | 'jobCards';

export const ProductionOrderDetailModal: React.FC<Props> = ({ orderId, onClose, onUpdated }) => {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [order, setOrder] = useState<any>(null);
  const [availability, setAvailability] = useState<any>(null);
  const [availableSerials, setAvailableSerials] = useState<any[]>([]);
  const [vinHistory, setVinHistory] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [allItems, setAllItems] = useState<any[]>([]);
  const [bomsForItem, setBomsForItem] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [rejectReason, setRejectReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [allowPartialReserve, setAllowPartialReserve] = useState(false);
  const [reserveIdempotencyKey, setReserveIdempotencyKey] = useState(() => `RES-${orderId}-${Date.now()}`);

  const [showEditOrder, setShowEditOrder] = useState(false);
  const [editOrderForm, setEditOrderForm] = useState({
    bomId: '',
    plannedQuantity: 1,
    plannedStartDate: '',
    plannedCompletionDate: '',
    productionLine: '',
    priority: 'NORMAL',
    remarks: '',
  });

  const [excForm, setExcForm] = useState({
    exceptionType: 'PARTIAL_RELEASE',
    componentItemId: '',
    substituteItemId: '',
    reason: '',
  });

  const [vinEdits, setVinEdits] = useState<Record<string, { vinNumber: string; serialId: string }>>({});
  const [bulkVinsText, setBulkVinsText] = useState('');
  const [jcAssignEdits, setJcAssignEdits] = useState<Record<string, { assignedUserId: string; workstation: string }>>({});
  const [jcCompleteEdits, setJcCompleteEdits] = useState<Record<string, { comments: string; duration: string }>>({});
  const [showAttachments, setShowAttachments] = useState(false);

  const loadOrder = async () => {
    setLoading(true);
    setErr(null);
    try {
      const [ord, avail, serials, vHist, userList, itemRes, bomList] = await Promise.all([
        api.getProductionOrder(orderId),
        api.getOrderAvailability(orderId),
        api.getCkdSkdSerials({ serialType: 'VIN' }),
        api.getOrderVinHistory(orderId).catch(() => []),
        api.getUsers().catch(() => []),
        api.getItems({ limit: 500 }).catch(() => ({ items: [] })),
        api.getProductionBoms({ status: 'APPROVED' }).catch(() => []),
      ]);
      setOrder(ord);
      setAvailability(avail);
      setAvailableSerials((serials || []).filter((s: any) => ['RECEIVED', 'AVAILABLE'].includes(s.serialStatus)));
      setVinHistory(vHist || []);
      setUsers(Array.isArray(userList) ? userList : (userList as any)?.users || []);
      setAllItems((itemRes as any)?.items || []);
      setBomsForItem((bomList || []).filter((b: any) => String(b.itemId) === String(ord.itemId)));
      setEditOrderForm({
        bomId: String(ord.bomId),
        plannedQuantity: ord.plannedQuantity,
        plannedStartDate: ord.plannedStartDate,
        plannedCompletionDate: ord.plannedCompletionDate,
        productionLine: ord.productionLine || '',
        priority: ord.priority || 'NORMAL',
        remarks: ord.remarks || '',
      });
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  const runAction = async (fn: () => Promise<any>, successText: string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await fn();
      setMsg(successText);
      await loadOrder();
      onUpdated();
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !order) {
    return (
      <div className="modal-backdrop">
        <div className="modal-card" style={{ maxWidth: '960px', width: '95%', padding: '2rem' }}>
          Loading production order details...
        </div>
      </div>
    );
  }

  if (!order) return null;

  const isPreRelease = !['RELEASED', 'IN_PRODUCTION', 'COMPLETED', 'CANCELLED'].includes(order.status);
  const currentMaterials = (order.materials || []).filter((m: any) => m.isCurrent);
  const explosionRevision = currentMaterials[0]?.revisionNo || 1;

  const handleBulkAssignVins = async () => {
    const vins = bulkVinsText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const pendingUnits = (order.units || []).filter((u: any) => !u.vinNumber);
    if (vins.length === 0 || pendingUnits.length === 0) {
      setErr('Provide at least one VIN and ensure there are unassigned production units.');
      return;
    }
    const assignments = pendingUnits.slice(0, vins.length).map((u: any, idx: number) => ({
      productionUnitId: u.productionUnitId,
      vinNumber: vins[idx],
      reason: 'Bulk VIN assignment',
    }));
    await runAction(async () => {
      await api.bulkAssignOrderVins(order.orderId, assignments);
      setBulkVinsText('');
    }, `Assigned ${assignments.length} VIN(s) in bulk`);
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 1000 }}>
      <div
        className="modal-card"
        style={{
          maxWidth: '1220px',
          width: '96%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '1rem 1.25rem',
            borderBottom: '1px solid var(--border-color)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>{order.orderNumber}</h3>
              <span className="badge badge-cyan">{order.status}</span>
              <span className="badge badge-amber">{order.priority}</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              {order.item?.itemCode} — {order.item?.itemName} | BOM: {order.bom?.bomCode} (v{order.bomVersion}) | Qty: Planned{' '}
              <strong>{order.plannedQuantity}</strong> · Released {order.releasedQuantity} · Completed{' '}
              <strong>{order.completedQuantity}</strong> · Cancelled {order.cancelledQuantity} | Warehouse:{' '}
              {order.warehouse?.warehouseName}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
              Planned: {order.plannedStartDate} → {order.plannedCompletionDate} | Actual: {order.actualStartDate || '—'} →{' '}
              {order.actualCompletionDate || '—'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button className="btn btn-secondary" onClick={() => setShowAttachments(true)}>
              <Paperclip size={15} /> Attachments
            </button>
            <button className="btn btn-secondary" onClick={loadOrder} disabled={busy}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button className="btn btn-secondary" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            padding: '0.65rem 1.25rem',
            borderBottom: '1px solid var(--border-color)',
            flexWrap: 'wrap',
          }}
        >
          {[
            { id: 'overview', label: 'Overview & Lifecycle', icon: FileText },
            { id: 'materials', label: `BOM Explosion & Availability (${availability?.shortageCount || 0} shortages)`, icon: AlertTriangle },
            { id: 'reservations', label: `Reservations & Exceptions (${order.reservations?.length || 0})`, icon: PackageCheck },
            { id: 'units', label: `Production Units & VINs (${order.units?.length || 0})`, icon: Cpu },
            { id: 'jobCards', label: `Job Cards (${order.jobCards?.length || 0})`, icon: Wrench },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                className={`btn ${tab === t.id ? 'btn-cyan' : 'btn-secondary'}`}
                style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                onClick={() => setTab(t.id as DetailTab)}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1 }}>
          {err && <div className="alert alert-danger" style={{ marginBottom: '1rem' }}>{err}</div>}
          {msg && <div className="alert alert-success" style={{ marginBottom: '1rem' }}>{msg}</div>}

          {/* TAB 1: OVERVIEW & LIFECYCLE */}
          {tab === 'overview' && (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', padding: '0.75rem', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                {['DRAFT', 'PLANNED', 'SUBMITTED_FOR_APPROVAL', 'APPROVED', 'MATERIALS_RESERVED', 'RELEASED', 'IN_PRODUCTION', 'COMPLETED'].map((st) => (
                  <span
                    key={st}
                    style={{
                      padding: '0.25rem 0.6rem',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: order.status === st ? 'var(--accent-cyan)' : 'rgba(148,163,184,0.15)',
                      color: order.status === st ? '#081018' : 'var(--text-secondary)',
                    }}
                  >
                    {st}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                {isPreRelease && (
                  <button className="btn btn-secondary" onClick={() => setShowEditOrder(!showEditOrder)}>
                    <Edit3 size={15} /> {showEditOrder ? 'Close Edit' : 'Edit Order'}
                  </button>
                )}

                {['DRAFT', 'PLANNED'].includes(order.status) && (
                  <button
                    className="btn btn-cyan"
                    disabled={busy}
                    onClick={() => runAction(() => api.submitProductionOrder(order.orderId), 'Order submitted for approval')}
                  >
                    Submit for Approval
                  </button>
                )}

                {order.status === 'SUBMITTED_FOR_APPROVAL' && (
                  <>
                    <button
                      className="btn btn-emerald"
                      disabled={busy}
                      onClick={() => runAction(() => api.approveProductionOrder(order.orderId, 'Approved via Production UI'), 'Production order approved')}
                    >
                      <CheckCircle2 size={15} /> Approve Order
                    </button>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                      <input
                        className="form-input"
                        placeholder="Rejection reason..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        style={{ width: '200px' }}
                      />
                      <button
                        className="btn btn-rose"
                        disabled={busy || !rejectReason.trim()}
                        onClick={() => runAction(() => api.rejectProductionOrder(order.orderId, rejectReason), 'Order rejected back to PLANNED')}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}

                {['APPROVED', 'MATERIALS_RESERVED'].includes(order.status) && (
                  <button
                    className="btn btn-cyan"
                    disabled={busy}
                    onClick={() => runAction(() => api.releaseProductionOrder(order.orderId), 'Production order released & job cards generated')}
                  >
                    <Play size={15} /> Release to Assembly
                  </button>
                )}

                {!['COMPLETED', 'CANCELLED'].includes(order.status) && order.completedQuantity === 0 && (
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', marginLeft: 'auto' }}>
                    <input
                      className="form-input"
                      placeholder="Cancellation reason..."
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      style={{ width: '200px' }}
                    />
                    <button
                      className="btn btn-rose"
                      disabled={busy || !cancelReason.trim()}
                      onClick={() => runAction(() => api.cancelProductionOrder(order.orderId, cancelReason), 'Order cancelled & reservations released')}
                    >
                      Cancel Order
                    </button>
                  </div>
                )}
              </div>

              {showEditOrder && isPreRelease && (
                <div className="card" style={{ padding: '1rem', display: 'grid', gap: '0.65rem' }}>
                  <h4 style={{ margin: 0 }}>Edit Pre-Release Production Order (re-explodes BOM on qty/BOM change)</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                    <select
                      className="form-input"
                      value={editOrderForm.bomId}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, bomId: e.target.value })}
                    >
                      {bomsForItem.map((b: any) => (
                        <option key={b.bomId} value={b.bomId}>{b.bomCode} (v{b.version})</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      className="form-input"
                      value={editOrderForm.plannedQuantity}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, plannedQuantity: Number(e.target.value) })}
                    />
                    <select
                      className="form-input"
                      value={editOrderForm.priority}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, priority: e.target.value })}
                    >
                      <option value="NORMAL">NORMAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                    <input
                      type="date"
                      className="form-input"
                      value={editOrderForm.plannedStartDate}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, plannedStartDate: e.target.value })}
                    />
                    <input
                      type="date"
                      className="form-input"
                      value={editOrderForm.plannedCompletionDate}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, plannedCompletionDate: e.target.value })}
                    />
                    <input
                      className="form-input"
                      placeholder="Production Line"
                      value={editOrderForm.productionLine}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, productionLine: e.target.value })}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      className="form-input"
                      placeholder="Remarks"
                      value={editOrderForm.remarks}
                      onChange={(e) => setEditOrderForm({ ...editOrderForm, remarks: e.target.value })}
                      style={{ flex: 1 }}
                    />
                    <button
                      className="btn btn-cyan"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          await api.updateProductionOrder(order.orderId, editOrderForm);
                          setShowEditOrder(false);
                        }, 'Production order updated')
                      }
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              )}

              <div className="card" style={{ padding: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem 0' }}>Status Audit History</h4>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>From</th>
                      <th>To</th>
                      <th>By</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.statusHistory || []).map((h: any) => (
                      <tr key={h.historyId}>
                        <td>{new Date(h.changedAt).toLocaleString()}</td>
                        <td>{h.fromStatus || '—'}</td>
                        <td><span className="badge badge-cyan">{h.toStatus}</span></td>
                        <td>{h.changer?.fullName || h.changedBy}</td>
                        <td>{h.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: BOM EXPLOSION & AVAILABILITY */}
          {tab === 'materials' && availability && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <strong>BOM Explosion (Rev {explosionRevision}) & Inventory Availability</strong> — Warehouse: {availability.warehouseName}
                  {availability.allMandatoryAvailable ? (
                    <span className="badge badge-emerald" style={{ marginLeft: '0.75rem' }}>All Mandatory Available</span>
                  ) : (
                    <span className="badge badge-rose" style={{ marginLeft: '0.75rem' }}>Shortages Detected</span>
                  )}
                </div>
                <button className="btn btn-secondary" onClick={loadOrder} disabled={busy}>
                  <RefreshCw size={14} /> Refresh Availability
                </button>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>Per Veh</th>
                    <th>Gross</th>
                    <th>Wastage</th>
                    <th>Total Req</th>
                    <th>Eligible Avail</th>
                    <th>Reserved</th>
                    <th>Shortage</th>
                    <th>Status / Warehouse Breakdown</th>
                  </tr>
                </thead>
                <tbody>
                  {(availability.components || []).map((c: any) => {
                    const mat = currentMaterials.find(
                      (m: any) =>
                        String(m.componentItemId) === String(c.componentItemId) &&
                        (m.specification || '') === (c.specification || ''),
                    );
                    return (
                      <tr key={c.componentItemId + (c.specification || '')}>
                        <td>
                          <strong>{c.componentCode}</strong> — {c.componentName}
                          {c.specification && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Spec: {c.specification}</div>}
                          {c.isCritical && <span className="badge badge-amber" style={{ marginRight: '0.3rem' }}>Critical</span>}
                          {c.isOptional && <span className="badge badge-secondary">Optional</span>}
                        </td>
                        <td>{mat ? Number(mat.qtyPerVehicle) : '—'}</td>
                        <td>{mat ? Number(mat.grossRequirement) : '—'}</td>
                        <td>{mat ? `${Number(mat.wastageQuantity)} (${Number(mat.wastagePercent)}%)` : '—'}</td>
                        <td><strong>{c.requiredQuantity}</strong> {c.uomName}</td>
                        <td>
                          {c.eligibleAvailableQuantity}
                          {c.availableSerialCount !== undefined && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                              Serials Avail: {c.availableSerialCount}
                            </div>
                          )}
                        </td>
                        <td>{c.alreadyReservedForThisOrder}</td>
                        <td style={{ color: c.shortageQuantity > 0 ? 'var(--accent-rose)' : 'inherit', fontWeight: 700 }}>
                          {c.shortageQuantity}
                        </td>
                        <td>
                          <span className={`badge ${c.status === 'RESERVED' ? 'badge-emerald' : c.status === 'AVAILABLE' ? 'badge-cyan' : 'badge-rose'}`}>
                            {c.status}
                          </span>
                          {c.shortageReasons?.length > 0 && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--accent-rose)', marginTop: '0.2rem' }}>
                              {c.shortageReasons.join(', ')}
                            </div>
                          )}
                          {(c.sourceWarehouses || []).map((sw: any) => (
                            <div key={sw.warehouseId} style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                              {sw.warehouseName} ({sw.classification}): avail {sw.available} / elig {sw.eligible}
                            </div>
                          ))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: RESERVATIONS & EXCEPTIONS */}
          {tab === 'reservations' && (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {['APPROVED', 'MATERIALS_RESERVED'].includes(order.status) && (
                <div className="card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                    <input
                      type="checkbox"
                      checked={allowPartialReserve}
                      onChange={(e) => setAllowPartialReserve(e.target.checked)}
                    />
                    Allow partial reservation if some components are short
                  </label>
                  <button
                    className="btn btn-cyan"
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        await api.reserveOrderMaterials(order.orderId, {
                          allowPartial: allowPartialReserve,
                          idempotencyKey: reserveIdempotencyKey,
                        });
                        setReserveIdempotencyKey(`RES-${order.orderId}-${Date.now()}`);
                      }, 'Materials reserved transactionally in Inventory')
                    }
                  >
                    <PackageCheck size={15} /> Reserve Materials Now
                  </button>
                </div>
              )}

              <div className="card" style={{ padding: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem 0' }}>Material Reservations</h4>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Component</th>
                      <th>Qty Reserved</th>
                      <th>Serial</th>
                      <th>Status</th>
                      <th>Reserved At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.reservations || []).map((r: any) => (
                      <tr key={r.reservationId}>
                        <td>{r.componentItem?.itemCode} — {r.componentItem?.itemName}</td>
                        <td>{r.reservedQuantity}</td>
                        <td>{r.serial?.serialNumber || '—'}</td>
                        <td><span className={`badge ${r.status === 'ACTIVE' ? 'badge-emerald' : 'badge-secondary'}`}>{r.status}</span></td>
                        <td>{new Date(r.reservedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                    {(!order.reservations || order.reservations.length === 0) && (
                      <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No material reservations yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="card" style={{ padding: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem 0' }}>Authorized Release / Substitution Exceptions</h4>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                  <select
                    className="form-input"
                    value={excForm.exceptionType}
                    onChange={(e) => setExcForm({ ...excForm, exceptionType: e.target.value })}
                    style={{ width: '210px' }}
                  >
                    <option value="PARTIAL_RELEASE">PARTIAL_RELEASE</option>
                    <option value="MATERIAL_SUBSTITUTION">MATERIAL_SUBSTITUTION</option>
                    <option value="AMENDMENT">AMENDMENT</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                  {excForm.exceptionType === 'MATERIAL_SUBSTITUTION' && (
                    <>
                      <select
                        className="form-input"
                        value={excForm.componentItemId}
                        onChange={(e) => setExcForm({ ...excForm, componentItemId: e.target.value })}
                        style={{ width: '200px' }}
                      >
                        <option value="">-- Original Component --</option>
                        {currentMaterials.map((m: any) => (
                          <option key={m.componentItemId} value={m.componentItemId}>
                            {m.componentItem?.itemCode} — {m.componentItem?.itemName}
                          </option>
                        ))}
                      </select>
                      <select
                        className="form-input"
                        value={excForm.substituteItemId}
                        onChange={(e) => setExcForm({ ...excForm, substituteItemId: e.target.value })}
                        style={{ width: '200px' }}
                      >
                        <option value="">-- Substitute Component --</option>
                        {allItems.map((it: any) => (
                          <option key={it.itemId} value={it.itemId}>
                            {it.itemCode} — {it.itemName}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <input
                    className="form-input"
                    placeholder="Exception authorization reason..."
                    value={excForm.reason}
                    onChange={(e) => setExcForm({ ...excForm, reason: e.target.value })}
                    style={{ flex: 1, minWidth: '200px' }}
                  />
                  <button
                    className="btn btn-amber"
                    disabled={busy || !excForm.reason.trim()}
                    onClick={() =>
                      runAction(
                        async () => {
                          await api.recordOrderException(order.orderId, {
                            exceptionType: excForm.exceptionType,
                            componentItemId: excForm.componentItemId || undefined,
                            substituteItemId: excForm.substituteItemId || undefined,
                            reason: excForm.reason,
                          });
                          setExcForm({ exceptionType: 'PARTIAL_RELEASE', componentItemId: '', substituteItemId: '', reason: '' });
                        },
                        'Exception recorded & authorized',
                      )
                    }
                  >
                    Record Exception
                  </button>
                </div>
                {(order.exceptions || []).map((ex: any) => (
                  <div key={ex.exceptionId} style={{ fontSize: '0.82rem', padding: '0.4rem 0', borderTop: '1px solid var(--border-color)' }}>
                    <strong>{ex.exceptionType}</strong>: {ex.reason}
                    {ex.componentItem && ` | ${ex.componentItem.itemCode} → ${ex.substituteItem?.itemCode || 'N/A'}`} (
                    {new Date(ex.createdAt).toLocaleString()})
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: PRODUCTION UNITS & VIN ASSIGNMENT */}
          {tab === 'units' && (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>Production Units ({order.units?.length || 0} / {order.plannedQuantity})</strong>
                <button
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => runAction(() => api.generateProductionUnits(order.orderId), 'Production units synchronized')}
                >
                  Generate Units
                </button>
              </div>

              <div className="card" style={{ padding: '0.85rem', display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  className="form-input"
                  placeholder="Bulk VINs (comma or space separated, assigned to unassigned units in order)..."
                  value={bulkVinsText}
                  onChange={(e) => setBulkVinsText(e.target.value)}
                  style={{ flex: 1, minWidth: '280px' }}
                />
                <button className="btn btn-cyan" disabled={busy || !bulkVinsText.trim()} onClick={handleBulkAssignVins}>
                  Bulk Assign VINs
                </button>
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>Unit Code</th>
                    <th>Status</th>
                    <th>Assigned VIN/Chassis</th>
                    <th>Assign / Reassign VIN</th>
                    <th>Completion</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.units || []).map((u: any) => {
                    const edit = vinEdits[u.productionUnitId] || { vinNumber: u.vinNumber || '', serialId: '' };
                    return (
                      <tr key={u.productionUnitId}>
                        <td><strong>{u.unitCode}</strong></td>
                        <td><span className="badge badge-cyan">{u.status}</span></td>
                        <td>{u.vinNumber || <span style={{ color: 'var(--text-secondary)' }}>Unassigned</span>}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                            <select
                              className="form-input"
                              style={{ width: '160px' }}
                              value={edit.serialId}
                              onChange={(e) =>
                                setVinEdits({
                                  ...vinEdits,
                                  [u.productionUnitId]: { ...edit, serialId: e.target.value, vinNumber: '' },
                                })
                              }
                            >
                              <option value="">-- WP1 Import VIN --</option>
                              {availableSerials.map((s: any) => (
                                <option key={s.serialId} value={s.serialId}>
                                  {s.serialNumber} ({s.batch?.batchCode || 'Batch'})
                                </option>
                              ))}
                            </select>
                            <input
                              className="form-input"
                              placeholder="Or manual VIN..."
                              style={{ width: '140px' }}
                              value={edit.vinNumber}
                              disabled={Boolean(edit.serialId)}
                              onChange={(e) =>
                                setVinEdits({
                                  ...vinEdits,
                                  [u.productionUnitId]: { ...edit, vinNumber: e.target.value, serialId: '' },
                                })
                              }
                            />
                            <button
                              className="btn btn-cyan"
                              disabled={busy || (!edit.serialId && !edit.vinNumber.trim())}
                              onClick={() =>
                                runAction(
                                  () =>
                                    api.assignUnitVin(u.productionUnitId, {
                                      serialId: edit.serialId || undefined,
                                      vinNumber: edit.vinNumber || undefined,
                                    }),
                                  `VIN assigned to ${u.unitCode}`,
                                )
                              }
                            >
                              Assign
                            </button>
                          </div>
                        </td>
                        <td>
                          {u.status !== 'COMPLETED' && ['RELEASED', 'IN_PRODUCTION'].includes(order.status) && (
                            <button
                              className="btn btn-emerald"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => api.completeOrderUnits(order.orderId, [u.productionUnitId]),
                                  `Unit ${u.unitCode} marked completed`,
                                )
                              }
                            >
                              Complete Unit
                            </button>
                          )}
                          {u.status === 'COMPLETED' && <span className="badge badge-emerald">Done</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="card" style={{ padding: '1rem' }}>
                <h4 style={{ margin: '0 0 0.65rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <History size={15} /> VIN Assignment History
                </h4>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Unit</th>
                      <th>Action</th>
                      <th>Previous VIN</th>
                      <th>New VIN</th>
                      <th>Changed By</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vinHistory.map((vh: any) => (
                      <tr key={vh.vinHistoryId}>
                        <td>{vh.productionUnit?.unitCode || vh.productionUnitId}</td>
                        <td><span className="badge badge-secondary">{vh.action}</span></td>
                        <td>{vh.previousVin || '—'}</td>
                        <td><strong>{vh.newVin || '—'}</strong></td>
                        <td>{vh.changer?.fullName || vh.changedBy}</td>
                        <td>{new Date(vh.changedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                    {vinHistory.length === 0 && (
                      <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No VIN assignments recorded yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: JOB CARDS */}
          {tab === 'jobCards' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <strong>Job Cards</strong>
                {['RELEASED', 'IN_PRODUCTION'].includes(order.status) && (
                  <button
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => runAction(() => api.generateJobCardsForOrder(order.orderId), 'Job cards generated from operation templates')}
                  >
                    Sync / Generate Job Cards
                  </button>
                )}
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Job Card #</th>
                    <th>Seq</th>
                    <th>Operation</th>
                    <th>Unit / VIN</th>
                    <th>Assign Personnel & Workstation</th>
                    <th>Status</th>
                    <th>Execution & Completion</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.jobCards || []).map((jc: any) => {
                    const aEdit = jcAssignEdits[jc.jobCardId] || {
                      assignedUserId: jc.assignedUserId ? String(jc.assignedUserId) : '',
                      workstation: jc.workstation || '',
                    };
                    const cEdit = jcCompleteEdits[jc.jobCardId] || { comments: '', duration: '' };
                    return (
                      <tr key={jc.jobCardId}>
                        <td><strong>{jc.jobCardNumber}</strong></td>
                        <td>{jc.sequenceNo}</td>
                        <td>
                          {jc.operationCode} — {jc.operationName}
                          {jc.isQualityCheckpoint && <span className="badge badge-amber" style={{ marginLeft: '0.35rem' }}>QC</span>}
                        </td>
                        <td>{jc.productionUnit ? `${jc.productionUnit.unitCode} (${jc.productionUnit.vinNumber || 'No VIN'})` : 'Order-Level'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                            <select
                              className="form-input"
                              style={{ width: '130px' }}
                              value={aEdit.assignedUserId}
                              onChange={(e) =>
                                setJcAssignEdits({
                                  ...jcAssignEdits,
                                  [jc.jobCardId]: { ...aEdit, assignedUserId: e.target.value },
                                })
                              }
                            >
                              <option value="">-- Assignee --</option>
                              {users.map((usr: any) => (
                                <option key={usr.userId} value={usr.userId}>{usr.fullName || usr.username}</option>
                              ))}
                            </select>
                            <input
                              className="form-input"
                              placeholder="Station"
                              style={{ width: '95px' }}
                              value={aEdit.workstation}
                              onChange={(e) =>
                                setJcAssignEdits({
                                  ...jcAssignEdits,
                                  [jc.jobCardId]: { ...aEdit, workstation: e.target.value },
                                })
                              }
                            />
                            <button
                              className="btn btn-secondary"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () =>
                                    api.assignJobCard(jc.jobCardId, {
                                      assignedUserId: aEdit.assignedUserId ? Number(aEdit.assignedUserId) : undefined,
                                      workstation: aEdit.workstation || undefined,
                                    }),
                                  `${jc.jobCardNumber} assigned`,
                                )
                              }
                            >
                              Assign
                            </button>
                          </div>
                        </td>
                        <td><span className="badge badge-cyan">{jc.status}</span></td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
                            {['PENDING', 'ASSIGNED', 'ON_HOLD'].includes(jc.status) && (
                              <button
                                className="btn btn-cyan"
                                disabled={busy}
                                onClick={() => runAction(() => api.updateJobCardStatus(jc.jobCardId, { status: 'IN_PROGRESS' }), `${jc.jobCardNumber} started`)}
                              >
                                Start
                              </button>
                            )}
                            {jc.status === 'IN_PROGRESS' && (
                              <>
                                <button
                                  className="btn btn-amber"
                                  disabled={busy}
                                  onClick={() => runAction(() => api.updateJobCardStatus(jc.jobCardId, { status: 'ON_HOLD' }), `${jc.jobCardNumber} put on hold`)}
                                >
                                  Hold
                                </button>
                                <input
                                  className="form-input"
                                  placeholder="Comments..."
                                  style={{ width: '110px' }}
                                  value={cEdit.comments}
                                  onChange={(e) =>
                                    setJcCompleteEdits({
                                      ...jcCompleteEdits,
                                      [jc.jobCardId]: { ...cEdit, comments: e.target.value },
                                    })
                                  }
                                />
                                <input
                                  type="number"
                                  min={1}
                                  className="form-input"
                                  placeholder="Min"
                                  style={{ width: '65px' }}
                                  value={cEdit.duration}
                                  onChange={(e) =>
                                    setJcCompleteEdits({
                                      ...jcCompleteEdits,
                                      [jc.jobCardId]: { ...cEdit, duration: e.target.value },
                                    })
                                  }
                                />
                                <button
                                  className="btn btn-emerald"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(
                                      () =>
                                        api.updateJobCardStatus(jc.jobCardId, {
                                          status: 'COMPLETED',
                                          completionComments: cEdit.comments || 'Completed',
                                          actualDurationMinutes: cEdit.duration ? Number(cEdit.duration) : undefined,
                                        }),
                                      `${jc.jobCardNumber} completed`,
                                    )
                                  }
                                >
                                  Complete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {(!order.jobCards || order.jobCards.length === 0) && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No job cards generated yet (released orders generate job cards from Operation Templates)</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showAttachments && (
        <EntityAttachmentsModal
          isOpen={showAttachments}
          entityType="production_order"
          entityId={order.orderId}
          title={`Attachments — ${order.orderNumber}`}
          onClose={() => setShowAttachments(false)}
        />
      )}
    </div>
  );
};
