import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { randomUUID } from 'crypto';

const DEFAULTS: Record<string, string> = {
  maintenanceMode: 'false',
  maintenanceMessage: 'Estamos realizando tareas de mantenimiento. Volvemos pronto.',
  siteName: 'Legitix',
  supportEmail: 'soporte@legitix.app',
  notifyOnNewClient: 'true',
  notifyOnPayment: 'true',
};

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAll(): Promise<Record<string, string>> {
    const rows = await this.prisma.adminSettings.findMany();
    const result = { ...DEFAULTS };
    for (const row of rows) {
      result[row.key] = row.value;
    }
    return result;
  }

  async get(key: string): Promise<string> {
    const row = await this.prisma.adminSettings.findUnique({ where: { key } });
    return row?.value ?? DEFAULTS[key] ?? '';
  }

  async set(key: string, value: string): Promise<void> {
    await this.prisma.adminSettings.upsert({
      where: { key },
      update: { value, updatedAt: new Date() },
      create: { id: randomUUID(), key, value },
    });
  }

  async setMany(data: Record<string, string>): Promise<Record<string, string>> {
    for (const [key, value] of Object.entries(data)) {
      await this.set(key, value);
    }
    return this.getAll();
  }
}
