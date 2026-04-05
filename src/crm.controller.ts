import { Controller, Get, Post, Body } from '@nestjs/common';
import { CrmService } from './crm.service';
import { LeadStage } from '@prisma/client';

@Controller('crm')
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('leads')
  getLeads() {
    return this.crm.getLeads();
  }

  @Get('kanban')
  getKanban() {
    return this.crm.getKanban();
  }

  @Get('stats')
  getStats() {
    return this.crm.getStats();
  }

  @Post('note')
  upsertNote(
    @Body() body: {
      tenantId: string;
      tenantName: string;
      stage: LeadStage;
      note?: string;
      nextAction?: string;
      nextDate?: string;
    },
  ) {
    return this.crm.upsertNote({
      ...body,
      nextDate: body.nextDate ? new Date(body.nextDate) : undefined,
    });
  }
}
