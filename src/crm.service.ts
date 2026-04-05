import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { ActivityService } from './activity.service';
import { LeadStage } from '@prisma/client';
import { randomUUID } from 'crypto';

@Injectable()
export class CrmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  /** Get all free-plan tenants enriched with their CRM lead note */
  async getLeads() {
    const [tenants, notes] = await Promise.all([
      this.prisma.tenant.findMany({
        where: { plan: 'free', deletedAt: null },
        include: {
          subscriptions: { take: 1, orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.leadNote.findMany(),
    ]);

    const noteMap = new Map(notes.map(n => [n.tenantId, n]));

    return tenants.map(t => ({
      ...t,
      lead: noteMap.get(t.id) ?? null,
      stage: (noteMap.get(t.id)?.stage ?? 'free_trial') as LeadStage,
    }));
  }

  /** Get all lead notes (for kanban — one per tenant) */
  async getAllNotes() {
    return this.prisma.leadNote.findMany({
      orderBy: { updatedAt: 'desc' },
    });
  }

  /** Upsert a lead note for a tenant */
  async upsertNote(data: {
    tenantId: string;
    tenantName: string;
    stage: LeadStage;
    note?: string;
    nextAction?: string;
    nextDate?: Date;
  }) {
    const existing = await this.prisma.leadNote.findFirst({ where: { tenantId: data.tenantId } });

    const stageChanged = existing && existing.stage !== data.stage;

    const result = existing
      ? await this.prisma.leadNote.update({
          where: { id: existing.id },
          data: {
            stage: data.stage,
            note: data.note,
            nextAction: data.nextAction,
            nextDate: data.nextDate,
          },
        })
      : await this.prisma.leadNote.create({
          data: {
            id: randomUUID(),
            tenantId: data.tenantId,
            tenantName: data.tenantName,
            stage: data.stage,
            note: data.note,
            nextAction: data.nextAction,
            nextDate: data.nextDate,
          },
        });

    if (stageChanged) {
      await this.activity.log({
        type: 'lead_stage_changed',
        description: `Lead "${data.tenantName}" movido de ${existing!.stage} → ${data.stage}`,
        tenantId: data.tenantId,
        tenantName: data.tenantName,
        meta: { from: existing!.stage, to: data.stage },
      });
    } else if (data.note) {
      await this.activity.log({
        type: 'note_added',
        description: `Nota agregada en "${data.tenantName}": ${data.note.slice(0, 80)}`,
        tenantId: data.tenantId,
        tenantName: data.tenantName,
      });
    }

    return result;
  }

  /** Kanban grouped by stage */
  async getKanban() {
    const leads = await this.getLeads();
    const stages: LeadStage[] = ['free_trial', 'contacted', 'demo_done', 'negotiating', 'converted', 'lost'];
    return stages.reduce<Record<string, typeof leads>>(
      (acc, stage) => ({ ...acc, [stage]: leads.filter(l => l.stage === stage) }),
      {} as Record<string, typeof leads>,
    );
  }

  /** Pipeline conversion stats */
  async getStats() {
    const leads = await this.getLeads();
    const total = leads.length;
    const byStage = leads.reduce<Record<string, number>>((acc, l) => {
      acc[l.stage] = (acc[l.stage] ?? 0) + 1;
      return acc;
    }, {});
    const conversionRate = total > 0 ? Math.round(((byStage['converted'] ?? 0) / total) * 100) : 0;
    const upcomingFollowUps = await this.prisma.leadNote.findMany({
      where: { nextDate: { gte: new Date(), lte: new Date(Date.now() + 7 * 86400000) } },
      orderBy: { nextDate: 'asc' },
    });
    return { total, byStage, conversionRate, upcomingFollowUps };
  }
}
