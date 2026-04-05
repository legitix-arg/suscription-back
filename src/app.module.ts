import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma.service';
import { SubscriptionsController } from './subscriptions.controller';
import { MercadoPagoService } from './mercadopago.service';
import { MercadoPagoController } from './mercadopago.controller';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { SupportService } from './support.service';
import { SupportController } from './support.controller';
import { ActivityService } from './activity.service';
import { ActivityController } from './activity.controller';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';
import { ForecastService } from './forecast.service';
import { ForecastController } from './forecast.controller';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';

@Module({
  imports: [ConfigModule.forRoot()],
  controllers: [
    AppController,
    SubscriptionsController,
    MercadoPagoController,
    SettingsController,
    SupportController,
    ActivityController,
    CrmController,
    ForecastController,
    AuthController,
  ],
  providers: [
    AppService,
    PrismaService,
    MercadoPagoService,
    SettingsService,
    SupportService,
    ActivityService,
    CrmService,
    ForecastService,
    AuthService,
  ],
})
export class AppModule {}
