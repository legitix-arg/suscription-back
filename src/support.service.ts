import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { randomUUID } from 'crypto';

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async getConversations() {
    const messages = await this.prisma.supportMessage.findMany({
      orderBy: { createdAt: 'desc' },
    });

    const map = new Map<string, { tenantId: string; tenantName: string; lastMessage: string; lastAt: Date; unread: number }>();
    for (const m of messages) {
      if (!map.has(m.tenantId)) {
        map.set(m.tenantId, {
          tenantId: m.tenantId,
          tenantName: m.tenantName,
          lastMessage: m.content,
          lastAt: m.createdAt,
          unread: 0,
        });
      }
      if (!m.read && !m.fromAdmin) {
        const conv = map.get(m.tenantId)!;
        conv.unread += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime());
  }

  async getMessages(tenantId: string) {
    return this.prisma.supportMessage.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(tenantId: string, tenantName: string, content: string, fromAdmin = false) {
    return this.prisma.supportMessage.create({
      data: { id: randomUUID(), tenantId, tenantName, content, fromAdmin },
    });
  }

  async markRead(tenantId: string) {
    await this.prisma.supportMessage.updateMany({
      where: { tenantId, fromAdmin: false, read: false },
      data: { read: true },
    });
  }

  async getUnreadCount(): Promise<number> {
    return this.prisma.supportMessage.count({
      where: { fromAdmin: false, read: false },
    });
  }
}
