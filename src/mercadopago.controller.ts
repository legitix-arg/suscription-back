import { Controller, Post, Body, Logger } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { MercadoPagoService } from './mercadopago.service';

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
                
                // Update subscription status
                await (this.prisma as any).subscription.update({
                    where: { id: subscriptionId },
                    data: { 
                      status: 'active',
                      startDate: new Date(),
                      // End date depends on billing, let's say 1 month/year from now
                    }
                });

                // Record the payment
                await (this.prisma as any).subscriptionPayment.create({
                    data: {
                        subscriptionId,
                        amount: payment.transaction_amount,
                        status: 'paid',
                        paidAt: new Date()
                    }
                });
            }
        } catch (error) {
            this.logger.error('Error processing webhook:', error);
        }
    }
    
    return { status: 'received' };
  }
}
