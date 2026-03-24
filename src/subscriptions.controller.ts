import { Controller, Get, Post, Body, Param, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { MercadoPagoService } from './mercadopago.service';

@Controller('subscriptions')
export class SubscriptionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mp: MercadoPagoService
  ) {}

  @Get()
  async findAll() {
    // Usamos el cliente real de Prisma con los modelos reales de Legitix
    return this.prisma.subscription.findMany({
      include: { tenant: true }
    });
  }

  @Get('stats')
  async getStats() {
    const totalRevenue = await this.prisma.subscriptionPayment.aggregate({
      _sum: { amount: true },
      where: { status: 'paid' }
    });

    const activeSubscriptions = await this.prisma.subscription.findMany({
      where: { status: 'active' }
    });

    const totalTenants = await this.prisma.tenant.count();

    // Distribución de planes
    const distribution: Record<string, number> = {};
    activeSubscriptions.forEach(sub => {
      distribution[sub.plan] = (distribution[sub.plan] || 0) + 1;
    });

    return {
      totalRevenue: totalRevenue._sum.amount || 0,
      activeSubscriptions: activeSubscriptions.length,
      totalTenants,
      distribution,
      target: 150000,
      churnRate: 2.8, // Mocked for now as we don't have historical cancellations
      retentionRate: 97.2,
    };
  }

  @Get('recent-payments')
  async getRecentPayments() {
    return this.prisma.subscriptionPayment.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: {
          include: { tenant: true }
        }
      }
    });
  }

  @Get('payments')
  async getPayments() {
    return this.prisma.subscriptionPayment.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: {
          include: { tenant: true }
        }
      }
    });
  }

  @Get('tenants')
  async getTenants() {
    return this.prisma.tenant.findMany({
      include: {
        subscriptions: {
          where: { status: 'active' },
          take: 1,
          orderBy: { createdAt: 'desc' }
        }
      }
    });
  }

  @Post()
  async create(@Body() data: any) {
    return this.prisma.subscription.create({
      data: {
        ...data,
        startDate: new Date(),
      }
    });
  }

  @Post(':id/checkout')
  async createCheckout(@Param('id') id: string, @Body() body: { email?: string }) {
    const sub = await this.prisma.subscription.findUnique({
      where: { id },
      include: { tenant: true }
    });

    if (!sub) throw new NotFoundException('Subscription not found');

    // Tenant en Legitix no tiene 'email' directo, lo tomamos del body o enviamos placeholder si no hay
    const preference = await this.mp.createSubscriptionPreference({
      id: sub.id,
      title: `Plan ${sub.plan} - ${sub.tenant.nombre}`,
      amount: Number(sub.price),
      email: body.email || 'cliente@legitix.app' // Fallback ya que Tenant no tiene email
    });

    return {
      preferenceId: preference.id,
      initPoint: preference.init_point
    };
  }
}
