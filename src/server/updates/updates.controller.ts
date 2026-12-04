import { Controller, Get, Header, Query } from '@nestjs/common';
import { UpdatesService } from './updates.service';

@Controller('updates')
export class UpdatesController {
  constructor(private readonly updates: UpdatesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  check(@Query('refresh') refresh: string | undefined) {
    return this.updates.check(refresh === 'true');
  }
}
