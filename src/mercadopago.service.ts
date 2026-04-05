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
      this.logger.warn('MERCADOPAGO_ACCESS_TOKEN no está configurado en .env');
    }

    this.client = new MercadoPagoConfig({
      accessToken: accessToken || 'TEST-ACCESS-TOKEN',
    });
  }

  private get frontendUrl(): string {
    return this.configService.get('FRONTEND_URL') || 'http://localhost:3000';
  }

  private get backendUrl(): string {
    return this.configService.get('BACKEND_URL') || 'http://localhost:3002';
  }

  private get isProduction(): boolean {
    return !this.frontendUrl.includes('localhost');
  }

  async createSubscriptionPreference(params: {
    id: string;
    title: string;
    amount: number;
    email: string;
  }) {
    const preference = new Preference(this.client);

    // En test/localhost MP bloquea auto_return y no puede llamar a notification_url
    const body: Record<string, any> = {
      items: [
        {
          id: params.id,
          title: params.title,
          quantity: 1,
          unit_price: Number(params.amount),
          currency_id: 'ARS',
        },
      ],
      back_urls: {
        success: `${this.frontendUrl}/checkout/success`,
        failure: `${this.frontendUrl}/checkout/failure`,
        pending: `${this.frontendUrl}/checkout/pending`,
      },
      external_reference: params.id,
    };

    // Payer email: en test mode NO enviarlo si puede coincidir con la cuenta MP
    // (causa PA_UNAUTHORIZED_RESULT_FROM_POLICIES). En producción sí lo incluimos.
    if (this.isProduction) {
      body.payer = { email: params.email };
      body.auto_return = 'approved';
      body.notification_url = `${this.backendUrl}/mercadopago/webhook`;
    }

    this.logger.debug(`Creando preferencia MP${this.isProduction ? ' (prod)' : ' (test)'}: ${params.title} — $${params.amount}`);

    try {
      const response = await preference.create({ body: body as any });
      this.logger.log(`Preferencia creada: ${response.id}`);
      return response;
    } catch (error) {
      this.logger.error('Error creando preferencia MP:', error);
      throw error;
    }
  }

  async getPayment(paymentId: string) {
    const payment = new Payment(this.client);
    return payment.get({ id: paymentId });
  }
}
