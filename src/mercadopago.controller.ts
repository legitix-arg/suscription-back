import { Controller, Post, Body, Logger } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { MercadoPagoService } from './mercadopago.service';
import { PLAN_DEFS } from './plans.constants';

@Controller('mercadopago')
export class MercadoPagoController {
  private readonly logger = new Logger(MercadoPagoController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mp: MercadoPagoService
  ) {}

  @Post('webhook')
  async handleWebhook(@Body() body: any) {
    this.logger.log(`Webhook received: ${body.type} for id ${body.data?.id}`);
    
    // Process only payment notifications
    if (body.type === 'payment' && body.data?.id) {
        try {
            const payment = await this.mp.getPayment(body.data.id);
            const subscriptionId = payment.external_reference;
            
            if (payment.status === 'approved' && subscriptionId) {
                this.logger.log(`Payment approved for subscription ${subscriptionId}`);

                const sub = await this.prisma.subscription.update({
                    where: { id: subscriptionId },
                    data: { status: 'active', startDate: new Date() },
                });

                await this.prisma.subscriptionPayment.create({
                    data: {
                        subscriptionId,
                        amount: payment.transaction_amount || 0,
                        status: 'paid',
                        paidAt: new Date(),
                        transactionId: String(payment.id),
                        paymentMethod: (payment as any).payment_method_id ?? null,
                    }
                });

                // Activar plan en el tenant
                const planDef = PLAN_DEFS[sub.plan as string];
                if (planDef) {
                    await this.prisma.tenant.update({
                        where: { id: sub.tenantId },
                        data: { plan: sub.plan },
                    });
                }
            }
        } catch (error) {
            this.logger.error('Error processing webhook:', error);
        }
    }
    
    return { status: 'received' };
  }
}
