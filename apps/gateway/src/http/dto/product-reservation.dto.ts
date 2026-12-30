import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumberString,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type {
  CancelProductReservationRequest,
  CreateProductReservationRequest,
  ProductReservationListQuery,
  UpdateProductReservationRequest,
} from '@saas/contracts';

export class CreateProductReservationDto implements CreateProductReservationRequest {
  @IsString() @Length(8, 100) idempotencyKey!: string;
  @IsUUID() productId!: string;
  @IsUUID() variantId!: string;
  @IsInt() @Min(1) @Max(1000000) quantity!: number;
  @IsOptional() @IsDateString() expiresAt?: string;
  @IsOptional() @IsObject() customerSnapshot?: CreateProductReservationRequest['customerSnapshot'];
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
  @IsOptional() @IsNumberString() depositDeclaredAmount?: string;
  @IsOptional()
  @IsIn(['paid', 'unpaid'])
  depositStatus?: CreateProductReservationRequest['depositStatus'];
  @IsOptional() @IsDateString() expectedDealAt?: string;
  @IsOptional() @IsUUID() salespersonId?: string;
  @IsOptional() @IsString() @MaxLength(100) salespersonName?: string;
  @IsOptional() @IsNumberString() expectedDealAmount?: string;
  @IsOptional() @IsString() @MaxLength(500) deliveryAddress?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(9) @IsUUID('4', { each: true }) receiptMediaIds?: string[];
}
export class CancelProductReservationDto implements CancelProductReservationRequest {
  @IsInt() @Min(0) version!: number;
  @IsString() @Length(1, 200) reason!: string;
}
export class UpdateProductReservationDto implements UpdateProductReservationRequest {
  @IsInt() @Min(0) version!: number;
  @IsOptional() @IsUUID() salespersonId?: string;
  @IsOptional() @IsString() @MaxLength(100) salespersonName?: string;
  @IsOptional() @IsNumberString() depositDeclaredAmount?: string;
  @IsOptional() @IsNumberString() expectedDealAmount?: string;
  @IsOptional() @IsString() @MaxLength(500) deliveryAddress?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(9) @IsUUID('4', { each: true }) receiptMediaIds?: string[];
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}
export class ProductReservationListQueryDto implements ProductReservationListQuery {
  @IsOptional() @IsUUID() productId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number;
  @IsOptional() @IsString() @MaxLength(100) keyword?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional()
  @IsIn(['all', 'active', 'converted', 'canceled', 'expired'])
  status?: ProductReservationListQuery['status'];
  @IsOptional() @IsString() @MaxLength(100) lockedBy?: string;
  @IsOptional()
  @IsIn(['paid', 'unpaid'])
  depositStatus?: ProductReservationListQuery['depositStatus'];
  @IsOptional() @IsDateString() lockedStartAt?: string;
  @IsOptional() @IsDateString() lockedEndAt?: string;
  @IsOptional()
  @IsIn(['lockedAt', 'expectedDealAt', 'updatedAt'])
  sortBy?: ProductReservationListQuery['sortBy'];
  @IsOptional() @IsIn(['asc', 'desc']) sortOrder?: ProductReservationListQuery['sortOrder'];
}
