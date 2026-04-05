import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class ForecastService {
  constructor(private readonly prisma: PrismaService) {}

  async getForecast() {
    const [subscriptions, payments] = await Promise.all([
      this.prisma.subscription.findMany({
        where: { status: 'active' },
        include: { tenant: true },
      }),
      this.prisma.subscriptionPayment.findMany({
        where: { status: 'paid' },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    // Current MRR
    const mrr = subscriptions.reduce((sum, s) => {
      const monthly = s.billing === 'annually' ? Number(s.price) / 12 : Number(s.price);
      return sum + monthly;
    }, 0);

    // Historical payments grouped by month for trend
    const paymentsByMonth: Record<string, number> = {};
    for (const p of payments) {
      const key = `${new Date(p.createdAt).getFullYear()}-${String(new Date(p.createdAt).getMonth() + 1).padStart(2, '0')}`;
      paymentsByMonth[key] = (paymentsByMonth[key] ?? 0) + Number(p.amount);
    }
    const monthKeys = Object.keys(paymentsByMonth).sort().slice(-12);
    const historicalData = monthKeys.map(k => ({ month: k, revenue: paymentsByMonth[k] }));

    // Growth rate from last 3 months
    const last3 = historicalData.slice(-3);
    let growthRate = 0.05; // default 5%
    if (last3.length >= 2) {
      const rates: number[] = [];
      for (let i = 1; i < last3.length; i++) {
        if (last3[i - 1].revenue > 0) {
          rates.push((last3[i].revenue - last3[i - 1].revenue) / last3[i - 1].revenue);
        }
      }
      if (rates.length) growthRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    }

    // Project 12 months forward
    const scenarios = {
      conservative: this.projectMonths(mrr, Math.max(growthRate * 0.5, 0.02), 12),
      base: this.projectMonths(mrr, Math.max(growthRate, 0.03), 12),
      optimistic: this.projectMonths(mrr, Math.max(growthRate * 1.5, 0.08), 12),
    };

    // Churn simulation (assuming 2.8% monthly churn)
    const churnRate = 0.028;
    const projectedChurnLoss = mrr * churnRate;

    // Plan breakdown for MRR
    const planMrr = subscriptions.reduce<Record<string, number>>((acc, s) => {
      const monthly = s.billing === 'annually' ? Number(s.price) / 12 : Number(s.price);
      acc[s.plan] = (acc[s.plan] ?? 0) + monthly;
      return acc;
    }, {});

    return {
      currentMrr: mrr,
      currentArr: mrr * 12,
      growthRate: Math.round(growthRate * 100 * 10) / 10,
      projectedChurnLoss,
      historicalData,
      scenarios,
      planMrr,
      activeCount: subscriptions.length,
    };
  }

  private projectMonths(baseMrr: number, monthlyGrowth: number, months: number) {
    const now = new Date();
    return Array.from({ length: months }, (_, i) => {
      const date = new Date(now.getFullYear(), now.getMonth() + i + 1, 1);
      const label = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const revenue = baseMrr * Math.pow(1 + monthlyGrowth, i + 1);
      return { month: label, revenue: Math.round(revenue) };
    });
  }
}
