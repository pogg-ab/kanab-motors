import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnsureTaxConfigurationFields1711000000021 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tax_configuration
        ADD COLUMN IF NOT EXISTS calculation_base VARCHAR(50) DEFAULT 'VEHICLE_PRICE',
        ADD COLUMN IF NOT EXISTS priority INT DEFAULT 1,
        ADD COLUMN IF NOT EXISTS effective_from DATE DEFAULT '2026-01-01',
        ADD COLUMN IF NOT EXISTS effective_to DATE;
    `);
  }

  async down(): Promise<void> {
    // Older installations may already have these columns and stored tax rules.
  }
}
