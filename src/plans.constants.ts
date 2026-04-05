export interface PlanDef {
  id: string;
  nombre: string;
  precioMensual: number;   // ARS — precio cobrado mensualmente
  precioAnual: number;     // ARS — precio mensual equivalente al pagar 12 meses por adelantado
  esGratis: boolean;
}

export const PLAN_DEFS: Record<string, PlanDef> = {
  free: {
    id: 'free',
    nombre: 'Free',
    precioMensual: 0,
    precioAnual: 0,
    esGratis: true,
  },
  starter: {
    id: 'starter',
    nombre: 'Starter',
    precioMensual: 15_000,
    precioAnual: 12_500,   // = $150.000/año (ahorro ~17%)
    esGratis: false,
  },
  standard: {
    id: 'standard',
    nombre: 'Professional',
    precioMensual: 38_000,
    precioAnual: 31_500,   // = $378.000/año (ahorro ~17%)
    esGratis: false,
  },
  estudio: {
    id: 'estudio',
    nombre: 'Estudio',
    precioMensual: 75_000,
    precioAnual: 62_500,   // = $750.000/año (ahorro ~17%)
    esGratis: false,
  },
};
