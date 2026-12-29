import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandingProvider } from './context/BrandingContext';
import { ModalProvider } from './context/ModalContext';
import { LoginPage } from './pages/auth/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { CustomersPage } from './pages/customers/CustomersPage';
import { ProductsPage } from './pages/products/ProductsPage';
import { VehiclesPage } from './pages/vehicles/VehiclesPage';
import { AuditLogsPage } from './pages/audit/AuditLogsPage';
import { StatementOfAccountPage } from './pages/ledger/StatementOfAccountPage';
import { EnquiriesPage } from './pages/enquiries/EnquiriesPage';
import { BookingsPage } from './pages/bookings/BookingsPage';
import { PaymentsPage } from './pages/payments/PaymentsPage';
import { SettlementPage } from './pages/settlement/SettlementPage';
import { AllotmentPage } from './pages/allotment/AllotmentPage';
import { SuppliersPage } from './pages/procurement/SuppliersPage';
import { PurchaseOrdersPage } from './pages/procurement/PurchaseOrdersPage';
import { ImportRequisitionsPage } from './pages/procurement/ImportRequisitionsPage';
import { ShipmentsPage } from './pages/shipments/ShipmentsPage';
import { ShipmentDetailPage } from './pages/shipments/ShipmentDetailPage';
import { ProcurementReportsPage } from './pages/reports/ProcurementReportsPage';
import { UsersPage } from './pages/users/UsersPage';
import { InvoicesPage } from './pages/invoices/InvoicesPage';
import { DeliveriesPage } from './pages/deliveries/DeliveriesPage';
import { ApprovalsPage } from './pages/approvals/ApprovalsPage';
import { DocumentsPage } from './pages/documents/DocumentsPage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { ReportsHubPage } from './pages/reports/ReportsHubPage';
import { SparePartsPage } from './pages/spare-parts/SparePartsPage';
import { CompanyProfilePage } from './pages/settings/CompanyProfilePage';
import { CkdSkdIntegrationPage } from './pages/ckd-skd/CkdSkdIntegrationPage';
import { ProductionManagementPage } from './pages/production/ProductionManagementPage';
import { AssemblyOperationsPage } from './pages/production/AssemblyOperationsPage';
import { MaterialExecutionPage } from './pages/production/MaterialExecutionPage';
import { VehicleHistoryPage } from './pages/vehicles/VehicleHistoryPage';
import { canAccessTab, getFirstAuthorizedTab } from './authz/permissions';

const QualityControlPage = lazy(() => import('./pages/production/QualityControlPage').then(({ QualityControlPage }) => ({ default: QualityControlPage })));

