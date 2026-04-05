import { Controller, Get, Post, Body, Param, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { MercadoPagoService } from './mercadopago.service';
import { PLAN_DEFS } from './plans.constants';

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

  @Post('tenants')
  async createTenant(@Body() body: { nombre: string; email: string; phone?: string; plan: string; billing: string; price: number }) {
    const { randomUUID } = await import('crypto');

    const tenant = await this.prisma.tenant.create({
      data: {
        id: randomUUID(),
        nombre: body.nombre,
        plan: body.plan as any,
        configJson: { email: body.email, phone: body.phone ?? '' },
      },
    });

    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + (body.billing === 'annually' ? 12 : 1));

    await this.prisma.subscription.create({
      data: {
        id: randomUUID(),
        tenantId: tenant.id,
        plan: body.plan as any,
        status: 'active',
        price: body.price,
        billing: body.billing,
        startDate: new Date(),
        endDate,
      },
    });

    return tenant;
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

  /**
   * Endpoint público para el checkout desde la landing page.
   * Crea el tenant + subscription y devuelve el initPoint de MercadoPago.
   * Para plan free devuelve { free: true }.
   */
  @Post('checkout-public')
  async createPublicCheckout(@Body() body: {
    nombre: string;
    email: string;
    phone?: string;
    plan: string;
    billing: 'monthly' | 'annually';
  }) {
    const planDef = PLAN_DEFS[body.plan];
    if (!planDef) {
      throw new BadRequestException(`Plan inválido: "${body.plan}". Planes válidos: ${Object.keys(PLAN_DEFS).join(', ')}`);
    }

    const { randomUUID } = await import('crypto');
    const tenantId = randomUUID();
    const subId = randomUUID();

    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + (body.billing === 'annually' ? 12 : 1));

    const price = body.billing === 'annually'
      ? planDef.precioAnual * 12   // monto total si paga el año adelantado
      : planDef.precioMensual;

    await this.prisma.tenant.create({
      data: {
        id: tenantId,
        nombre: body.nombre,
        plan: body.plan as any,
        configJson: { email: body.email, phone: body.phone ?? '' },
      },
    });

    await this.prisma.subscription.create({
      data: {
        id: subId,
        tenantId,
        plan: body.plan as any,
        status: planDef.esGratis ? 'active' : 'trialing',
        price,
        billing: body.billing,
        startDate: new Date(),
        endDate: planDef.esGratis ? null : endDate,
      },
    });

    if (planDef.esGratis) {
      return { free: true, tenantId };
    }

    const preference = await this.mp.createSubscriptionPreference({
      id: subId,
      title: `Legitix ${planDef.nombre} - ${body.billing === 'annually' ? 'Anual' : 'Mensual'}`,
      amount: price,
      email: body.email,
    });

    return {
      initPoint: preference.init_point,
      preferenceId: preference.id,
      tenantId,
      subscriptionId: subId,
    };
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
