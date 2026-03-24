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
            
            // Map Mercado Pago status to our PaymentStatus enum
            if (payment.status === 'approved' && subscriptionId) {
                this.logger.log(`Payment approved for subscription ${subscriptionId}`);
                
                // Update subscription status using Typed Client
                await this.prisma.subscription.update({
                    where: { id: subscriptionId },
                    data: { 
                      status: 'active',
                      startDate: new Date(),
                    }
                });

                // Record the payment using Typed Client
                await this.prisma.subscriptionPayment.create({
                    data: {
                        subscriptionId,
                        amount: payment.transaction_amount || 0,
                        status: 'paid', // Usamos el valor del enum PaymentStatus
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
