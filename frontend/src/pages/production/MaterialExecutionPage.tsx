import React, { useEffect, useState } from 'react';
import {
  Boxes,
  ClipboardCheck,
  Truck,
  Wrench,
  RotateCcw,
  BarChart3,
  Plus,
  AlertTriangle,
  CheckCircle2,
  X,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../api/client';

type Wp3Tab =
  | 'requirements'
  | 'picking'
  | 'satellite'
  | 'tools'
  | 'consumption'
  | 'reports';

export const MaterialExecutionPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Wp3Tab>('requirements');
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const [orderSummary, setOrderSummary] = useState<any>(null);
  const [reservations, setReservations] = useState<any[]>([]);
  const [pickingLists, setPickingLists] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [satelliteStores, setSatelliteStores] = useState<any[]>([]);
  const [replenishmentAlerts, setReplenishmentAlerts] = useState<any[]>([]);
  const [lineTransfers, setLineTransfers] = useState<any[]>([]);
  const [tools, setTools] = useState<any[]>([]);
  const [consumptions, setConsumptions] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [losses, setLosses] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [reports, setReports] = useState<any>(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Forms
  const [suppForm, setSuppForm] = useState({ componentItemId: '', quantity: 1, reason: '' });
  const [resForm, setResForm] = useState({ componentItemId: '', warehouseId: '', quantity: 1, strategy: 'FIFO', materialId: '' });
  const [pickForm, setPickForm] = useState({ sourceWarehouseId: '', destinationWarehouseId: '', destinationLine: '', priority: 'NORMAL', scopeType: 'ORDER' });
  const [satForm, setSatForm] = useState({ warehouseId: '', storeRole: 'SATELLITE_STORE', productionLine: '', workstation: '', minQuantity: 5, maxQuantity: 50, reorderQuantity: 20 });
  const [trfForm, setTrfForm] = useState({ sourceWarehouseId: '', destinationWarehouseId: '', componentItemId: '', requestedQuantity: 1, productionLine: '', isReplenishmentRequest: false });
  const [toolForm, setToolForm] = useState({ toolItemId: '', toolSerialCode: '', warehouseId: '', employeeUserId: '', workstation: '', quantity: 1 });
  const [consForm, setConsForm] = useState({ issueLineId: '', componentItemId: '', warehouseId: '', consumedQuantity: 1 });
  const [retForm, setRetForm] = useState({ issueLineId: '', componentItemId: '', sourceWarehouseId: '', destinationWarehouseId: '', returnedQuantity: 1, condition: 'GOOD', reason: '' });
  const [lossForm, setLossForm] = useState({ issueLineId: '', componentItemId: '', warehouseId: '', quantity: 1, lossCategory: 'DAMAGED_ASSEMBLY', reason: '', replacementRequested: false });

  const loadBase = async () => {
    setLoading(true);
    try {
      const [ordList, whList, itemList, usrList] = await Promise.all([
        api.getProductionOrders().catch(() => []),
        api.getWarehouses().catch(() => []),
        api.getItems().catch(() => []),
        api.getUsers().catch(() => []),
      ]);
      setOrders(ordList);
      setWarehouses(whList);
      setItems(Array.isArray(itemList) ? itemList : (itemList?.items || []));
      setUsers(usrList);
      if (ordList.length > 0 && !selectedOrderId) {
        setSelectedOrderId(String(ordList[0].orderId));
      }
    } catch (e: any) {
      setErrorMsg(e?.response?.data?.message || 'Failed to load base data');
    } finally {
      setLoading(false);
    }
  };

  const loadTabData = async (oid = selectedOrderId) => {
    try {
      const [
        summaryData,
        resList,
        pickList,
        issList,
        satList,
        alertList,
        trfList,
        toolList,
        consList,
        retList,
        lossList,
        movList,
        repData,
      ] = await Promise.all([
        oid ? api.getWp3OrderMaterialsSummary(oid).catch(() => null) : Promise.resolve(null),
        api.listWp3Reservations(oid || undefined).catch(() => []),
        api.listWp3PickingLists(oid || undefined).catch(() => []),
        api.listWp3Issues(oid || undefined).catch(() => []),
        api.listWp3SatelliteStores().catch(() => []),
        api.getWp3ReplenishmentAlerts().catch(() => []),
        api.listWp3LineTransfers().catch(() => []),
        api.listWp3Tools().catch(() => []),
        api.listWp3Consumptions(oid || undefined).catch(() => []),
        api.listWp3Returns(oid || undefined).catch(() => []),
        api.listWp3Losses(oid || undefined).catch(() => []),
        api.getWp3Movements(oid ? { orderId: oid } : undefined).catch(() => []),
        api.getWp3Reports(oid || undefined).catch(() => null),
      ]);
      setOrderSummary(summaryData);
      setReservations(resList);
      setPickingLists(pickList);
      setIssues(issList);
      setSatelliteStores(satList);
      setReplenishmentAlerts(alertList);
      setLineTransfers(trfList);
      setTools(toolList);
      setConsumptions(consList);
      setReturns(retList);
      setLosses(lossList);
      setMovements(movList);
      setReports(repData);
    } catch (e: any) {
      setErrorMsg(e?.response?.data?.message || 'Failed to load WP3 data');
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  useEffect(() => {
    if (selectedOrderId) {
      loadTabData(selectedOrderId);
    } else {
      loadTabData('');
    }
  }, [selectedOrderId]);

  const runAction = async (fn: () => Promise<any>, okText: string) => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await fn();
      setSuccessMsg(okText);
      await loadTabData(selectedOrderId);
    } catch (e: any) {
      const m = e?.response?.data?.message;
      setErrorMsg(Array.isArray(m) ? m.join(', ') : m || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ key: Wp3Tab; label: string; icon: any }> = [
    { key: 'requirements', label: '1. Requirements & Reservations', icon: Boxes },
    { key: 'picking', label: '2. Picking & Issuance', icon: ClipboardCheck },
    { key: 'satellite', label: '3. Satellite Stores & Transfers', icon: Truck },
    { key: 'tools', label: '4. Tools Custody', icon: Wrench },
    { key: 'consumption', label: '5. Consumption, Returns & Losses', icon: RotateCcw },
    { key: 'reports', label: '6. Traceability & Variance', icon: BarChart3 },
  ];

  const allIssueLines = issues.flatMap((i) =>
    (i.lines || []).map((l: any) => ({ ...l, issueNumber: i.issueNumber, sourceWarehouseId: i.sourceWarehouseId, destinationWarehouseId: i.destinationWarehouseId })),
  );

  return (
    <div style={{ padding: '1.5rem', maxWidth: '1440px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Boxes size={22} color="#06b6d4" />
            Material Reservation, Kitting, Line Feeding & Satellite Stores
          </h1>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
            Picking lists, atomic reservations, warehouse issuance, satellite stores, consumption, returns, losses & variance reporting.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <select
            className="input"
            style={{ minWidth: '260px' }}
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
          >
            <option value="">All Production Orders</option>
            {orders.map((o) => (
              <option key={o.orderId} value={o.orderId}>
                {o.orderNumber} — {o.item?.itemName || 'Vehicle'} ({o.status})
              </option>
            ))}
          </select>
          <button className="btn btn-secondary btn-sm" onClick={() => loadTabData(selectedOrderId)}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Banners */}
      {errorMsg && (
        <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)', color: '#f87171', padding: '0.7rem 1rem', borderRadius: '8px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
            <AlertTriangle size={16} /> {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}><X size={15} /></button>
        </div>
      )}
      {successMsg && (
        <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.4)', color: '#34d399', padding: '0.7rem 1rem', borderRadius: '8px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem' }}>
            <CheckCircle2 size={16} /> {successMsg}
          </span>
          <button onClick={() => setSuccessMsg(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}><X size={15} /></button>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              className={`btn btn-sm ${active ? 'btn-cyan' : 'btn-secondary'}`}
              onClick={() => setActiveTab(t.key)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: REQUIREMENTS & RESERVATIONS */}
      {activeTab === 'requirements' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Order Material Requirements & Balances</h3>
            {!selectedOrderId ? (
              <p style={{ color: 'var(--text-muted)' }}>Select a Production Order above to view material requirements.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Component</th>
                      <th>Required</th>
                      <th>Reserved</th>
                      <th>Issued</th>
                      <th>Returned</th>
                      <th>Net Issued</th>
                      <th>Consumed</th>
                      <th>Damaged</th>
                      <th>Outstanding</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(orderSummary?.materials || []).map((m: any) => (
                      <tr key={m.materialId}>
                        <td><strong>{m.itemCode}</strong> — {m.itemName}</td>
                        <td>{m.requiredQuantity}</td>
                        <td>{m.reservedQuantity}</td>
                        <td>{m.totalIssuedQuantity}</td>
                        <td>{m.returnedQuantity}</td>
                        <td><strong>{m.netIssuedQuantity}</strong></td>
                        <td>{m.consumedQuantity}</td>
                        <td>{m.damagedQuantity}</td>
                        <td><span className="badge badge-amber">{m.outstandingToIssue}</span></td>
                        <td>{m.isSupplementary ? <span className="badge badge-purple">Supplementary</span> : 'BOM'}</td>
                      </tr>
                    ))}
                    {(orderSummary?.materials || []).length === 0 && (
                      <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No BOM material requirements found for this order.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
            {/* Atomic Reserve Form */}
            <div className="card" style={{ padding: '1rem' }}>
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Atomic Material Reservation (FIFO/FEFO/Batch)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <select className="input" value={resForm.componentItemId} onChange={(e) => setResForm({ ...resForm, componentItemId: e.target.value })}>
                  <option value="">-- Select Component --</option>
                  {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
                </select>
                <select className="input" value={resForm.warehouseId} onChange={(e) => setResForm({ ...resForm, warehouseId: e.target.value })}>
                  <option value="">-- Select Eligible Warehouse (Production/Satellite) --</option>
                  {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName} ({w.warehouseClassification})</option>)}
                </select>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <input type="number" min={1} className="input" placeholder="Qty" value={resForm.quantity} onChange={(e) => setResForm({ ...resForm, quantity: Number(e.target.value) })} />
                  <select className="input" value={resForm.strategy} onChange={(e) => setResForm({ ...resForm, strategy: e.target.value })}>
                    <option value="FIFO">FIFO</option>
                    <option value="FEFO">FEFO</option>
                    <option value="BATCH">Specific Batch</option>
                    <option value="SERIAL">Specific Serial</option>
                  </select>
                </div>
                <button
                  className="btn btn-cyan"
                  disabled={submitting || !selectedOrderId || !resForm.componentItemId || !resForm.warehouseId}
                  onClick={() =>
                    runAction(
                      () => api.reserveWp3MaterialAtomic(selectedOrderId, {
                        componentItemId: resForm.componentItemId,
                        warehouseId: Number(resForm.warehouseId),
                        quantity: resForm.quantity,
                        strategy: resForm.strategy,
                      }),
                      'Material reserved atomically',
                    )
                  }
                >
                  <Plus size={14} /> Reserve Stock Atomically
                </button>
              </div>
            </div>

            {/* Supplementary Material Form */}
            <div className="card" style={{ padding: '1rem' }}>
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Add Supplementary Material (Non-BOM Consumable)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <select className="input" value={suppForm.componentItemId} onChange={(e) => setSuppForm({ ...suppForm, componentItemId: e.target.value })}>
                  <option value="">-- Select Consumable / Item --</option>
                  {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
                </select>
                <input type="number" min={1} className="input" placeholder="Quantity" value={suppForm.quantity} onChange={(e) => setSuppForm({ ...suppForm, quantity: Number(e.target.value) })} />
                <input className="input" placeholder="Reason / Authorization note" value={suppForm.reason} onChange={(e) => setSuppForm({ ...suppForm, reason: e.target.value })} />
                <button
                  className="btn btn-secondary"
                  disabled={!selectedOrderId || !suppForm.componentItemId || !suppForm.reason}
                  onClick={() =>
                    runAction(
                      () => api.addWp3SupplementaryMaterial(selectedOrderId, suppForm),
                      'Supplementary material added',
                    )
                  }
                >
                  <Plus size={14} /> Add Supplementary Requirement
                </button>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Active & Historical Reservations</h3>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Order</th>
                  <th>Component</th>
                  <th>Warehouse</th>
                  <th>Strategy</th>
                  <th>Reserved</th>
                  <th>Picked</th>
                  <th>Issued</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((r) => (
                  <tr key={r.reservationId}>
                    <td>#{r.reservationId}</td>
                    <td>{r.order?.orderNumber}</td>
                    <td>{r.componentItem?.itemCode} — {r.componentItem?.itemName}</td>
                    <td>{r.warehouse?.warehouseName}</td>
                    <td>{r.reservationStrategy || 'FIFO'}</td>
                    <td>{r.reservedQuantity}</td>
                    <td>{r.pickedQuantity || 0}</td>
                    <td>{r.issuedQuantity || 0}</td>
                    <td><span className="badge badge-cyan">{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PICKING & ISSUANCE */}
      {activeTab === 'picking' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Generate Picking List from Reservations</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
              <select className="input" value={pickForm.sourceWarehouseId} onChange={(e) => setPickForm({ ...pickForm, sourceWarehouseId: e.target.value })}>
                <option value="">-- Source Warehouse --</option>
                {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
              </select>
              <select className="input" value={pickForm.destinationWarehouseId} onChange={(e) => setPickForm({ ...pickForm, destinationWarehouseId: e.target.value })}>
                <option value="">-- Destination Satellite Store (Optional) --</option>
                {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
              </select>
              <input className="input" placeholder="Destination Line (e.g. Line A)" value={pickForm.destinationLine} onChange={(e) => setPickForm({ ...pickForm, destinationLine: e.target.value })} />
              <select className="input" value={pickForm.priority} onChange={(e) => setPickForm({ ...pickForm, priority: e.target.value })}>
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
              <button
                className="btn btn-cyan"
                disabled={!selectedOrderId || !pickForm.sourceWarehouseId}
                onClick={() =>
                  runAction(
                    () => api.generateWp3PickingList({
                      orderId: selectedOrderId,
                      sourceWarehouseId: Number(pickForm.sourceWarehouseId),
                      destinationWarehouseId: pickForm.destinationWarehouseId ? Number(pickForm.destinationWarehouseId) : undefined,
                      destinationLine: pickForm.destinationLine,
                      priority: pickForm.priority,
                      scopeType: pickForm.scopeType,
                    }),
                    'Picking list generated',
                  )
                }
              >
                Generate Picking List
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Picking Lists</h3>
            {pickingLists.map((p) => (
              <div key={p.pickingListId} style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.85rem', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong>{p.pickingNumber}</strong> — Order: {p.order?.orderNumber} | Source: {p.sourceWarehouse?.warehouseName} | Dest: {p.destinationWarehouse?.warehouseName || p.destinationLine || 'Assembly'}
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <span className="badge badge-cyan">{p.status}</span>
                    {p.status !== 'CANCELLED' && p.status !== 'FULLY_PICKED' && (
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() =>
                          runAction(
                            () => api.updateWp3PickingProgress(
                              p.pickingListId,
                              (p.lines || []).map((l: any) => ({ pickingLineId: l.pickingLineId, pickedQuantity: Number(l.reservedQuantity) })),
                            ),
                            `Marked ${p.pickingNumber} fully picked`,
                          )
                        }
                      >
                        Mark All Picked
                      </button>
                    )}
                    {(p.status === 'PARTIALLY_PICKED' || p.status === 'FULLY_PICKED') &&
                      (p.lines || []).some((l: any) => Number(l.pickedQuantity) > Number(l.issuedQuantity || 0)) && (
                      <button
                        className="btn btn-sm btn-cyan"
                        disabled={submitting}
                        onClick={() =>
                          runAction(
                            () => api.issueWp3Materials({
                              orderId: p.orderId,
                              pickingListId: p.pickingListId,
                              sourceWarehouseId: p.sourceWarehouseId,
                              destinationWarehouseId: p.destinationWarehouseId,
                              destinationLine: p.destinationLine,
                              lines: (p.lines || [])
                                .filter((l: any) => Number(l.pickedQuantity) > Number(l.issuedQuantity || 0))
                                .map((l: any) => ({
                                  pickingLineId: l.pickingLineId,
                                  reservationId: l.reservationId,
                                  materialId: l.materialId,
                                  componentItemId: l.componentItemId,
                                  batchId: l.batchId,
                                  serialId: l.serialId,
                                  issuedQuantity: Number(l.pickedQuantity) - Number(l.issuedQuantity || 0),
                                })),
                            }),
                            `Issued materials for ${p.pickingNumber}`,
                          )
                        }
                      >
                        Issue Picked Materials
                      </button>
                    )}
                    {(p.lines || []).length > 0 &&
                      (p.lines || []).every((l: any) => Number(l.issuedQuantity || 0) >= Number(l.reservedQuantity || 0)) && (
                        <span className="badge badge-green">FULLY_ISSUED</span>
                    )}
                  </div>
                </div>
                <table className="table">
                  <thead>
                    <tr><th>Item</th><th>Reserved</th><th>Picked</th><th>Issued</th><th>Barcode</th></tr>
                  </thead>
                  <tbody>
                    {(p.lines || []).map((l: any) => (
                      <tr key={l.pickingLineId}>
                        <td>{l.componentItem?.itemCode} — {l.componentItem?.itemName}</td>
                        <td>{l.reservedQuantity}</td>
                        <td>{l.pickedQuantity}</td>
                        <td>{l.issuedQuantity}</td>
                        <td><code>{l.barcodeRef}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Material Issue Vouchers</h3>
            <table className="table">
              <thead>
                <tr><th>Issue #</th><th>Order</th><th>Source → Dest</th><th>Lines</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {issues.map((i) => (
                  <tr key={i.issueId}>
                    <td><strong>{i.issueNumber}</strong></td>
                    <td>{i.order?.orderNumber}</td>
                    <td>{i.sourceWarehouse?.warehouseName} → {i.destinationWarehouse?.warehouseName || i.destinationLine}</td>
                    <td>{(i.lines || []).map((l: any) => `${l.componentItem?.itemCode} (${l.issuedQuantity})`).join(', ')}</td>
                    <td><span className={`badge ${i.status === 'REVERSED' ? 'badge-red' : 'badge-green'}`}>{i.status}</span></td>
                    <td>
                      {i.status === 'POSTED' && (
                        <button
                          className="btn btn-sm btn-secondary"
                          onClick={() => runAction(() => api.reverseWp3Issue(i.issueId, 'Operator reversal'), `Reversed ${i.issueNumber}`)}
                        >
                          Reverse
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SATELLITE STORES & TRANSFERS */}
      {activeTab === 'satellite' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {replenishmentAlerts.length > 0 && (
            <div className="card" style={{ padding: '1rem', borderColor: 'rgba(245,158,11,0.5)' }}>
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '0.98rem', color: '#fbbf24' }}>Replenishment Alerts (Below Minimum)</h3>
              <table className="table">
                <thead><tr><th>Store</th><th>Item</th><th>Available</th><th>Min</th><th>Suggested Reorder</th></tr></thead>
                <tbody>
                  {replenishmentAlerts.map((a, idx) => (
                    <tr key={idx}>
                      <td>{a.warehouseName} ({a.productionLine})</td>
                      <td>{a.itemCode} — {a.itemName}</td>
                      <td>{a.currentAvailable}</td>
                      <td>{a.minQuantity}</td>
                      <td><strong>{a.suggestedReorderQty}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
            <div className="card" style={{ padding: '1rem' }}>
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Configure Satellite Store / Line Location</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <select className="input" value={satForm.warehouseId} onChange={(e) => setSatForm({ ...satForm, warehouseId: e.target.value })}>
                  <option value="">-- Select Warehouse --</option>
                  {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName} ({w.warehouseClassification})</option>)}
                </select>
                <select className="input" value={satForm.storeRole} onChange={(e) => setSatForm({ ...satForm, storeRole: e.target.value })}>
                  <option value="SATELLITE_STORE">Satellite Store</option>
                  <option value="PRODUCTION_WAREHOUSE">Production Warehouse</option>
                  <option value="ASSEMBLY_LINE">Assembly Line</option>
                  <option value="LINE_SIDE">Line-Side Storage</option>
                  <option value="QUARANTINE">Quarantine / Damaged</option>
                  <option value="RETURN_WAREHOUSE">Return-to-Warehouse</option>
                </select>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <input className="input" placeholder="Production Line" value={satForm.productionLine} onChange={(e) => setSatForm({ ...satForm, productionLine: e.target.value })} />
                  <input className="input" placeholder="Workstation" value={satForm.workstation} onChange={(e) => setSatForm({ ...satForm, workstation: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.2rem', display: 'block' }}>Min Qty</label>
                    <input type="number" className="input" placeholder="Min Qty" value={satForm.minQuantity} onChange={(e) => setSatForm({ ...satForm, minQuantity: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.2rem', display: 'block' }}>Max Qty</label>
                    <input type="number" className="input" placeholder="Max Qty" value={satForm.maxQuantity} onChange={(e) => setSatForm({ ...satForm, maxQuantity: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.2rem', display: 'block' }}>Reorder Qty</label>
                    <input type="number" className="input" placeholder="Reorder Qty" value={satForm.reorderQuantity} onChange={(e) => setSatForm({ ...satForm, reorderQuantity: Number(e.target.value) })} />
                  </div>
                </div>
                <button
                  className="btn btn-cyan"
                  disabled={!satForm.warehouseId}
                  onClick={() =>
                    runAction(
                      () => api.upsertWp3SatelliteStore({ ...satForm, warehouseId: Number(satForm.warehouseId) }),
                      'Satellite store configuration saved',
                    )
                  }
                >
                  Save Satellite Store Config
                </button>
              </div>
            </div>

            <div className="card" style={{ padding: '1rem' }}>
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Create Line-Side / Satellite Transfer</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <select className="input" value={trfForm.sourceWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, sourceWarehouseId: e.target.value })}>
                  <option value="">-- Source Warehouse --</option>
                  {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
                </select>
                <select className="input" value={trfForm.destinationWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, destinationWarehouseId: e.target.value })}>
                  <option value="">-- Destination Satellite Store --</option>
                  {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
                </select>
                <select className="input" value={trfForm.componentItemId} onChange={(e) => setTrfForm({ ...trfForm, componentItemId: e.target.value })}>
                  <option value="">-- Component --</option>
                  {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
                </select>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <input type="number" min={1} className="input" placeholder="Qty" value={trfForm.requestedQuantity} onChange={(e) => setTrfForm({ ...trfForm, requestedQuantity: Number(e.target.value) })} />
                  <input className="input" placeholder="Line (e.g. Line 1)" value={trfForm.productionLine} onChange={(e) => setTrfForm({ ...trfForm, productionLine: e.target.value })} />
                </div>
                <button
                  className="btn btn-cyan"
                  disabled={!trfForm.sourceWarehouseId || !trfForm.destinationWarehouseId || !trfForm.componentItemId}
                  onClick={() =>
                    runAction(
                      () => api.createWp3LineTransfer({
                        orderId: selectedOrderId || undefined,
                        sourceWarehouseId: Number(trfForm.sourceWarehouseId),
                        destinationWarehouseId: Number(trfForm.destinationWarehouseId),
                        productionLine: trfForm.productionLine,
                        isReplenishmentRequest: trfForm.isReplenishmentRequest,
                        lines: [{ componentItemId: trfForm.componentItemId, requestedQuantity: trfForm.requestedQuantity }],
                      }),
                      'Line-side transfer submitted',
                    )
                  }
                >
                  Submit Line Transfer
                </button>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Line-Side Transfers</h3>
            <table className="table">
              <thead><tr><th>Transfer #</th><th>Source → Dest</th><th>Items</th><th>Status</th><th>Workflow Actions</th></tr></thead>
              <tbody>
                {lineTransfers.map((t) => (
                  <tr key={t.transferId}>
                    <td><strong>{t.transferNumber}</strong></td>
                    <td>{t.sourceWarehouse?.warehouseName} → {t.destinationWarehouse?.warehouseName}</td>
                    <td>{(t.lines || []).map((l: any) => `${l.componentItem?.itemCode} (${l.requestedQuantity})`).join(', ')}</td>
                    <td><span className="badge badge-cyan">{t.status}</span></td>
                    <td style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {t.status === 'SUBMITTED' && <button className="btn btn-sm btn-secondary" onClick={() => runAction(() => api.advanceWp3LineTransfer(t.transferId, { action: 'APPROVE' }), 'Approved')}>Approve</button>}
                      {t.status === 'APPROVED' && <button className="btn btn-sm btn-secondary" onClick={() => runAction(() => api.advanceWp3LineTransfer(t.transferId, { action: 'DISPATCH' }), 'In Transit')}>Dispatch</button>}
                      {(t.status === 'IN_TRANSIT' || t.status === 'APPROVED') && <button className="btn btn-sm btn-cyan" onClick={() => runAction(() => api.advanceWp3LineTransfer(t.transferId, { action: 'COMPLETE' }), 'Received & Completed')}>Confirm Receipt</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TOOLS CUSTODY */}
      {activeTab === 'tools' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Issue Reusable Tool / Equipment (Non-Consumed Custody)</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem' }}>
              <select className="input" value={toolForm.toolItemId} onChange={(e) => setToolForm({ ...toolForm, toolItemId: e.target.value })}>
                <option value="">-- Select Tool Item --</option>
                {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
              </select>
              <select className="input" value={toolForm.warehouseId} onChange={(e) => setToolForm({ ...toolForm, warehouseId: e.target.value })}>
                <option value="">-- Warehouse --</option>
                {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
              </select>
              <select className="input" value={toolForm.employeeUserId} onChange={(e) => setToolForm({ ...toolForm, employeeUserId: e.target.value })}>
                <option value="">-- Responsible Employee --</option>
                {users.map((u) => <option key={u.userId} value={u.userId}>{u.fullName || u.username}</option>)}
              </select>
              <input className="input" placeholder="Tool Serial Code" value={toolForm.toolSerialCode} onChange={(e) => setToolForm({ ...toolForm, toolSerialCode: e.target.value })} />
              <input className="input" placeholder="Workstation" value={toolForm.workstation} onChange={(e) => setToolForm({ ...toolForm, workstation: e.target.value })} />
              <button
                className="btn btn-cyan"
                disabled={!toolForm.toolItemId || !toolForm.warehouseId || !toolForm.employeeUserId}
                onClick={() =>
                  runAction(
                    () => api.issueWp3Tool({
                      ...toolForm,
                      warehouseId: Number(toolForm.warehouseId),
                      employeeUserId: Number(toolForm.employeeUserId),
                    }),
                    'Tool custody recorded',
                  )
                }
              >
                Issue Tool
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Tool Custody Register</h3>
            <table className="table">
              <thead><tr><th>Custody #</th><th>Tool</th><th>Serial</th><th>Employee</th><th>Workstation</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {tools.map((t) => (
                  <tr key={t.custodyId}>
                    <td><strong>{t.custodyNumber}</strong></td>
                    <td>{t.toolItem?.itemCode} — {t.toolItem?.itemName}</td>
                    <td>{t.toolSerialCode || '-'}</td>
                    <td>{t.employee?.fullName || t.employee?.username}</td>
                    <td>{t.workstation || '-'}</td>
                    <td><span className={`badge ${t.status === 'RETURNED' ? 'badge-green' : t.status === 'DAMAGED' ? 'badge-red' : 'badge-amber'}`}>{t.status}</span></td>
                    <td>
                      {t.status === 'ISSUED' && (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button className="btn btn-sm btn-cyan" onClick={() => runAction(() => api.returnWp3Tool(t.custodyId, { returnCondition: 'GOOD' }), 'Tool returned in GOOD condition')}>Return Good</button>
                          <button className="btn btn-sm btn-secondary" onClick={() => runAction(() => api.returnWp3Tool(t.custodyId, { returnCondition: 'DAMAGED' }), 'Tool returned as DAMAGED')}>Return Damaged</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: CONSUMPTION, RETURNS & LOSSES */}
      {activeTab === 'consumption' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1rem' }}>
          {/* 2.7 Consumption */}
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Record Actual Consumption</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <select className="input" value={consForm.issueLineId} onChange={(e) => {
                const il = allIssueLines.find((x) => String(x.issueLineId) === e.target.value);
                setConsForm({
                  ...consForm,
                  issueLineId: e.target.value,
                  componentItemId: il ? String(il.componentItemId) : consForm.componentItemId,
                  warehouseId: il ? String(il.destinationWarehouseId || il.sourceWarehouseId) : consForm.warehouseId,
                });
              }}>
                <option value="">-- Optional: From Issued Line --</option>
                {allIssueLines.map((il) => <option key={il.issueLineId} value={il.issueLineId}>{il.issueNumber}: {il.componentItem?.itemCode} (Issued {il.issuedQuantity})</option>)}
              </select>
              <select className="input" value={consForm.componentItemId} onChange={(e) => setConsForm({ ...consForm, componentItemId: e.target.value })}>
                <option value="">-- Component --</option>
                {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
              </select>
              <select className="input" value={consForm.warehouseId} onChange={(e) => setConsForm({ ...consForm, warehouseId: e.target.value })}>
                <option value="">-- Line / Warehouse --</option>
                {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
              </select>
              <input type="number" min={1} className="input" placeholder="Consumed Qty" value={consForm.consumedQuantity} onChange={(e) => setConsForm({ ...consForm, consumedQuantity: Number(e.target.value) })} />
              <button
                className="btn btn-cyan"
                disabled={!selectedOrderId || !consForm.componentItemId || !consForm.warehouseId}
                onClick={() => runAction(() => api.recordWp3Consumption({ ...consForm, orderId: selectedOrderId, warehouseId: Number(consForm.warehouseId), issueLineId: consForm.issueLineId || undefined }), 'Consumption recorded')}
              >
                Post Consumption
              </button>
            </div>
            <div style={{ marginTop: '0.85rem', maxHeight: '220px', overflowY: 'auto' }}>
              {consumptions.map((c) => (
                <div key={c.consumptionId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', padding: '0.35rem 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span>{c.consumptionNumber}: {c.componentItem?.itemCode} × {c.consumedQuantity} ({c.status})</span>
                  {c.status === 'POSTED' && <button className="btn btn-sm btn-secondary" onClick={() => runAction(() => api.reverseWp3Consumption(c.consumptionId, 'Correction'), 'Reversed')}>Reverse</button>}
                </div>
              ))}
            </div>
          </div>

          {/* 2.8 Returns */}
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Return Unused Materials</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <select className="input" value={retForm.componentItemId} onChange={(e) => setRetForm({ ...retForm, componentItemId: e.target.value })}>
                <option value="">-- Component --</option>
                {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
              </select>
              <select className="input" value={retForm.destinationWarehouseId} onChange={(e) => setRetForm({ ...retForm, destinationWarehouseId: e.target.value })}>
                <option value="">-- Destination Warehouse --</option>
                {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <input type="number" min={1} className="input" placeholder="Return Qty" value={retForm.returnedQuantity} onChange={(e) => setRetForm({ ...retForm, returnedQuantity: Number(e.target.value) })} />
                <select className="input" value={retForm.condition} onChange={(e) => setRetForm({ ...retForm, condition: e.target.value })}>
                  <option value="GOOD">GOOD (Eligible Stock)</option>
                  <option value="DAMAGED">DAMAGED (Quarantine)</option>
                  <option value="DEFECTIVE">DEFECTIVE (Quarantine)</option>
                  <option value="REQUIRES_INSPECTION">REQUIRES_INSPECTION</option>
                </select>
              </div>
              <input className="input" placeholder="Return reason" value={retForm.reason} onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })} />
              <button
                className="btn btn-cyan"
                disabled={!selectedOrderId || !retForm.componentItemId || !retForm.destinationWarehouseId || !retForm.reason}
                onClick={() => runAction(() => api.returnWp3Materials({ ...retForm, orderId: selectedOrderId, destinationWarehouseId: Number(retForm.destinationWarehouseId), sourceWarehouseId: retForm.sourceWarehouseId ? Number(retForm.sourceWarehouseId) : undefined, issueLineId: retForm.issueLineId || undefined }), 'Return recorded')}
              >
                Return to Warehouse
              </button>
            </div>
            <div style={{ marginTop: '0.85rem', maxHeight: '220px', overflowY: 'auto' }}>
              {returns.map((r) => (
                <div key={r.returnId} style={{ fontSize: '0.82rem', padding: '0.35rem 0', borderBottom: '1px solid var(--border-color)' }}>
                  {r.returnNumber}: {r.componentItem?.itemCode} × {r.returnedQuantity} [{r.condition}]
                </div>
              ))}
            </div>
          </div>

          {/* 2.9 Losses / Quarantine */}
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem' }}>Damaged / Rejected / Wasted Material</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <select className="input" value={lossForm.componentItemId} onChange={(e) => setLossForm({ ...lossForm, componentItemId: e.target.value })}>
                <option value="">-- Component --</option>
                {items.map((i) => <option key={i.itemId} value={i.itemId}>{i.itemCode} — {i.itemName}</option>)}
              </select>
              <select className="input" value={lossForm.warehouseId} onChange={(e) => setLossForm({ ...lossForm, warehouseId: e.target.value })}>
                <option value="">-- Warehouse --</option>
                {warehouses.map((w) => <option key={w.warehouseId} value={w.warehouseId}>{w.warehouseName}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <input type="number" min={1} className="input" placeholder="Qty" value={lossForm.quantity} onChange={(e) => setLossForm({ ...lossForm, quantity: Number(e.target.value) })} />
                <select className="input" value={lossForm.lossCategory} onChange={(e) => setLossForm({ ...lossForm, lossCategory: e.target.value })}>
                  <option value="DAMAGED_ASSEMBLY">Damaged during assembly</option>
                  <option value="DAMAGED_HANDLING">Damaged during handling</option>
                  <option value="DEFECTIVE_RECEIPT">Defective on receipt</option>
                  <option value="REJECTED_ASSEMBLY">Rejected during assembly</option>
                  <option value="PRODUCTION_WASTAGE">Production wastage</option>
                  <option value="MISSING_SHORTAGE">Missing / shortage</option>
                </select>
              </div>
              <input className="input" placeholder="Loss / discrepancy reason" value={lossForm.reason} onChange={(e) => setLossForm({ ...lossForm, reason: e.target.value })} />
              <button
                className="btn btn-secondary"
                disabled={!selectedOrderId || !lossForm.componentItemId || !lossForm.warehouseId || !lossForm.reason}
                onClick={() => runAction(() => api.reportWp3Loss({ ...lossForm, orderId: selectedOrderId, warehouseId: Number(lossForm.warehouseId), issueLineId: lossForm.issueLineId || undefined }), 'Material loss quarantined')}
              >
                Quarantine & Report Loss
              </button>
            </div>
            <div style={{ marginTop: '0.85rem', maxHeight: '220px', overflowY: 'auto' }}>
              {losses.map((l) => (
                <div key={l.lossId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', padding: '0.35rem 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span>{l.lossNumber}: {l.componentItem?.itemCode} × {l.quantity} [{l.lossCategory}] ({l.status})</span>
                  {l.status === 'QUARANTINED' && (
                    <button className="btn btn-sm btn-cyan" onClick={() => runAction(() => api.approveWp3WriteOff(l.lossId), 'Write-off approved')}>Approve Write-Off</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: TRACEABILITY & VARIANCE REPORTS */}
      {activeTab === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Material Availability, Unissued & Variance Report</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Component</th>
                    <th>Required</th>
                    <th>Reserved</th>
                    <th>Unreserved</th>
                    <th>Issued</th>
                    <th>Returned</th>
                    <th>Net Issued</th>
                    <th>Unissued</th>
                    <th>Consumed</th>
                    <th>Damaged</th>
                    <th>Variance (Cons - Req)</th>
                  </tr>
                </thead>
                <tbody>
                  {(reports?.varianceRows || []).map((r: any, idx: number) => (
                    <tr key={idx}>
                      <td>{r.orderNumber}</td>
                      <td>{r.itemCode} — {r.itemName}</td>
                      <td>{r.requiredQuantity}</td>
                      <td>{r.reservedQuantity}</td>
                      <td>{r.unreservedQuantity}</td>
                      <td>{r.issuedQuantity}</td>
                      <td>{r.returnedQuantity}</td>
                      <td><strong>{r.netIssuedQuantity}</strong></td>
                      <td>{r.unissuedQuantity}</td>
                      <td>{r.consumedQuantity}</td>
                      <td>{r.damagedQuantity}</td>
                      <td><span className={`badge ${r.consumptionVariance > 0 ? 'badge-red' : 'badge-cyan'}`}>{r.consumptionVariance}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>End-to-End Material Movement History</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr><th>Date</th><th>Type</th><th>Order</th><th>Component</th><th>Source → Dest</th><th>Qty</th><th>Ref</th><th>By</th></tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.movementId}>
                      <td>{new Date(m.performedAt).toLocaleString()}</td>
                      <td><span className="badge badge-cyan">{m.movementType}</span></td>
                      <td>{m.order?.orderNumber || '-'}</td>
                      <td>{m.componentItem?.itemCode} — {m.componentItem?.itemName}</td>
                      <td>{m.sourceWarehouse?.warehouseName || '-'} → {m.destinationWarehouse?.warehouseName || '-'}</td>
                      <td>{m.quantity}</td>
                      <td><code>{m.transactionRef}</code></td>
                      <td>{m.performer?.fullName || m.performer?.username}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
