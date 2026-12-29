import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { AppDataSource } from './config/data-source';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { LookupsModule } from './modules/lookups/lookups.module';
import { CustomersModule } from './modules/customers/customers.module';
import { ProductsModule } from './modules/products/products.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { EnquiriesModule } from './modules/enquiries/enquiries.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ExcessModule } from './modules/excess/excess.module';
import { RefundsModule } from './modules/refunds/refunds.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { ShipmentsModule } from './modules/shipments/shipments.module';
import { AllotmentsModule } from './modules/allotments/allotments.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { DeliveriesModule } from './modules/deliveries/deliveries.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ReportsModule } from './modules/reports/reports.module';
import { SparePartsModule } from './modules/spare-parts/spare-parts.module';
import { ImportRequisitionsModule } from './modules/import-requisitions/import-requisitions.module';
import { CompanyProfileModule } from './modules/company-profile/company-profile.module';
import { CkdSkdModule } from './modules/ckd-skd/ckd-skd.module';
import { ProductionModule } from './modules/production/production.module';
import { VehicleHistoryModule } from './modules/vehicle-history/vehicle-history.module';
import { PermissionGuard } from './common/guards/permission.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      ...AppDataSource.options,
      autoLoadEntities: true,
    }),
    AuditModule,
    AuthModule,
    LookupsModule,
    CustomersModule,
    ProductsModule,
    VehiclesModule,
    LedgerModule,
    EnquiriesModule,
    BookingsModule,
    PaymentsModule,
    ExcessModule,
    RefundsModule,
    SuppliersModule,
    PurchaseOrdersModule,
    ShipmentsModule,
    AllotmentsModule,
    ApprovalsModule,
    InvoicesModule,
    DeliveriesModule,
    DocumentsModule,
    InventoryModule,
    ReportsModule,
    SparePartsModule,
    ImportRequisitionsModule,
    CompanyProfileModule,
    CkdSkdModule,
    ProductionModule,
    VehicleHistoryModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
  ],
})
export class AppModule {}
