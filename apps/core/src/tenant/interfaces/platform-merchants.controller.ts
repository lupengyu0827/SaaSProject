import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import type { PlatformMerchant, UpdatePlatformMerchant } from '@saas/contracts';
import { PlatformMerchants } from '../infrastructure/platform-merchants.js';
@Controller('platform/merchants')
export class PlatformMerchantsController {
  constructor(
    @Inject(PlatformMerchants)
    private readonly merchants: Pick<PlatformMerchants, 'list' | 'update'>,
  ) {}
  @Get() list(@Headers('authorization') header: string): Promise<PlatformMerchant[]> {
    return this.merchants.list(header);
  }
  @Get(':id') async detail(
    @Headers('authorization') header: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PlatformMerchant | undefined> {
    return (await this.merchants.list(header, id))[0];
  }
  @Patch(':id') update(
    @Headers('authorization') header: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdatePlatformMerchant,
  ): Promise<{ updated: boolean }> {
    return this.merchants.update(header, id, input);
  }
}
