import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  POS_METHODS,
  type PosSaleRequest,
  type StaffInput,
  type MerchantStore,
} from '@saas/contracts';
import {
  Matches,
  IsEmail,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';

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

export class PosDto extends ConfirmPrivateSaleDto implements PosSaleRequest {
  @IsUUID() variantId!: string;
  @IsOptional() @IsUUID() intentId?: string;
  @IsOptional() @IsUUID() reservationId?: string;
  @IsOptional() @IsString() @Length(1, 60) customerName?: string;
  @IsOptional() @Matches(/^1\d{10}$/) phone?: string;
  @Matches(/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/) amount!: string;
  @IsIn(POS_METHODS) paymentMethod!: PosSaleRequest['paymentMethod'];
}
export class StoreDto implements MerchantStore {
  @IsString() @Length(1, 100) name!: string;
  @IsBoolean() open!: boolean;
}
export class StaffDto implements StaffInput {
  @IsString() @Length(1, 100) displayName!: string;
  @IsEmail() @MaxLength(200) email!: string;
  @IsString() @Length(10, 100) password!: string;
}
