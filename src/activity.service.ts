import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { ActivityType } from '@prisma/client';
import { randomUUID } from 'crypto';

export interface LogPayload {
  type: ActivityType;
  description: string;
  tenantId?: string;
  tenantName?: string;
  meta?: Record<string, any>;
}

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async log(payload: LogPayload) {
    return this.prisma.activityLog.create({
      data: {
        id: randomUUID(),
        type: payload.type,
        description: payload.description,
        tenantId: payload.tenantId,
        tenantName: payload.tenantName,
        meta: payload.meta ?? {},
      },
    });
  }

  async getAll(opts?: { tenantId?: string; type?: ActivityType; limit?: number; offset?: number }) {
    return this.prisma.activityLog.findMany({
      where: {
        ...(opts?.tenantId ? { tenantId: opts.tenantId } : {}),
        ...(opts?.type ? { type: opts.type } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: opts?.limit ?? 100,
      skip: opts?.offset ?? 0,
    });
  }

  async getStats() {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);

    const [total, today, week] = await Promise.all([
      this.prisma.activityLog.count(),
      this.prisma.activityLog.count({ where: { createdAt: { gte: startOfDay } } }),
      this.prisma.activityLog.count({ where: { createdAt: { gte: startOfWeek } } }),
    ]);

    return { total, today, week };
  }
}
