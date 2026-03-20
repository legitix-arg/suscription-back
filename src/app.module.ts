import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma.service';
import { SubscriptionsController } from './subscriptions.controller';
import { MercadoPagoService } from './mercadopago.service';
import { MercadoPagoController } from './mercadopago.controller';

@Module({
  imports: [ConfigModule.forRoot()],
  controllers: [AppController, SubscriptionsController, MercadoPagoController],
  providers: [AppService, PrismaService, MercadoPagoService],
})
export class AppModule {}
