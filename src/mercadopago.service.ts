import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';

@Injectable()
export class MercadoPagoService {
  private readonly logger = new Logger(MercadoPagoService.name);
  private readonly client: MercadoPagoConfig;

  constructor(private readonly configService: ConfigService) {
    const accessToken = this.configService.get<string>('MERCADOPAGO_ACCESS_TOKEN');
    
    if (!accessToken) {
      this.logger.warn('MERCADOPAGO_ACCESS_TOKEN not found in environment');
    }

    this.client = new MercadoPagoConfig({
      accessToken: accessToken || 'TEST-ACCESS-TOKEN',
    });
  }

  async createSubscriptionPreference(params: {
    id: string;
    title: string;
    amount: number;
    email: string;
  }) {
    const preference = new Preference(this.client);
    
    try {
      const response = await preference.create({
        body: {
          items: [
            {
              id: params.id,
              title: params.title,
              quantity: 1,
              unit_price: Number(params.amount),
              currency_id: 'ARS',
            },
          ],
          payer: {
            email: params.email,
          },
          back_urls: {
            success: `${this.configService.get('FRONTEND_URL') || 'http://localhost:3000'}/checkout/success`,
            failure: `${this.configService.get('FRONTEND_URL') || 'http://localhost:3000'}/checkout/error`,
            pending: `${this.configService.get('FRONTEND_URL') || 'http://localhost:3000'}/checkout/pending`,
          },
          auto_return: 'approved',
          notification_url: `${this.configService.get('BACKEND_URL') || 'http://localhost:3002'}/mercadopago/webhook`,
          external_reference: params.id,
        },
      });
      
      return response;
    } catch (error) {
      this.logger.error('Error creating MP preference:', error);
      throw error;
    }
  }

  async getPayment(paymentId: string) {
    const payment = new Payment(this.client);
    return payment.get({ id: paymentId });
  }
}
