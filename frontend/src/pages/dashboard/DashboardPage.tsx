import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  CarFront,
  Clock,
  CheckCircle2,
  RefreshCw,
  Calendar,
  Layers,
  Users,
  Download,
  ArrowUpRight,
  Search,
  Wallet,
  Receipt,
  CreditCard,
  AlertCircle,
  BarChart3,
} from 'lucide-react';
import {
  api,
  ManagementDashboardSummary,
  SalesCrossTabItem,
} from '../../api/client';
import { formatApiError } from '../../utils/error';
import './DashboardPage.css';

interface DashboardPageProps {
  onNavigateTab?: (tab: string) => void;
}

type DatePreset = 'today' | 'week' | 'month' | 'custom';

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigateTab }) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [customStartDate, setCustomStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [customEndDate, setCustomEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dateError, setDateError] = useState<string>('');
  const [loadError, setLoadError] = useState<string>('');
  const [matrixQuery, setMatrixQuery] = useState<string>('');

  const [summary, setSummary] = useState<ManagementDashboardSummary | null>(null);
  const [crossTab, setCrossTab] = useState<SalesCrossTabItem[]>([]);

  const fetchData = useCallback(async (sDate: string, eDate: string) => {
    setLoading(true);
    setLoadError('');
    try {
      const [sum, ct] = await Promise.all([
        api.getManagementDashboardSummary({ startDate: sDate, endDate: eDate }),
        api.getSalesPerformanceCrossTab({ startDate: sDate, endDate: eDate }),
      ]);

      setSummary(sum);
      setCrossTab(ct);
    } catch (error) {
      console.error('Failed to load management dashboard data', error);
      setLoadError(formatApiError(error, 'Could not apply the selected filters. Please refresh and try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    void fetchData(todayStr, todayStr);
  }, [fetchData]);

  const applyPreset = (preset: DatePreset) => {
    setDatePreset(preset);
    setDateError('');
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    if (preset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
      setCustomStartDate(todayStr);
      setCustomEndDate(todayStr);
      fetchData(todayStr, todayStr);
    } else if (preset === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      const startStr = start.toISOString().split('T')[0];
      setStartDate(startStr);
      setEndDate(todayStr);
      setCustomStartDate(startStr);
      setCustomEndDate(todayStr);
      fetchData(startStr, todayStr);
    } else if (preset === 'month') {
      const startStr = new Date(now.getFullYear(), now.getMonth(), 1)
        .toISOString()
        .split('T')[0];
      setStartDate(startStr);
      setEndDate(todayStr);
      setCustomStartDate(startStr);
      setCustomEndDate(todayStr);
      fetchData(startStr, todayStr);
    } else {
      setCustomStartDate(startDate);
      setCustomEndDate(endDate);
    }
  };

  const handleCustomDateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStartDate || !customEndDate) {
      setDateError('Choose both start and end dates.');
      return;
    }
    if (customStartDate > customEndDate) {
      setDateError('Start date must be before or equal to end date.');
      return;
    }

    setDateError('');
    setStartDate(customStartDate);
    setEndDate(customEndDate);
    fetchData(customStartDate, customEndDate);
  };

  const formatETB = (val?: number | string) => {
    const num = Number(val) || 0;
    return `${num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ETB`;
  };

  const formatPeriodLabel = (s: string, e: string) => {
    if (s === e) return s;
    return `${s} → ${e}`;
  };

  const getInitials = (name: string) => {
    const parts = (name || 'U').trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'U';
  };

  const moneyChartRows = [
    { label: 'Sales Revenue', value: Number(summary?.total_sales || 0), color: 'var(--accent-cyan)' },
    { label: 'Customer Deposits', value: Number(summary?.total_customer_deposits || 0), color: 'var(--accent-emerald)' },
    { label: 'Outstanding Receivables', value: Number(summary?.outstanding_customer_balance || 0), color: 'var(--accent-rose)' },
    { label: 'Customer Credit', value: Number(summary?.customer_credit_balance || 0), color: 'var(--accent-purple)' },
    { label: 'Excess Overpayments', value: Number(summary?.excess_payments || 0), color: 'var(--accent-amber)' },
  ];
  const moneyChartMax = Math.max(...moneyChartRows.map((row) => row.value), 1);

  const fleetChartRows = [
    { label: 'Available Stock', value: Number(summary?.vehicles_available || 0), color: 'var(--accent-emerald)' },
    { label: 'Reserved for Bookings', value: Number(summary?.vehicles_reserved || 0), color: 'var(--accent-amber)' },
    { label: 'Pending Allotments', value: Number(summary?.pending_allotment_requests || 0), color: 'var(--accent-purple)' },
    { label: 'Ready for Delivery', value: Number(summary?.vehicles_ready_for_delivery || 0), color: 'var(--accent-cyan)' },
  ];
  const fleetChartMax = Math.max(...fleetChartRows.map((row) => row.value), 1);
  const totalFleetUnits = fleetChartRows.reduce((acc, r) => acc + r.value, 0);
  const matrixChartMax = Math.max(...crossTab.map((row) => Number(row.total_sales || 0)), 1);

  const filteredCrossTab = useMemo(() => {
    const q = matrixQuery.trim().toLowerCase();
    if (!q) return crossTab;
    return crossTab.filter(
      (r) =>
        (r.salesperson_name || '').toLowerCase().includes(q) ||
        (r.model || '').toLowerCase().includes(q) ||
        (r.item_name || '').toLowerCase().includes(q)
    );
  }, [crossTab, matrixQuery]);

  const matrixTotals = useMemo(() => {
    return filteredCrossTab.reduce(
      (acc, r) => ({
        invoices: acc.invoices + (Number(r.invoice_count) || 0),
        units: acc.units + (Number(r.units_sold) || 0),
        sales: acc.sales + (Number(r.total_sales) || 0),
      }),
      { invoices: 0, units: 0, sales: 0 }
    );
  }, [filteredCrossTab]);

  const exportCrossTabCSV = () => {
    if (!filteredCrossTab.length) return;
    const headers = ['Salesperson', 'Model', 'Product Name', 'Invoice Count', 'Units Sold', 'Total Sales (ETB)'];
    const rows = filteredCrossTab.map((r) => [
      `"${r.salesperson_name}"`,
      `"${r.model || 'Standard'}"`,
      `"${r.item_name}"`,
      r.invoice_count,
      r.units_sold,
      r.total_sales,
    ]);
    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `sales_performance_cross_tab_${startDate}_to_${endDate}.csv`;
    link.click();
  };

  const DashboardBar = ({
    label,
    value,
    max,
    color,
    amount = false,
  }: {
    label: string;
    value: number;
    max: number;
    color: string;
    amount?: boolean;
  }) => {
    const width = Math.max(value > 0 ? 4 : 0, Math.min(100, (value / max) * 100));
    return (
      <div className="exec-bar-row">
        <div className="exec-bar-meta">
          <span className="exec-bar-label" title={label}>{label}</span>
          <span className="exec-bar-val" style={{ color }}>
            {amount ? formatETB(value) : `${value.toLocaleString('en-US')} units`}
          </span>
        </div>
        <div className="exec-bar-track">
          <div className="exec-bar-fill" style={{ width: `${width}%`, background: color }} />
        </div>
      </div>
    );
  };

  const renderSkeletonValue = (width = '130px') => (
    <div className="exec-skeleton" style={{ width, height: '28px' }} />
  );

  const isInitialLoad = loading && !summary;

  return (
    <div className="exec-dashboard">
      {/* Header & Controls */}
      <header className="exec-dash-header">
        <div className="exec-dash-title-group">
          <div className="exec-dash-icon">
            <LayoutDashboard size={22} />
          </div>
          <div>
            <h1 className="exec-dash-title">Executive Overview</h1>
            <div className="exec-dash-subtitle">
              <span>Real-time financial intelligence, fleet capacity & sales performance</span>
              <span className="exec-period-pill">
                <Calendar size={12} style={{ color: 'var(--accent-cyan)' }} />
                {formatPeriodLabel(startDate, endDate)}
              </span>
            </div>
          </div>
        </div>

        <div className="exec-dash-controls">
          <div className="exec-segmented" role="group" aria-label="Date range preset">
            {[
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
              { id: 'custom', label: 'Custom' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id as DatePreset)}
                className={`exec-seg-btn ${datePreset === p.id ? 'active' : ''}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchData(startDate, endDate)}
            disabled={loading}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.48rem 0.9rem', fontSize: '0.8rem' }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>{loading ? 'Syncing' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Custom Date Range Bar */}
      {datePreset === 'custom' && (
        <form onSubmit={handleCustomDateSubmit} className="exec-custom-date-bar">
          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginRight: '0.25rem' }}>
            Custom Range:
          </span>
          <input
            type="date"
            value={customStartDate}
            onChange={(e) => setCustomStartDate(e.target.value)}
            className={`exec-date-input ${dateError ? 'error' : ''}`}
          />
          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>to</span>
          <input
            type="date"
            value={customEndDate}
            onChange={(e) => setCustomEndDate(e.target.value)}
            className={`exec-date-input ${dateError ? 'error' : ''}`}
          />
          <button
            type="submit"
            disabled={loading}
            className="btn btn-cyan"
            style={{ padding: '0.4rem 0.9rem', fontSize: '0.78rem', fontWeight: 700 }}
          >
            {loading ? 'Applying...' : 'Apply Range'}
          </button>
          {dateError && (
            <span style={{ color: 'var(--accent-rose)', fontSize: '0.76rem', fontWeight: 600 }}>
              {dateError}
            </span>
          )}
        </form>
      )}

      {/* Error Banner */}
      {loadError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            background: 'rgba(244, 63, 94, 0.1)',
            border: '1px solid rgba(244, 63, 94, 0.35)',
            color: 'var(--accent-rose)',
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem 1.15rem',
            fontSize: '0.84rem',
            fontWeight: 600,
          }}
        >
          <AlertCircle size={17} />
          <span>{loadError}</span>
        </div>
      )}

      {/* SECTION 1: Financial & Order Snapshot (4 Balanced Cards) */}
      <section className="exec-section">
        <div className="exec-section-header">
          <h2 className="exec-section-title">
            <span className="exec-section-dot" style={{ background: 'var(--accent-cyan)' }} />
            Financial & Order Snapshot
          </h2>
          <span className="exec-section-meta">Consolidated from invoices, bookings & customer ledgers</span>
        </div>

        <div className="exec-kpi-grid">
          {/* Total Period Sales */}
          <div
            className={`exec-kpi-card hero ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('invoices')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Total Period Sales</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(0, 210, 211, 0.14)', color: 'var(--accent-cyan)' }}>
                <TrendingUp size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-cyan)' }}>
              {isInitialLoad ? renderSkeletonValue('160px') : formatETB(summary?.total_sales)}
            </div>
            <div className="exec-kpi-footer">
              <span>
                Approved invoices: <strong style={{ color: 'var(--text-primary)' }}>{summary?.invoice_count || 0}</strong>
              </span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>

          {/* Customer Deposits */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('payments')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Customer Deposits</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--accent-emerald)' }}>
                <Wallet size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-emerald)' }}>
              {isInitialLoad ? renderSkeletonValue('150px') : formatETB(summary?.total_customer_deposits)}
            </div>
            <div className="exec-kpi-footer">
              <span>Confirmed period deposits</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>

          {/* Outstanding Receivables */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('statement')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Outstanding Receivables</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(244, 63, 94, 0.12)', color: 'var(--accent-rose)' }}>
                <Receipt size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-rose)' }}>
              {isInitialLoad ? renderSkeletonValue('150px') : formatETB(summary?.outstanding_customer_balance)}
            </div>
            <div className="exec-kpi-footer">
              <span>Unsettled invoice balance</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>

          {/* Total Bookings */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('bookings')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Total Bookings</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(99, 102, 241, 0.12)', color: 'var(--accent-indigo)' }}>
                <CreditCard size={18} />
              </div>
            </div>
            <div className="exec-kpi-value">
              {isInitialLoad ? renderSkeletonValue('80px') : (summary?.total_bookings || 0).toLocaleString()}
              {!isInitialLoad && <span className="exec-kpi-unit">Orders</span>}
            </div>
            <div className="exec-kpi-footer">
              <span>Created in selected period</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Fleet & Delivery Pipeline (4 Balanced Cards) */}
      <section className="exec-section">
        <div className="exec-section-header">
          <h2 className="exec-section-title">
            <span className="exec-section-dot" style={{ background: 'var(--accent-emerald)' }} />
            Fleet & Delivery Pipeline
          </h2>
          <span className="exec-section-meta">Live physical inventory & dispatch readiness</span>
        </div>

        <div className="exec-kpi-grid">
          {/* Available Fleet Stock */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('vehicles')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Available Fleet Stock</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--accent-emerald)' }}>
                <CarFront size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-emerald)' }}>
              {isInitialLoad ? renderSkeletonValue('90px') : (summary?.vehicles_available || 0).toLocaleString()}
              {!isInitialLoad && <span className="exec-kpi-unit">Units</span>}
            </div>
            <div className="exec-kpi-footer">
              <span>Immediate delivery available</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>

          {/* Reserved Inventory */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('vehicles')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Reserved Inventory</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(245, 158, 11, 0.12)', color: 'var(--accent-amber)' }}>
                <Clock size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-amber)' }}>
              {isInitialLoad ? renderSkeletonValue('90px') : (summary?.vehicles_reserved || 0).toLocaleString()}
              {!isInitialLoad && <span className="exec-kpi-unit">Units</span>}
            </div>
            <div className="exec-kpi-footer">
              <span>Locked for verified bookings</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>

          {/* Pending Allotments */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('allotments')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Pending Allotments</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(168, 85, 247, 0.12)', color: 'var(--accent-purple)' }}>
                <Layers size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-purple)' }}>
              {isInitialLoad ? renderSkeletonValue('70px') : (summary?.pending_allotment_requests || 0).toLocaleString()}
              {!isInitialLoad && <span className="exec-kpi-unit">Requests</span>}
            </div>
            <div className="exec-kpi-footer">
              <span>Awaiting allotment approval</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>

          {/* Ready for Delivery */}
          <div
            className={`exec-kpi-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('deliveries')}
          >
            <div className="exec-kpi-top">
              <span className="exec-kpi-label">Ready for Delivery</span>
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(0, 210, 211, 0.12)', color: 'var(--accent-cyan)' }}>
                <CheckCircle2 size={18} />
              </div>
            </div>
            <div className="exec-kpi-value" style={{ color: 'var(--accent-cyan)' }}>
              {isInitialLoad ? renderSkeletonValue('90px') : (summary?.vehicles_ready_for_delivery || 0).toLocaleString()}
              {!isInitialLoad && <span className="exec-kpi-unit">Units</span>}
            </div>
            <div className="exec-kpi-footer">
              <span>PDI completed & gate pass ready</span>
              {onNavigateTab && <ArrowUpRight size={15} className="exec-kpi-arrow" />}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Settlements & Credit Watch (4 Balanced Compact Cards) */}
      <section className="exec-section">
        <div className="exec-section-header">
          <h2 className="exec-section-title">
            <span className="exec-section-dot" style={{ background: 'var(--accent-amber)' }} />
            Settlements & Credit Watch
          </h2>
          <span className="exec-section-meta">Customer credits, overpayments & refund queue</span>
        </div>

        <div className="exec-kpi-grid">
          <div
            className={`exec-compact-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('settlement')}
          >
            <div className="exec-compact-top">
              <span className="exec-kpi-label">Customer Credit</span>
              <span className="exec-compact-badge" style={{ background: 'rgba(168, 85, 247, 0.12)', color: 'var(--accent-purple)' }}>
                CREDIT
              </span>
            </div>
            <div className="exec-compact-value" style={{ color: 'var(--accent-purple)' }}>
              {isInitialLoad ? renderSkeletonValue('120px') : formatETB(summary?.customer_credit_balance)}
            </div>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Unallocated client credits</span>
          </div>

          <div
            className={`exec-compact-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('settlement')}
          >
            <div className="exec-compact-top">
              <span className="exec-kpi-label">Excess Overpayments</span>
              <span className="exec-compact-badge" style={{ background: 'rgba(245, 158, 11, 0.12)', color: 'var(--accent-amber)' }}>
                OVERPAID
              </span>
            </div>
            <div className="exec-compact-value" style={{ color: 'var(--accent-amber)' }}>
              {isInitialLoad ? renderSkeletonValue('120px') : formatETB(summary?.excess_payments)}
            </div>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Awaiting credit/refund routing</span>
          </div>

          <div
            className={`exec-compact-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('settlement')}
          >
            <div className="exec-compact-top">
              <span className="exec-kpi-label">Pending Refunds</span>
              <span className="exec-compact-badge" style={{ background: 'rgba(244, 63, 94, 0.12)', color: 'var(--accent-rose)' }}>
                QUEUE
              </span>
            </div>
            <div className="exec-compact-value" style={{ color: 'var(--accent-rose)' }}>
              {isInitialLoad ? renderSkeletonValue('60px') : (summary?.pending_refunds || 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Awaiting finance authorization</span>
          </div>

          <div
            className={`exec-compact-card ${onNavigateTab ? 'clickable' : ''}`}
            onClick={() => onNavigateTab?.('settlement')}
          >
            <div className="exec-compact-top">
              <span className="exec-kpi-label">Processed Refunds</span>
              <span className="exec-compact-badge" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--accent-emerald)' }}>
                FINALIZED
              </span>
            </div>
            <div className="exec-compact-value" style={{ color: 'var(--accent-emerald)' }}>
              {isInitialLoad ? renderSkeletonValue('60px') : (summary?.processed_refunds || 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Disbursed in selected period</span>
          </div>
        </div>
      </section>

      {/* SECTION 4: Visual Analytics */}
      <section className="exec-charts-grid">
        <div className="exec-panel">
          <div className="exec-panel-header">
            <div className="exec-panel-title-wrap">
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(0, 210, 211, 0.12)', color: 'var(--accent-cyan)', width: '30px', height: '30px' }}>
                <BarChart3 size={16} />
              </div>
              <h3 className="exec-panel-title">Financial Distribution</h3>
            </div>
            <span className="exec-panel-tag">ETB</span>
          </div>
          <div className="exec-bars-list">
            {moneyChartRows.map((row) => (
              <DashboardBar key={row.label} label={row.label} value={row.value} max={moneyChartMax} color={row.color} amount />
            ))}
          </div>
        </div>

        <div className="exec-panel">
          <div className="exec-panel-header">
            <div className="exec-panel-title-wrap">
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--accent-emerald)', width: '30px', height: '30px' }}>
                <CarFront size={16} />
              </div>
              <h3 className="exec-panel-title">Fleet Capacity Breakdown</h3>
            </div>
            <span className="exec-panel-tag">{totalFleetUnits.toLocaleString()} Units</span>
          </div>
          <div className="exec-bars-list">
            {fleetChartRows.map((row) => (
              <DashboardBar key={row.label} label={row.label} value={row.value} max={fleetChartMax} color={row.color} />
            ))}
          </div>
        </div>

        <div className="exec-panel">
          <div className="exec-panel-header">
            <div className="exec-panel-title-wrap">
              <div className="exec-kpi-icon-box" style={{ background: 'rgba(168, 85, 247, 0.12)', color: 'var(--accent-purple)', width: '30px', height: '30px' }}>
                <Users size={16} />
              </div>
              <h3 className="exec-panel-title">Top Sales by Rep</h3>
            </div>
            <span className="exec-panel-tag">Top {Math.min(crossTab.length, 6)}</span>
          </div>
          {crossTab.length === 0 ? (
            <div className="exec-empty-state" style={{ flex: 1, justifyContent: 'center' }}>
              <Users size={24} style={{ opacity: 0.4 }} />
              <span>No salesperson revenue in this period.</span>
            </div>
          ) : (
            <div className="exec-bars-list">
              {crossTab.slice(0, 6).map((row, index) => (
                <DashboardBar
                  key={`${row.salesperson_name}-${row.item_name}-${index}`}
                  label={`${row.salesperson_name} · ${row.model || 'Standard'}`}
                  value={Number(row.total_sales || 0)}
                  max={matrixChartMax}
                  color={['var(--accent-cyan)', 'var(--accent-emerald)', 'var(--accent-amber)', 'var(--accent-purple)', 'var(--accent-blue)', 'var(--accent-rose)'][index % 6]}
                  amount
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5: Sales Performance Matrix */}
      <section className="exec-table-card">
        <div className="exec-table-header">
          <div className="exec-panel-title-wrap">
            <div className="exec-kpi-icon-box" style={{ background: 'rgba(0, 210, 211, 0.12)', color: 'var(--accent-cyan)', width: '34px', height: '34px' }}>
              <Users size={17} />
            </div>
            <div>
              <h3 className="exec-panel-title" style={{ fontSize: '1rem' }}>
                Sales Performance Matrix
              </h3>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                Product × Salesperson breakdown ({filteredCrossTab.length} {filteredCrossTab.length === 1 ? 'entry' : 'entries'})
              </div>
            </div>
          </div>

          <div className="exec-table-actions">
            <div className="exec-search-wrap">
              <Search size={14} className="exec-search-icon" />
              <input
                type="text"
                value={matrixQuery}
                onChange={(e) => setMatrixQuery(e.target.value)}
                placeholder="Filter rep, model, or item..."
                className="exec-search-input"
              />
            </div>

            <button
              type="button"
              onClick={exportCrossTabCSV}
              disabled={!filteredCrossTab.length}
              className="btn btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', padding: '0.44rem 0.85rem' }}
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="exec-table">
            <thead>
              <tr>
                <th>Salesperson</th>
                <th>Model</th>
                <th>Product Item</th>
                <th style={{ textAlign: 'right' }}>Invoices</th>
                <th style={{ textAlign: 'right' }}>Units Sold</th>
                <th style={{ textAlign: 'right' }}>Total Revenue</th>
              </tr>
            </thead>
            <tbody>
              {filteredCrossTab.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ borderBottom: 'none' }}>
                    <div className="exec-empty-state">
                      <BarChart3 size={28} style={{ opacity: 0.35 }} />
                      <div>
                        {matrixQuery
                          ? `No sales records matching "${matrixQuery}".`
                          : `No product × salesperson sales recorded for ${formatPeriodLabel(startDate, endDate)}.`}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCrossTab.map((row, i) => (
                  <tr key={`${row.salesperson_id}-${row.item_id}-${i}`}>
                    <td>
                      <div className="exec-rep-cell">
                        <span className="exec-rep-avatar">{getInitials(row.salesperson_name)}</span>
                        <span>{row.salesperson_name}</span>
                      </div>
                    </td>
                    <td>
                      <span className="exec-model-pill">{row.model || 'Standard'}</span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{row.item_name}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{row.invoice_count}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{row.units_sold}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--accent-emerald)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatETB(row.total_sales)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredCrossTab.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={3} style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Filtered Totals
                  </td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {matrixTotals.invoices.toLocaleString()}
                  </td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {matrixTotals.units.toLocaleString()}
                  </td>
                  <td style={{ textAlign: 'right', color: 'var(--accent-emerald)', fontVariantNumeric: 'tabular-nums' }}>
                    {formatETB(matrixTotals.sales)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
};