function MainAppContent() {
  const { user, isAuthenticated, loading, hasPermission } = useAuth();
  const isAdmin =
    user?.role?.roleName === 'ADMIN' ||
    user?.role?.roleName === 'SUPER_ADMIN' ||
    user?.permissions?.includes('ALL_PERMISSIONS');

  const [activeTab, setActiveTab] = useState<string>(() => {
    const sessionNavigated = sessionStorage.getItem('kanab_admin_navigated');
    if (!sessionNavigated) {
      return 'dashboard';
    }
    return localStorage.getItem('kanab_active_tab') || 'dashboard';
  });
  const [selectedShipmentId, setSelectedShipmentId] = useState<string | null>(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const fallbackTab = getFirstAuthorizedTab(hasPermission);
  const canAccessActiveTab = canAccessTab(activeTab, hasPermission);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      if (isAdmin && !sessionStorage.getItem('kanab_admin_navigated')) {
        setActiveTab('dashboard');
        localStorage.setItem('kanab_active_tab', 'dashboard');
      } else if (!canAccessActiveTab) {
        setActiveTab(fallbackTab);
        localStorage.setItem('kanab_active_tab', fallbackTab);
        setSelectedShipmentId(null);
      }
    }
  }, [activeTab, canAccessActiveTab, fallbackTab, isAuthenticated, loading, isAdmin]);

  if (loading) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-primary)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            border: '3px solid rgba(0, 210, 211, 0.2)',
            borderTopColor: 'var(--accent-cyan)',
            animation: 'spin 0.8s linear infinite',
            marginBottom: '1rem',
          }}
        />
        <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>Verifying enterprise session...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const handleTabChange = (tab: string) => {
    if (!canAccessTab(tab, hasPermission)) {
      return;
    }
    sessionStorage.setItem('kanab_admin_navigated', 'true');
    setActiveTab(tab);
    localStorage.setItem('kanab_active_tab', tab);
    setIsMobileNavOpen(false);
    if (tab !== 'shipments') {
      setSelectedShipmentId(null);
    }
  };

  const getModuleTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return 'Executive Management: Real-Time Intelligence & Fleet Dashboard';
      case 'reports':
        return 'Enterprise Intelligence: Unified Reporting & Analytics Engine';
      case 'invoices':
        return 'Operations: Sales Invoices, VAT Calculation & Financial Settlement';
      case 'deliveries':
        return 'Operations: Delivery Handover, PDI Station & Official Gate Pass';
      case 'approvals':
        return 'Internal Controls: Unified Approval Queue & Policy Engine';
      case 'documents':
        return 'Document Management: Unified Document Center & Registry';
      case 'inventory':
        return 'Inventory & Warehouses: Stock Balances, State Machine & Transfers';
      case 'shipments':
        return selectedShipmentId
          ? 'Import Management: Shipment Control & Landed Cost Engine'
          : 'Import Management: Multi-Stage Shipment Tracking & Allocation';
      case 'purchase-orders':
        return 'Procurement: Purchase Orders & Line Allocations';
      case 'suppliers':
        return 'Procurement: International Suppliers & Manufacturers';
      case 'procurement-reports':
        return 'Analytics: Import Pipeline Bottlenecks & Executive Reports';
      case 'ckd-skd':
        return 'Assembly Integration: CKD/SKD Batches, Customs Clearance & Serial Traceability';
      case 'production':
        return 'Manufacturing: Production Planning, BOMs, Orders & Job Cards';
      case 'assembly-operations':
        return 'Shop-Floor Execution: Assembly Stages, Workstations, Job Cards & Labour';
      case 'quality-control':
        return 'In-Process Quality Control and Rework';
      case 'vehicle-history':
        return 'VIN Traceability: Digital Vehicle History & Component Ledger';
      case 'material-execution':
        return 'Manufacturing: Material Picking, Issuance, Satellite Stores & Variance';
      case 'statement':
        return 'Financial Engine: Customer Ledger & Statement of Account';
      case 'enquiries':
        return 'Sales Pipeline: Enquiries, Quotes & Live 15% VAT Engine';
      case 'bookings':
        return 'Sales Pipeline: Advance Order Bookings & Vehicle Allocations';
      case 'allotments':
        return 'Vehicle Allotment Management: Physical VIN & Chassis Allocation';
      case 'payments':
        return 'Financial Engine: Bank Receipt Vouchers (BRV) & Customer Deposits';
      case 'settlement':
        return 'Financial Engine: Excess Routing & Customer Refunds';
      case 'customers':
        return 'Core Masters: Customer & Dealer Directory';
      case 'products':
        return 'Core Masters: Product & Vehicle Master Catalog';
      case 'spare-parts':
        return 'Spare Parts & POS: Parts Catalog, Stock Balances & Direct Sales';
      case 'vehicles':
        return 'Core Masters: Physical Vehicle Units Tracking (Chassis & Engine)';
      case 'users':
        return 'System Governance: Identity & Access Management (RBAC)';
      case 'audit':
        return 'System Intelligence: Audit Trail & Compliance';
      case 'company-profile':
        return 'Settings: Company Profile & Importer Information';
      default:
        return 'KANAB Motors SIMS';
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', maxHeight: '100vh', width: '100%', overflow: 'hidden' }}>
      {/* Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
      />

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', maxHeight: '100vh', overflow: 'hidden' }}>
        <Navbar
          currentModuleTitle={getModuleTitle()}
          onToggleSidebar={() => setIsMobileNavOpen(!isMobileNavOpen)}
        />

        <main style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: 'var(--bg-primary)', overscrollBehavior: 'contain' }}>
          {/* KMSICAMS-7 Pages */}
          {canAccessActiveTab && activeTab === 'dashboard' && <DashboardPage onNavigateTab={(tab) => handleTabChange(tab)} />}
          {canAccessActiveTab && activeTab === 'reports' && <ReportsHubPage />}

          {/* KMSICAMS-6 Pages */}
          {canAccessActiveTab && activeTab === 'invoices' && <InvoicesPage />}
          {canAccessActiveTab && activeTab === 'deliveries' && <DeliveriesPage />}
          {canAccessActiveTab && activeTab === 'approvals' && <ApprovalsPage />}
          {canAccessActiveTab && activeTab === 'documents' && <DocumentsPage />}

          {/* KMSICAMS-4 Pages */}
          {canAccessActiveTab && activeTab === 'inventory' && <InventoryPage />}
          {canAccessActiveTab && activeTab === 'ckd-skd' && <CkdSkdIntegrationPage />}
          {canAccessActiveTab && activeTab === 'production' && <ProductionManagementPage onOpenQuality={canAccessTab('quality-control', hasPermission) ? () => handleTabChange('quality-control') : undefined} />}
          {canAccessActiveTab && activeTab === 'assembly-operations' && <AssemblyOperationsPage onOpenQuality={canAccessTab('quality-control', hasPermission) ? () => handleTabChange('quality-control') : undefined} />}
          {canAccessActiveTab && activeTab === 'quality-control' && (
            <Suspense fallback={<p role="status" style={{ padding: '1.5rem' }}>Loading in-process quality…</p>}><QualityControlPage /></Suspense>
          )}
          {canAccessActiveTab && activeTab === 'vehicle-history' && <VehicleHistoryPage />}
          {canAccessActiveTab && activeTab === 'material-execution' && <MaterialExecutionPage />}

          {/* KMSICAMS-3 Pages */}
          {canAccessActiveTab && activeTab === 'shipments' &&
            (selectedShipmentId ? (
              <ShipmentDetailPage
                shipmentId={selectedShipmentId}
                onBack={() => setSelectedShipmentId(null)}
              />
            ) : (
              <ShipmentsPage onSelectShipment={(id) => setSelectedShipmentId(id)} />
            ))}
          {canAccessActiveTab && activeTab === 'import-requisitions' && <ImportRequisitionsPage />}
          {canAccessActiveTab && activeTab === 'purchase-orders' && <PurchaseOrdersPage />}
          {canAccessActiveTab && activeTab === 'suppliers' && <SuppliersPage />}
          {canAccessActiveTab && activeTab === 'procurement-reports' && <ProcurementReportsPage />}

          {/* KMSICAMS-2 Pages */}
          {canAccessActiveTab && activeTab === 'statement' && <StatementOfAccountPage />}
          {canAccessActiveTab && activeTab === 'enquiries' && <EnquiriesPage />}
          {canAccessActiveTab && activeTab === 'bookings' && <BookingsPage />}
          {canAccessActiveTab && activeTab === 'allotments' && <AllotmentPage />}
          {canAccessActiveTab && activeTab === 'payments' && <PaymentsPage />}
          {canAccessActiveTab && activeTab === 'settlement' && <SettlementPage />}

          {/* KMSICAMS-1 Pages */}
          {canAccessActiveTab && activeTab === 'customers' && <CustomersPage />}
          {canAccessActiveTab && activeTab === 'products' && <ProductsPage />}
          {canAccessActiveTab && activeTab === 'spare-parts' && <SparePartsPage />}
          {canAccessActiveTab && activeTab === 'vehicles' && <VehiclesPage />}
          {canAccessActiveTab && activeTab === 'users' && <UsersPage />}
          {canAccessActiveTab && activeTab === 'audit' && <AuditLogsPage />}
          {canAccessActiveTab && activeTab === 'company-profile' && <CompanyProfilePage />}

          {/* Access Denied (RBAC) */}
          {!canAccessActiveTab && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '70vh',
                padding: '3rem',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-rose, #ef4444)',
                  fontSize: '1.75rem',
                  fontWeight: 900,
                  marginBottom: '1.25rem',
                }}
              >
                ✕
              </div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.5rem 0' }}>
                Access Denied (403 Forbidden)
              </h2>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', fontSize: '0.875rem', margin: '0 0 1.5rem 0', lineHeight: 1.6 }}>
                Your assigned role does not hold authorization to access this module. Role-Based Access Control (RBAC) enforces strict departmental and operational boundaries.
              </p>
              <button
                className="btn btn-cyan"
                onClick={() => handleTabChange(fallbackTab)}
                style={{ fontWeight: 700 }}
              >
                Return to Authorized Workspace
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <BrandingProvider>
        <AuthProvider>
          <ModalProvider>
            <MainAppContent />
          </ModalProvider>
        </AuthProvider>
      </BrandingProvider>
    </ThemeProvider>
  );
}

export default App;
