import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { ActivityService } from './activity.service';
import { ActivityType } from '@prisma/client';

@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  getAll(
    @Query('tenantId') tenantId?: string,
    @Query('type') type?: ActivityType,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.activity.getAll({
      tenantId,
      type,
      limit: limit ? parseInt(limit) : 100,
      offset: offset ? parseInt(offset) : 0,
    });
  }

  @Get('stats')
  getStats() {
    return this.activity.getStats();
  }

  @Post()
  log(@Body() body: { type: ActivityType; description: string; tenantId?: string; tenantName?: string; meta?: Record<string, any> }) {
    return this.activity.log(body);
  }
}
