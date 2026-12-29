import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

export class CreatePurchaseIntentDto {
  @ApiProperty({ enum: ['cart'], example: 'cart' })
  @IsIn(['cart'])
  source!: 'cart';

  @ApiProperty({ minLength: 8, maxLength: 100 })
  @IsString()
  @Length(8, 100)
  idempotencyKey!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  @IsIn([true])
  riskAcknowledged!: true;
}

export class UpdateStoreContactProfileDto {
  @ApiProperty({ minLength: 3, maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @Length(3, 64)
  wechatId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  qrMediaAssetId!: string;

  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;
}

export class PurchaseIntentListQueryDto {
  @ApiPropertyOptional({ enum: ['new', 'contacted', 'completed', 'closed'] })
  @IsOptional()
  @IsIn(['new', 'contacted', 'completed', 'closed'])
  status?: 'new' | 'contacted' | 'completed' | 'closed';

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  pageSize?: number;
}

export class UpdatePurchaseIntentStatusDto {
  @ApiProperty({ enum: ['contacted', 'closed'] })
  @IsIn(['contacted', 'closed'])
  status!: 'contacted' | 'closed';

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class ConfirmPrivateSaleDto {
  @ApiProperty({ minLength: 8, maxLength: 100 })
  @IsString()
  @Length(8, 100)
  idempotencyKey!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  @IsIn([true])
  declarationAcknowledged!: true;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
