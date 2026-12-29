import { ArrayMaxSize, Equals, IsArray, IsBoolean, IsOptional, IsUUID } from 'class-validator';
import type {
  AddCartItemRequest,
  UpdateCartItemRequest,
  UpdateCartSelectionRequest,
} from '@saas/contracts';

export class AddCartItemDto implements AddCartItemRequest {
  @IsUUID() variantId!: string;
  @Equals(1) quantity!: 1;
}

export class UpdateCartItemDto implements UpdateCartItemRequest {
  @IsOptional() @Equals(1) quantity?: 1;
  @IsOptional() @IsBoolean() selected?: boolean;
}

export class UpdateCartSelectionDto implements UpdateCartSelectionRequest {
  @IsArray() @ArrayMaxSize(100) @IsUUID('4', { each: true }) selectedItemIds!: string[];
}
