import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  Clock,
  Cpu,
  History,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../../api/client';

const errorBannerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.75rem 1rem',
  borderRadius: '10px',
  background: 'rgba(239,68,68,0.1)',
  border: '1px solid rgba(239,68,68,0.35)',
  color: '#b91c1c',
  fontSize: '0.86rem',
  marginBottom: '0.85rem',
};

const successBannerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.75rem 1rem',
  borderRadius: '10px',
  background: 'rgba(16,185,129,0.1)',
  border: '1px solid rgba(16,185,129,0.35)',
  color: '#047857',
  fontSize: '0.86rem',
  marginBottom: '0.85rem',
};

const formatApiError = (ex: any): string => {
  const m = ex?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  return m || ex?.message || 'Operation failed';
};

type MainTab = 'search' | 'profile' | 'config';
type ProfileTab =
  | 'overview'
  | 'import'
  | 'components'
  | 'assembly'
  | 'quality'
  | 'eol'
  | 'inventory'
  | 'sales'
  | 'warranty'
  | 'timeline';

export const VehicleHistoryPage: React.FC = () => {
  const [mainTab, setMainTab] = useState<MainTab>('search');
  const [profileTab, setProfileTab] = useState<ProfileTab>('overview');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [modalErr, setModalErr] = useState<string | null>(null);

  // Search
  const [searchQ, setSearchQ] = useState('');
  const [searchType, setSearchType] = useState('ALL');
  const [searchResults, setSearchResults] = useState<{ vehicles: any[]; componentMatches: any[] }>({
    vehicles: [],
    componentMatches: [],
  });

  // Selected Vehicle Profile
  const [selectedVin, setSelectedVin] = useState<string | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [timelineFilter, setTimelineFilter] = useState('ALL');

  // Traceability Config
  const [configs, setConfigs] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [serials, setSerials] = useState<any[]>([]);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configForm, setConfigForm] = useState({
    itemId: '',
    componentCategory: 'BATTERY',
    serialTrackingRequired: true,
    mandatoryForVehicle: true,
    uniqueSerialRequired: true,
    installationCheckpoint: '',
    replacementAllowed: true,
    removalApprovalRequired: false,
    isActive: true,
  });

  // Component Install / Remove / Replace Modals
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installForm, setInstallForm] = useState({
    serialId: '',
    serialNumber: '',
    componentCategory: '',
    remarks: '',
  });
  const [removingAssignment, setRemovingAssignment] = useState<any>(null);
  const [removeForm, setRemoveForm] = useState({
    reason: '',
    condition: 'DEFECTIVE',
    remarks: '',
  });
  const [replacingAssignment, setReplacingAssignment] = useState<any>(null);
  const [replaceForm, setReplaceForm] = useState({
    reason: '',
    condition: 'DEFECTIVE',
    newSerialId: '',
    newSerialNumber: '',
    remarks: '',
  });

  // Warranty / Service Modal
  const [showWarrantyModal, setShowWarrantyModal] = useState(false);
  const [warrantyForm, setWarrantyForm] = useState({
    recordType: 'SERVICE_ORDER' as 'WARRANTY_POLICY' | 'WARRANTY_CLAIM' | 'SERVICE_ORDER',
    referenceNumber: '',
    startDate: '',
    endDate: '',
    policyName: '',
    dealerOrServiceCenter: '',
    faultDescription: '',
    replacedSerialNumber: '',
    partsConsumed: '',
    repairDetails: '',
    technicianName: '',
    disposition: 'COMPLETED',
  });

  const runSearch = async (qOverride?: string) => {
    setLoading(true);
    setErr(null);
    try {
      const res = await api.searchVehicleHistory({
        q: qOverride !== undefined ? qOverride : searchQ,
        searchType,
      });
      setSearchResults(res);
    } catch (ex) {
      setErr(formatApiError(ex));
    } finally {
      setLoading(false);
    }
  };

  const loadConfigsAndLookups = async () => {
    try {
      const [cfgs, prods, sers] = await Promise.all([
        api.listTraceabilityConfigs(),
        api.getItems({ limit: 500 }).catch(() => ({ items: [] })),
        api.getCkdSkdSerials().catch(() => []),
      ]);
      setConfigs(cfgs);
      setProducts(Array.isArray(prods) ? prods : prods?.items || []);
      setSerials(Array.isArray(sers) ? sers : []);
    } catch {
      // ignore background lookup errors
    }
  };

  const openProfile = async (vin: string) => {
    setLoading(true);
    setErr(null);
    try {
      const data = await api.getVehicleProfileByVin(vin);
      setSelectedVin(vin);
      setProfile(data);
      setMainTab('profile');
    } catch (ex) {
      setErr(formatApiError(ex));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch('');
    loadConfigsAndLookups();
  }, []);

  const lifecycleBadge = (st: string) => {
    if (['DELIVERED', 'PRODUCTION_COMPLETED', 'FINISHED_GOODS'].includes(st)) return 'badge-emerald';
    if (['QUALITY_HOLD'].includes(st)) return 'badge-rose';
    if (['IN_PRODUCTION', 'DISPATCHED', 'RESERVED'].includes(st)) return 'badge-cyan';
    return 'badge-indigo';
  };

  const filteredTimeline = (profile?.timeline || []).filter((ev: any) =>
    timelineFilter === 'ALL' ? true : ev.sourceModule === timelineFilter,
  );

  const availableComponentSerials = serials.filter(
    (s: any) =>
      s.serialType !== 'VIN' &&
      ['AVAILABLE', 'RECEIVED', 'RESERVED'].includes(s.serialStatus),
  );

  return (
    <div style={{ padding: '1.5rem 2rem', maxWidth: '1440px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--accent-cyan)', textTransform: 'uppercase' }}>
            DIGITAL VEHICLE PASSPORT &amp; TRACEABILITY
          </div>
          <h1 style={{ margin: '0.2rem 0', fontSize: '1.55rem', fontWeight: 800 }}>
            VIN-Based Digital Vehicle History
          </h1>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Consolidated vehicle lifecycle from CKD/SKD import, assembly, quality, and component serials to delivery and service.
          </p>
        </div>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => {
            runSearch();
            loadConfigsAndLookups();
            if (selectedVin) openProfile(selectedVin);
          }}
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {err && (
        <div style={errorBannerStyle}>
          <AlertTriangle size={16} />
          <span>{err}</span>
        </div>
      )}
      {msg && (
        <div style={successBannerStyle}>
          <CheckCircle2 size={16} />
          <span>{msg}</span>
        </div>
      )}

      {/* Main Navigation Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button
          className={`btn btn-sm ${mainTab === 'search' ? 'btn-cyan' : 'btn-secondary'}`}
          onClick={() => setMainTab('search')}
        >
          <Search size={14} /> Unified VIN &amp; Serial Search
        </button>
        {selectedVin && (
          <button
            className={`btn btn-sm ${mainTab === 'profile' ? 'btn-cyan' : 'btn-secondary'}`}
            onClick={() => setMainTab('profile')}
          >
            <CarFront size={14} /> Vehicle Profile: {selectedVin}
          </button>
        )}
        <button
          className={`btn btn-sm ${mainTab === 'config' ? 'btn-cyan' : 'btn-secondary'}`}
          onClick={() => setMainTab('config')}
        >
          <Settings size={14} /> Component Traceability Config ({configs.length})
        </button>
      </div>

      {/* TAB 1: UNIFIED SEARCH */}
      {mainTab === 'search' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div className="card" style={{ padding: '1.25rem' }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch();
              }}
              style={{ display: 'grid', gridTemplateColumns: '200px 1fr auto', gap: '0.65rem', alignItems: 'center' }}
            >
              <select className="input" value={searchType} onChange={(e) => setSearchType(e.target.value)}>
                <option value="ALL">All Search Keys</option>
                <option value="VIN">VIN / Chassis Number</option>
                <option value="SERIAL">Battery / Motor / Controller Serial</option>
                <option value="BATCH">CKD/SKD Batch</option>
                <option value="SHIPMENT">Import Shipment</option>
                <option value="ORDER">Production Order</option>
                <option value="CUSTOMER">Customer / Dealer</option>
              </select>
              <input
                className="input"
                placeholder="Search by VIN, battery/motor/controller serial, batch code, shipment, order, or customer..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
              <button type="submit" className="btn btn-cyan" disabled={loading}>
                <Search size={15} /> {loading ? 'Searching...' : 'Search'}
              </button>
            </form>
          </div>

          {searchResults.componentMatches.length > 0 && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.02rem', fontWeight: 700 }}>
                Component Serial Traceability Matches ({searchResults.componentMatches.length})
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Serial Number</th>
                      <th>Category</th>
                      <th>Component</th>
                      <th>Assigned VIN</th>
                      <th>Status</th>
                      <th>Installed At</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.componentMatches.map((m: any) => (
                      <tr key={m.assignment_id}>
                        <td><strong>{m.serial_number}</strong></td>
                        <td><span className="badge badge-indigo">{m.component_category}</span></td>
                        <td>{m.item_code} — {m.item_name}</td>
                        <td><strong>{m.vin_number}</strong></td>
                        <td>
                          <span className={`badge ${m.status === 'ACTIVE' ? 'badge-emerald' : 'badge-amber'}`}>
                            {m.status === 'ACTIVE' ? 'CURRENT (ACTIVE)' : m.status}
                          </span>
                        </td>
                        <td>{new Date(m.installed_at).toLocaleString()}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => openProfile(m.vin_number)}>
                            Open VIN Profile
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card" style={{ padding: '1.25rem' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.02rem', fontWeight: 700 }}>
              Vehicle Digital Records ({searchResults.vehicles.length})
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>VIN / Chassis</th>
                    <th>Model</th>
                    <th>Production Order</th>
                    <th>CKD/SKD Batch</th>
                    <th>Warehouse</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {searchResults.vehicles.map((v: any) => (
                    <tr key={v.vin_number}>
                      <td><strong>{v.vin_number}</strong></td>
                      <td>{v.item_code ? `${v.item_code} — ${v.item_name}` : '—'}</td>
                      <td>{v.order_number || '—'}</td>
                      <td>{v.batch_code || '—'}</td>
                      <td>{v.current_warehouse || '—'}</td>
                      <td>{v.customer_name || '—'}</td>
                      <td><span className="badge badge-cyan">{v.vehicle_status || v.production_status || 'REGISTERED'}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-cyan btn-sm" onClick={() => openProfile(v.vin_number)}>
                          Open Digital History
                        </button>
                      </td>
                    </tr>
                  ))}
                  {searchResults.vehicles.length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No vehicles matched your search</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 10-TAB CONSOLIDATED VEHICLE PROFILE */}
      {mainTab === 'profile' && profile && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          {/* Profile Header Summary */}
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
                    VIN: {profile.overview.vinNumber}
                  </h2>
                  <span className={`badge ${lifecycleBadge(profile.overview.lifecycleStatus)}`}>
                    {profile.overview.lifecycleStatus}
                  </span>
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                  {profile.overview.itemCode} — {profile.overview.itemName} · Unit: {profile.overview.unitCode || '—'} · Order: {profile.overview.orderNumber || '—'} · Batch: {profile.overview.batchCode || '—'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  className="btn btn-cyan btn-sm"
                  onClick={() => {
                    setModalErr(null);
                    setInstallForm({ serialId: '', serialNumber: '', componentCategory: '', remarks: '' });
                    setShowInstallModal(true);
                  }}
                >
                  <Plus size={14} /> Install Component
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setModalErr(null);
                    setShowWarrantyModal(true);
                  }}
                >
                  <ShieldCheck size={14} /> Add Warranty / Service
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', marginTop: '1rem' }}>
              <div className="card" style={{ padding: '0.75rem' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Current Stage</div>
                <div style={{ fontWeight: 700 }}>{profile.overview.currentProductionStage}</div>
              </div>
              <div className="card" style={{ padding: '0.75rem' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Quality Status</div>
                <div style={{ fontWeight: 700 }}>{profile.overview.currentQualityStatus}</div>
              </div>
              <div className="card" style={{ padding: '0.75rem' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Current Warehouse</div>
                <div style={{ fontWeight: 700 }}>{profile.overview.currentWarehouse || '—'}</div>
              </div>
              <div className="card" style={{ padding: '0.75rem' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Customer / Dealer</div>
                <div style={{ fontWeight: 700 }}>{profile.overview.customerName || '—'}</div>
              </div>
            </div>
          </div>

          {/* 10 Section Sub-Tabs */}
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {[
              { id: 'overview', label: '1. Overview' },
              { id: 'import', label: '2. Import & CKD/SKD' },
              { id: 'components', label: `3. Components (${profile.componentConfiguration.activeComponents.length})` },
              { id: 'assembly', label: `4. Assembly (${profile.assemblyHistory.jobCards.length})` },
              { id: 'quality', label: `5. Quality & Rework (${profile.qualityAndRework.inspections.length})` },
              { id: 'eol', label: '6. EOL & PDI' },
              { id: 'inventory', label: '7. Finished Goods' },
              { id: 'sales', label: '8. Sales & Delivery' },
              { id: 'warranty', label: `9. Warranty & Service (${profile.warrantyAndService.length})` },
              { id: 'timeline', label: `10. Timeline (${profile.timeline.length})` },
            ].map((t) => (
              <button
                key={t.id}
                className={`btn btn-sm ${profileTab === t.id ? 'btn-cyan' : 'btn-secondary'}`}
                onClick={() => setProfileTab(t.id as ProfileTab)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* 1. Overview */}
          {profileTab === 'overview' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h3 style={{ margin: '0 0 0.85rem 0', fontSize: '1.05rem', fontWeight: 700 }}>Vehicle Digital Profile</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.85rem', fontSize: '0.88rem' }}>
                <div><strong>VIN / Chassis:</strong> {profile.overview.vinNumber}</div>
                <div><strong>Model / Variant:</strong> {profile.overview.itemCode} — {profile.overview.itemName}</div>
                <div><strong>Vehicle Type:</strong> {profile.overview.vehicleType || '—'}</div>
                <div><strong>Production Order:</strong> {profile.overview.orderNumber || '—'}</div>
                <div><strong>CKD/SKD Batch:</strong> {profile.overview.batchCode || '—'}</div>
                <div><strong>Production Date:</strong> {profile.overview.productionDate ? new Date(profile.overview.productionDate).toLocaleString() : '—'}</div>
                <div><strong>Finished Goods Status:</strong> {profile.overview.finishedGoodsStatus || '—'}</div>
                <div><strong>Dispatch Status:</strong> {profile.overview.dispatchStatus || '—'}</div>
                <div><strong>Lifecycle State:</strong> {profile.overview.lifecycleStatus}</div>
              </div>
            </div>
          )}

          {/* 2. Import & CKD/SKD */}
          {profileTab === 'import' && (
            <div className="card" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Import &amp; CKD/SKD Traceability</h3>
              {profile.importAndCkdHistory.importSummary ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', fontSize: '0.88rem' }}>
                  <div><strong>PO Number:</strong> {profile.importAndCkdHistory.importSummary.po_number || '—'}</div>
                  <div><strong>Supplier:</strong> {profile.importAndCkdHistory.importSummary.supplier_name || '—'}</div>
                  <div><strong>Shipment:</strong> {profile.importAndCkdHistory.importSummary.shipment_number || '—'}</div>
                  <div><strong>B/L Number:</strong> {profile.importAndCkdHistory.importSummary.bl_number || '—'}</div>
                  <div><strong>Batch Code:</strong> {profile.importAndCkdHistory.importSummary.batch_code}</div>
                  <div><strong>Kit Type:</strong> {profile.importAndCkdHistory.importSummary.kit_type}</div>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)' }}>No linked CKD/SKD import batch for this unit.</div>
              )}
              <div>
                <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.92rem' }}>Goods Receipts &amp; Customs Clearances</h4>
                <table className="table">
                  <thead><tr><th>Receipt / Declaration</th><th>Warehouse / Type</th><th>Qty</th><th>Date</th></tr></thead>
                  <tbody>
                    {profile.importAndCkdHistory.receipts.map((r: any) => (
                      <tr key={r.batch_receipt_id}>
                        <td>{r.receipt_number}</td>
                        <td>{r.warehouse_name} ({r.warehouse_classification})</td>
                        <td>{r.received_quantity}</td>
                        <td>{r.received_at ? new Date(r.received_at).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
                    {profile.importAndCkdHistory.clearances.map((c: any) => (
                      <tr key={c.clearance_id}>
                        <td>{c.declaration_number}</td>
                        <td>Customs Clearance ({c.status})</td>
                        <td>{c.cleared_quantity}</td>
                        <td>{c.clearance_date ? new Date(c.clearance_date).toLocaleDateString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. Components */}
          {profileTab === 'components' && (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div className="card" style={{ padding: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Cpu size={16} /> Serialized Component Assignments (Current &amp; Historical)
                  </h3>
                  <button
                    className="btn btn-cyan btn-sm"
                    onClick={() => {
                      setModalErr(null);
                      setShowInstallModal(true);
                    }}
                  >
                    <Plus size={14} /> Install Serialized Component
                  </button>
                </div>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Component</th>
                      <th>Serial Number</th>
                      <th>Status</th>
                      <th>Installed</th>
                      <th>Removed / Replaced</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.componentConfiguration.componentHistory.map((a: any) => (
                      <tr key={a.assignmentId}>
                        <td><span className="badge badge-indigo">{a.componentCategory}</span></td>
                        <td>{a.componentItem?.itemCode} — {a.componentItem?.itemName}</td>
                        <td><strong>{a.serialNumber}</strong></td>
                        <td>
                          <span className={`badge ${a.status === 'ACTIVE' ? 'badge-emerald' : 'badge-amber'}`}>
                            {a.status}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>
                          {new Date(a.installedAt).toLocaleString()}
                          {a.installer && ` by ${a.installer.fullName || a.installer.username}`}
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>
                          {a.removedAt ? `${new Date(a.removedAt).toLocaleString()} (${a.removalCondition}: ${a.removalReason})` : '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {a.status === 'ACTIVE' && (
                            <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setModalErr(null);
                                  setReplaceForm({ reason: '', condition: 'DEFECTIVE', newSerialId: '', newSerialNumber: '', remarks: '' });
                                  setReplacingAssignment(a);
                                }}
                              >
                                Replace
                              </button>
                              <button
                                className="btn btn-rose btn-sm"
                                onClick={() => {
                                  setModalErr(null);
                                  setRemoveForm({ reason: '', condition: 'DEFECTIVE', remarks: '' });
                                  setRemovingAssignment(a);
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {profile.componentConfiguration.componentHistory.length === 0 && (
                      <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No serialized components installed yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="card" style={{ padding: '1.25rem' }}>
                <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.02rem', fontWeight: 700 }}>
                  BOM &amp; Batch/Lot Material Traceability
                </h3>
                <table className="table">
                  <thead><tr><th>Component</th><th>Qty/Veh</th><th>Total Req</th><th>Consumption #</th><th>Batch</th><th>Consumed Qty</th></tr></thead>
                  <tbody>
                    {profile.componentConfiguration.bomAndConsumptions.map((b: any, idx: number) => (
                      <tr key={`${b.material_id}-${idx}`}>
                        <td>{b.item_code} — {b.item_name}</td>
                        <td>{b.qty_per_vehicle}</td>
                        <td>{b.total_requirement}</td>
                        <td>{b.consumption_number || '—'}</td>
                        <td>{b.batch_code || 'Order-level'}</td>
                        <td>{b.consumed_quantity || '—'}</td>
                      </tr>
                    ))}
                    {profile.componentConfiguration.bomAndConsumptions.length === 0 && (
                      <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No BOM / material consumption records</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. Assembly */}
          {profileTab === 'assembly' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Wrench size={16} /> Assembly Job Cards &amp; Labour
                </h3>
                <span className="badge badge-cyan">Total Labour: {profile.assemblyHistory.totalLabourHours} hrs</span>
              </div>
              <table className="table">
                <thead><tr><th>Job Card #</th><th>Stage</th><th>Operation</th><th>Workstation</th><th>Assignee</th><th>Status</th><th>Labour (hrs)</th></tr></thead>
                <tbody>
                  {profile.assemblyHistory.jobCards.map((jc: any) => (
                    <tr key={jc.job_card_id}>
                      <td><strong>{jc.job_card_number}</strong></td>
                      <td>{jc.stage_name || '—'}</td>
                      <td>{jc.operation_code} — {jc.operation_name}</td>
                      <td>{jc.workstation || '—'}</td>
                      <td>{jc.assignee_name || '—'}</td>
                      <td><span className="badge badge-indigo">{jc.status}</span></td>
                      <td>{Number(jc.logged_labour_hours || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                  {profile.assemblyHistory.jobCards.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No job cards recorded</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 5. Quality & Rework */}
          {profileTab === 'quality' && (
            <div className="card" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Quality Inspections, Defects &amp; Rework</h3>
              <table className="table">
                <thead><tr><th>Inspection #</th><th>Checkpoint</th><th>Inspector</th><th>Result / Status</th><th>Date</th></tr></thead>
                <tbody>
                  {profile.qualityAndRework.inspections.map((qi: any) => (
                    <tr key={qi.inspection_id}>
                      <td><strong>{qi.inspection_number || `#${qi.inspection_id}`}</strong></td>
                      <td>{qi.checkpoint_name || '—'}</td>
                      <td>{qi.inspector_name || '—'}</td>
                      <td><span className={`badge ${qi.result === 'PASS' ? 'badge-emerald' : 'badge-amber'}`}>{qi.result || qi.status}</span></td>
                      <td>{qi.inspected_at ? new Date(qi.inspected_at).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                  {profile.qualityAndRework.inspections.length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No quality inspections recorded</td></tr>
                  )}
                </tbody>
              </table>
              {profile.qualityAndRework.reworks.length > 0 && (
                <div>
                  <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.92rem' }}>Rework History</h4>
                  <table className="table">
                    <thead><tr><th>Rework #</th><th>Assigned To</th><th>Status</th><th>Notes</th></tr></thead>
                    <tbody>
                      {profile.qualityAndRework.reworks.map((rw: any) => (
                        <tr key={rw.rework_id}>
                          <td>{rw.rework_number || `#${rw.rework_id}`}</td>
                          <td>{rw.assigned_to_name || '—'}</td>
                          <td><span className="badge badge-indigo">{rw.status}</span></td>
                          <td>{rw.rework_instructions || rw.completion_notes || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 6. EOL & PDI */}
          {profileTab === 'eol' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem', fontWeight: 700 }}>End-of-Line (EOL) Testing &amp; PDI</h3>
              <table className="table">
                <thead><tr><th>Reference</th><th>Type</th><th>Inspector</th><th>Result</th><th>Date</th></tr></thead>
                <tbody>
                  {profile.eolAndPdi.pdiInspections.map((p: any) => (
                    <tr key={`pdi-${p.pdi_id}`}>
                      <td>PDI #{p.pdi_id}</td>
                      <td>PDI Inspection</td>
                      <td>{p.inspector_name || '—'}</td>
                      <td><span className="badge badge-emerald">{p.overall_status}</span></td>
                      <td>{p.created_at ? new Date(p.created_at).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                  {profile.eolAndPdi.eolCheckpoints.map((e: any) => (
                    <tr key={`eol-${e.inspection_id}`}>
                      <td>{e.inspection_number || `#${e.inspection_id}`}</td>
                      <td>EOL Checkpoint ({e.checkpoint_name})</td>
                      <td>{e.inspector_name || '—'}</td>
                      <td><span className="badge badge-cyan">{e.result || e.status}</span></td>
                      <td>{e.inspected_at ? new Date(e.inspected_at).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                  {profile.eolAndPdi.pdiInspections.length === 0 && profile.eolAndPdi.eolCheckpoints.length === 0 && (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No EOL or PDI records yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 7. Finished Goods */}
          {profileTab === 'inventory' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Package size={16} /> Finished Goods Inventory
              </h3>
              {profile.finishedGoodsInventory ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', fontSize: '0.88rem' }}>
                  <div><strong>Vehicle Unit ID:</strong> {profile.finishedGoodsInventory.vehicle_unit_id}</div>
                  <div><strong>Warehouse:</strong> {profile.finishedGoodsInventory.current_warehouse_name || '—'}</div>
                  <div><strong>Inventory Status:</strong> {profile.finishedGoodsInventory.current_status}</div>
                  <div><strong>Inspection Hold:</strong> {profile.finishedGoodsInventory.hold_for_inspection ? 'YES' : 'NO'}</div>
                  <div><strong>Ownership:</strong> {profile.finishedGoodsInventory.ownership_status}</div>
                  <div><strong>Storage Notes:</strong> {profile.finishedGoodsInventory.storage_location_notes || '—'}</div>
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)' }}>Unit has not been transferred to Finished Goods Inventory yet.</div>
              )}
            </div>
          )}

          {/* 8. Sales & Delivery */}
          {profileTab === 'sales' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Truck size={16} /> Sales, Dispatch &amp; Delivery
              </h3>
              <table className="table">
                <thead><tr><th>Allotment #</th><th>Customer / Dealer</th><th>Invoice #</th><th>Delivery #</th><th>Delivery Status</th><th>Delivered At</th></tr></thead>
                <tbody>
                  {profile.salesDispatchDelivery.map((s: any) => (
                    <tr key={s.allotment_line_id}>
                      <td>{s.allotment_number} ({s.allotment_status})</td>
                      <td>{s.customer_name || '—'}</td>
                      <td>{s.invoice_number || '—'}</td>
                      <td>{s.delivery_number || '—'}</td>
                      <td>{s.delivery_status || '—'}</td>
                      <td>{s.delivered_at ? new Date(s.delivered_at).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                  {profile.salesDispatchDelivery.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No allotment, invoice, or delivery records yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 9. Warranty & Service */}
          {profileTab === 'warranty' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Warranty &amp; After-Sales Service History</h3>
                <button className="btn btn-cyan btn-sm" onClick={() => setShowWarrantyModal(true)}>
                  <Plus size={14} /> Add Warranty / Service Record
                </button>
              </div>
              <table className="table">
                <thead><tr><th>Type</th><th>Reference #</th><th>Service Center</th><th>Fault / Policy</th><th>Replaced Serial</th><th>Disposition</th><th>Date</th></tr></thead>
                <tbody>
                  {profile.warrantyAndService.map((w: any) => (
                    <tr key={w.recordId}>
                      <td><span className="badge badge-indigo">{w.recordType}</span></td>
                      <td><strong>{w.referenceNumber}</strong></td>
                      <td>{w.dealerOrServiceCenter || '—'}</td>
                      <td>{w.faultDescription || w.policyName || '—'}</td>
                      <td>{w.replacedSerialNumber || '—'}</td>
                      <td>{w.disposition || '—'}</td>
                      <td>{new Date(w.eventDate).toLocaleDateString()}</td>
                    </tr>
                  ))}
                  {profile.warrantyAndService.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No warranty or service records logged</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* 10. Complete Timeline */}
          {profileTab === 'timeline' && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <History size={16} /> Complete Vehicle Lifecycle Timeline
                </h3>
                <select className="input" style={{ width: '200px' }} value={timelineFilter} onChange={(e) => setTimelineFilter(e.target.value)}>
                  <option value="ALL">All Modules</option>
                  <option value="PRODUCTION">Production</option>
                  <option value="ASSEMBLY">Assembly</option>
                  <option value="VEHICLE_HISTORY">Component Traceability</option>
                  <option value="QUALITY">Quality</option>
                  <option value="WARRANTY_SERVICE">Warranty &amp; Service</option>
                </select>
              </div>
              <table className="table">
                <thead><tr><th>Date / Time</th><th>Module</th><th>Event</th><th>Stage / Location</th><th>Outcome</th><th>Remarks</th></tr></thead>
                <tbody>
                  {filteredTimeline.map((ev: any) => (
                    <tr key={ev.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{new Date(ev.eventAt).toLocaleString()}</td>
                      <td><span className="badge badge-indigo">{ev.sourceModule}</span></td>
                      <td><strong>{ev.eventType}</strong></td>
                      <td>{ev.stageOrLocation || '—'}</td>
                      <td>{ev.outcomeStatus || '—'}</td>
                      <td>{ev.remarks || '—'}</td>
                    </tr>
                  ))}
                  {filteredTimeline.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No lifecycle events recorded yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TRACEABILITY CONFIG */}
      {mainTab === 'config' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Component Serial Traceability Configuration</h3>
            <button
              className="btn btn-cyan btn-sm"
              onClick={() => {
                setModalErr(null);
                setShowConfigModal(true);
              }}
            >
              <Plus size={14} /> Configure Component
            </button>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Component Product</th>
                <th>Category</th>
                <th>Serial Required</th>
                <th>Mandatory</th>
                <th>Checkpoint</th>
                <th>Replacement Allowed</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((c: any) => (
                <tr key={c.configId}>
                  <td><strong>{c.item?.itemCode}</strong> — {c.item?.itemName}</td>
                  <td><span className="badge badge-indigo">{c.componentCategory}</span></td>
                  <td>{c.serialTrackingRequired ? 'Yes' : 'No'}</td>
                  <td>{c.mandatoryForVehicle ? 'Yes' : 'No'}</td>
                  <td>{c.installationCheckpoint || '—'}</td>
                  <td>{c.replacementAllowed ? 'Yes' : 'No'}</td>
                  <td><span className={`badge ${c.isActive ? 'badge-emerald' : 'badge-rose'}`}>{c.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
                </tr>
              ))}
              {configs.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No component traceability rules configured yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: CONFIGURE TRACEABILITY */}
      {showConfigModal && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '560px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Configure Component Traceability</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowConfigModal(false)}><X size={15} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setModalErr(null);
                try {
                  await api.upsertTraceabilityConfig(configForm);
                  setShowConfigModal(false);
                  setMsg('Component traceability configuration saved.');
                  await loadConfigsAndLookups();
                } catch (ex) {
                  setModalErr(formatApiError(ex));
                }
              }}
            >
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalErr && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalErr}</span></div>}
                <div>
                  <label className="form-label">Component Product *</label>
                  <select className="input" required value={configForm.itemId} onChange={(e) => setConfigForm({ ...configForm, itemId: e.target.value })}>
                    <option value="">-- Select Product --</option>
                    {products.map((p: any) => <option key={p.itemId} value={p.itemId}>{p.itemCode} — {p.itemName}</option>)}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Category *</label>
                    <input className="input" required value={configForm.componentCategory} onChange={(e) => setConfigForm({ ...configForm, componentCategory: e.target.value })} placeholder="BATTERY / MOTOR / CONTROLLER" />
                  </div>
                  <div>
                    <label className="form-label">Installation Checkpoint</label>
                    <input className="input" value={configForm.installationCheckpoint} onChange={(e) => setConfigForm({ ...configForm, installationCheckpoint: e.target.value })} placeholder="e.g. OP-BAT-02" />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                    <input type="checkbox" checked={configForm.serialTrackingRequired} onChange={(e) => setConfigForm({ ...configForm, serialTrackingRequired: e.target.checked })} /> Serial Tracking Required
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                    <input type="checkbox" checked={configForm.mandatoryForVehicle} onChange={(e) => setConfigForm({ ...configForm, mandatoryForVehicle: e.target.checked })} /> Mandatory for Vehicle
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                    <input type="checkbox" checked={configForm.replacementAllowed} onChange={(e) => setConfigForm({ ...configForm, replacementAllowed: e.target.checked })} /> Replacement Allowed
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowConfigModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Save Configuration</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: INSTALL COMPONENT */}
      {showInstallModal && selectedVin && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '540px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Install Serialized Component — {selectedVin}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowInstallModal(false)}><X size={15} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setModalErr(null);
                try {
                  await api.installVehicleComponent({
                    vinNumber: selectedVin,
                    serialId: installForm.serialId || undefined,
                    serialNumber: installForm.serialNumber || undefined,
                    componentCategory: installForm.componentCategory || undefined,
                    remarks: installForm.remarks || undefined,
                  });
                  setShowInstallModal(false);
                  setMsg('Component installed and traced to VIN.');
                  await Promise.all([openProfile(selectedVin), loadConfigsAndLookups()]);
                } catch (ex) {
                  setModalErr(formatApiError(ex));
                }
              }}
            >
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalErr && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalErr}</span></div>}
                <div>
                  <label className="form-label">Select Registered Component Serial</label>
                  <select className="input" value={installForm.serialId} onChange={(e) => setInstallForm({ ...installForm, serialId: e.target.value })}>
                    <option value="">-- Select Serial (or type below) --</option>
                    {availableComponentSerials.map((s: any) => (
                      <option key={s.serialId} value={s.serialId}>
                        {s.serialType}: {s.serialNumber} ({s.serialStatus})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Or Scan / Enter Serial Number</label>
                  <input className="input" value={installForm.serialNumber} onChange={(e) => setInstallForm({ ...installForm, serialNumber: e.target.value })} placeholder="BAT-2026-0001" />
                </div>
                <div>
                  <label className="form-label">Remarks</label>
                  <input className="input" value={installForm.remarks} onChange={(e) => setInstallForm({ ...installForm, remarks: e.target.value })} placeholder="Optional installation notes" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowInstallModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Install Component</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REMOVE COMPONENT */}
      {removingAssignment && selectedVin && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '500px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Remove Component — {removingAssignment.serialNumber}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setRemovingAssignment(null)}><X size={15} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setModalErr(null);
                try {
                  await api.removeVehicleComponent(removingAssignment.assignmentId, removeForm);
                  setRemovingAssignment(null);
                  setMsg('Component removed; historical record preserved.');
                  await Promise.all([openProfile(selectedVin), loadConfigsAndLookups()]);
                } catch (ex) {
                  setModalErr(formatApiError(ex));
                }
              }}
            >
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalErr && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalErr}</span></div>}
                <div>
                  <label className="form-label">Condition *</label>
                  <select className="input" value={removeForm.condition} onChange={(e) => setRemoveForm({ ...removeForm, condition: e.target.value })}>
                    <option value="SERVICEABLE">SERVICEABLE</option>
                    <option value="DEFECTIVE">DEFECTIVE</option>
                    <option value="DAMAGED">DAMAGED</option>
                    <option value="QUARANTINED">QUARANTINED</option>
                    <option value="RETURNED_TO_SUPPLIER">RETURNED_TO_SUPPLIER</option>
                    <option value="SCRAPPED">SCRAPPED</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Removal Reason *</label>
                  <input className="input" required value={removeForm.reason} onChange={(e) => setRemoveForm({ ...removeForm, reason: e.target.value })} placeholder="Failed voltage test" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setRemovingAssignment(null)}>Cancel</button>
                <button type="submit" className="btn btn-rose">Confirm Removal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REPLACE COMPONENT */}
      {replacingAssignment && selectedVin && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '540px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Replace Component — {replacingAssignment.serialNumber}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setReplacingAssignment(null)}><X size={15} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setModalErr(null);
                try {
                  await api.replaceVehicleComponent(replacingAssignment.assignmentId, replaceForm);
                  setReplacingAssignment(null);
                  setMsg('Component replaced; both old and new serials preserved in history.');
                  await Promise.all([openProfile(selectedVin), loadConfigsAndLookups()]);
                } catch (ex) {
                  setModalErr(formatApiError(ex));
                }
              }}
            >
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalErr && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalErr}</span></div>}
                <div>
                  <label className="form-label">Old Component Condition *</label>
                  <select className="input" value={replaceForm.condition} onChange={(e) => setReplaceForm({ ...replaceForm, condition: e.target.value })}>
                    <option value="DEFECTIVE">DEFECTIVE</option>
                    <option value="DAMAGED">DAMAGED</option>
                    <option value="QUARANTINED">QUARANTINED</option>
                    <option value="SERVICEABLE">SERVICEABLE</option>
                    <option value="RETURNED_TO_SUPPLIER">RETURNED_TO_SUPPLIER</option>
                    <option value="SCRAPPED">SCRAPPED</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Replacement Reason *</label>
                  <input className="input" required value={replaceForm.reason} onChange={(e) => setReplaceForm({ ...replaceForm, reason: e.target.value })} placeholder="Cell imbalance detected during QC" />
                </div>
                <div>
                  <label className="form-label">New Component Serial</label>
                  <select className="input" value={replaceForm.newSerialId} onChange={(e) => setReplaceForm({ ...replaceForm, newSerialId: e.target.value })}>
                    <option value="">-- Select Replacement Serial (or type below) --</option>
                    {availableComponentSerials.map((s: any) => (
                      <option key={s.serialId} value={s.serialId}>
                        {s.serialType}: {s.serialNumber} ({s.serialStatus})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Or Enter New Serial Number</label>
                  <input className="input" value={replaceForm.newSerialNumber} onChange={(e) => setReplaceForm({ ...replaceForm, newSerialNumber: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setReplacingAssignment(null)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Confirm Replacement</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD WARRANTY / SERVICE */}
      {showWarrantyModal && selectedVin && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '580px', width: '95%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Add Warranty / Service Record — {selectedVin}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowWarrantyModal(false)}><X size={15} /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setModalErr(null);
                try {
                  await api.addVehicleWarrantyService({ ...warrantyForm, vinNumber: selectedVin });
                  setShowWarrantyModal(false);
                  setMsg('Warranty / service record added.');
                  await openProfile(selectedVin);
                } catch (ex) {
                  setModalErr(formatApiError(ex));
                }
              }}
            >
              <div className="modal-body" style={{ display: 'grid', gap: '0.75rem' }}>
                {modalErr && <div style={errorBannerStyle}><AlertTriangle size={15} /><span>{modalErr}</span></div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Record Type</label>
                    <select className="input" value={warrantyForm.recordType} onChange={(e) => setWarrantyForm({ ...warrantyForm, recordType: e.target.value as any })}>
                      <option value="WARRANTY_POLICY">WARRANTY_POLICY</option>
                      <option value="WARRANTY_CLAIM">WARRANTY_CLAIM</option>
                      <option value="SERVICE_ORDER">SERVICE_ORDER</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Reference # *</label>
                    <input className="input" required value={warrantyForm.referenceNumber} onChange={(e) => setWarrantyForm({ ...warrantyForm, referenceNumber: e.target.value })} placeholder="SRV-2026-001" />
                  </div>
                  <div>
                    <label className="form-label">Service Center / Dealer</label>
                    <input className="input" value={warrantyForm.dealerOrServiceCenter} onChange={(e) => setWarrantyForm({ ...warrantyForm, dealerOrServiceCenter: e.target.value })} placeholder="Kality Service Center" />
                  </div>
                  <div>
                    <label className="form-label">Replaced Serial #</label>
                    <input className="input" value={warrantyForm.replacedSerialNumber} onChange={(e) => setWarrantyForm({ ...warrantyForm, replacedSerialNumber: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="form-label">Fault / Policy Details</label>
                  <input className="input" value={warrantyForm.faultDescription} onChange={(e) => setWarrantyForm({ ...warrantyForm, faultDescription: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowWarrantyModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-cyan">Save Record</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
