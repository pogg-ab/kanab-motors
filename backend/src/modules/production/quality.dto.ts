import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber,
  IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';

const identifier = /^[1-9]\d{0,18}$/;
const code = /^[A-Z][A-Z0-9_\-]{0,49}$/;

export const QUALITY_READ = ['QUALITY_VIEW', 'QUALITY_CONFIGURE', 'QUALITY_INSPECT', 'QUALITY_REWORK', 'QUALITY_REWORK_EXECUTE', 'QUALITY_DISPOSITION'];
export const SEVERITIES = ['CRITICAL', 'MAJOR', 'MINOR', 'OBSERVATION'] as const;
export const RESPONSE_TYPES = ['PASS_FAIL', 'YES_NO', 'NUMBER', 'MEASUREMENT', 'DROPDOWN', 'TEXT', 'SERIAL'] as const;

export class QualityCriterionDto {
  @Matches(code) code: string;
  @IsString() @IsNotEmpty() @MaxLength(200) description: string;
  @IsOptional() @IsString() @MaxLength(3000) instructions?: string;
  @IsOptional() @IsString() @MaxLength(100) section?: string;
  @IsOptional() @IsString() @MaxLength(60) unit?: string;
  @IsIn(RESPONSE_TYPES) responseType: typeof RESPONSE_TYPES[number];
  @IsOptional() @IsNumber() minimum?: number;
  @IsOptional() @IsNumber() maximum?: number;
  @IsOptional() @IsString() @MaxLength(300) expected?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) options?: string[];
  @IsBoolean() mandatory: boolean;
  @IsBoolean() evidenceRequired: boolean;
  @IsOptional() @IsBoolean() allowNotApplicable?: boolean;
  @IsOptional() @IsBoolean() allowDisposition?: boolean;
  @IsOptional() @IsBoolean() requiresVerification?: boolean;
  @Matches(code) category: string;
  @IsIn(SEVERITIES) severity: typeof SEVERITIES[number];
}

export class QualityCheckpointDto {
  @Matches(code) code: string;
  @IsString() @IsNotEmpty() @MaxLength(150) name: string;
  @IsOptional() @Matches(identifier) itemId?: string;
  @IsOptional() @Matches(identifier) stageId?: string;
  @IsOptional() @Matches(identifier) templateId?: string;
  @IsIn(['IN_PROCESS', 'STAGE_COMPLETION', 'FINAL_ASSEMBLY']) inspectionType: string;
  @IsBoolean() mandatory: boolean;
  @IsBoolean() safetyCritical: boolean;
  @IsInt() @Min(1) @Max(100) samplePercent: number;
  @IsInt() @Min(1) @Max(10000) sequence: number;
  @IsOptional() @IsInt() @Min(1) responsibleRoleId?: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => QualityCriterionDto)
  criteria: QualityCriterionDto[];
}

export class QualityResponseDto {
  @Matches(code) code: string;
  @IsString() @MaxLength(3000) value: string;
  @IsOptional() @IsString() @MaxLength(3000) notes?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(15) @IsString({ each: true }) @MaxLength(2000, { each: true }) evidence?: string[];
  @IsOptional() @IsBoolean() notApplicable?: boolean;
}

export class QualitySubmitDto {
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => QualityResponseDto) responses: QualityResponseDto[];
  @IsOptional() @IsString() @MaxLength(3000) remarks?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(15) @IsString({ each: true }) @MaxLength(2000, { each: true }) evidence?: string[];
}

export class QualityActionDto {
  @IsString() @IsNotEmpty() @MaxLength(3000) instructions: string;
  @IsInt() @Min(1) employeeId: number;
  @IsOptional() @Matches(identifier) teamId?: string;
  @IsOptional() @IsInt() @Min(1) supervisorId?: number;
  @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) dueDate: string;
  @IsIn(['LOW', 'NORMAL', 'HIGH', 'URGENT']) priority: string;
  @IsOptional() @IsArray() @ArrayMaxSize(15) @IsString({ each: true }) @MaxLength(2000, { each: true }) evidence?: string[];
}

export class QualityActionStatusDto {
  @IsIn(['IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED']) status: string;
  @IsString() @IsNotEmpty() @MaxLength(3000) remarks: string;
}

export class QualityReworkDto {
  @IsString() @IsNotEmpty() @MaxLength(3000) instructions: string;
  @IsOptional() @Matches(identifier) workstationId?: string;
}

export class QualityReasonDto {
  @IsString() @IsNotEmpty() @MaxLength(3000) reason: string;
  @IsOptional() @IsString() @MaxLength(3000) conditions?: string;
}

export class QualityActiveDto {
  @IsBoolean() active: boolean;
}

export class QualityCategoryDto extends QualityActiveDto {
  @Matches(code) code: string;
  @IsString() @IsNotEmpty() @MaxLength(150) name: string;
}
