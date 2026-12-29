import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { CreateProductRestockRequest } from '@saas/contracts';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const MONEY = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;

export class CreateProductRestockDto implements CreateProductRestockRequest {
  @ApiProperty({ type: String, description: '客户端生成的幂等键', minLength: 8, maxLength: 100 })
  @IsString()
  @Length(8, 100)
  idempotencyKey!: string;

  @ApiProperty({ type: Number, minimum: 0, description: '商品当前乐观锁版本' })
  @IsInt()
  @Min(0)
  version!: number;

  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  variantId!: string;

  @ApiProperty({ type: Number, minimum: 1, maximum: 1_000_000 })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity!: number;

  @ApiProperty({ type: String, enum: ['stock_only', 'stock_and_publish'] })
  @IsIn(['stock_only', 'stock_and_publish'])
  action!: CreateProductRestockRequest['action'];

  @ApiPropertyOptional({ type: String, maxLength: 100, description: '商家内部当前库位' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  storageLocation?: string;

  @ApiPropertyOptional({ type: String, example: '12800.00', description: '本批次总成本' })
  @IsOptional()
  @Matches(MONEY)
  totalCostPrice?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  appraiserEmployeeId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  recyclingTypeId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid' })
  @IsOptional()
  @IsUUID()
  recyclingEmployeeId?: string;

  @ApiPropertyOptional({ type: String, maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  recyclingNotes?: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @IsDateString()
  recycledAt?: string;

  @ApiPropertyOptional({ type: [String], maxItems: 9, description: 'purpose=receipt 的图片资产' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(9)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  receiptMediaIds?: string[];

  @ApiPropertyOptional({ type: String, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
