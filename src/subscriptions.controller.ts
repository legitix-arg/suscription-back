import { Controller, Get, Post, Body, Param } from '@nestjs/common';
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
    return (this.prisma as any).subscription.findMany({
      include: { tenant: true }
    });
  }

  @Get('stats')
  async getStats() {
    const totalRevenue = await (this.prisma as any).subscriptionPayment.aggregate({
      _sum: { amount: true },
      where: { status: 'paid' }
    });

    const activeSubscriptions = await (this.prisma as any).subscription.count({
      where: { status: 'active' }
    });

    return {
      totalRevenue: (totalRevenue as any)._sum.amount || 0,
      activeSubscriptions,
      target: 150000,
    };
  }

  @Post()
  async create(@Body() data: any) {
    return (this.prisma as any).subscription.create({
      data: {
        ...data,
        startDate: new Date(),
      }
    });
  }

  @Post(':id/checkout')
  async createCheckout(@Param('id') id: string, @Body() body: { email: string }) {
    const sub = await (this.prisma as any).subscription.findUnique({
      where: { id },
      include: { tenant: true }
    });

    if (!sub) throw new Error('Subscription not found');

    const preference = await this.mp.createSubscriptionPreference({
      id: sub.id,
      title: `Plan ${sub.plan} - ${sub.tenant.nombre}`,
      amount: Number(sub.price),
      email: body.email || sub.tenant.email
    });

    return {
      preferenceId: preference.id,
      initPoint: preference.init_point
    };
  }
}
