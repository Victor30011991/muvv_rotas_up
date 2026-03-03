// ─── Lógica financeira central — Muvv Rotas v2.2 ─────────────────────────────

import type {
  FreightCategory, FreightCalc, SimPeriod, SimProjection,
  MuvvProjection, AdditionalServices,
} from '@/types'
import { SERVICE_COSTS } from '@/types'

// ── Taxas da plataforma Muvv ──────────────────────────────────────────────────
export const MUVV_RATES: Record<FreightCategory, number> = {
  light: 0.15,   // Carros Pequenos (Fiorino/Strada/etc) — 15%
  heavy: 0.12,   // Caminhões Médios                     — 12%
  zpe:   0.10,   // Cargas ZPE                           — 10%
}

export const CATEGORY_LABELS: Record<FreightCategory, string> = {
  light: 'Carga Pequena (Carro/Pick-up)',
  heavy: 'Carga Média (Caminhão Médio)',
  zpe:   'Carga Especial (ZPE)',
}

export const CATEGORY_SHORT: Record<FreightCategory, string> = {
  light: 'Carro',
  heavy: 'Caminhão Médio',
  zpe:   'Especial ZPE',
}

// ── Parâmetros de Câmbio e ZPE ───────────────────────────────────────────────
export const EUR_BRL_RATE = 5.5
export const NF_PCT_MIN     = 0.14
export const NF_PCT_MAX     = 0.18
export const NF_PCT_DEFAULT = 0.16

/**
 * Calcula o valor bruto do frete ZPE a partir do valor da Nota Fiscal.
 */
export function calcFreightFromNF(nfValue: number, pct = NF_PCT_DEFAULT): number {
  return nfValue * pct
}

/**
 * ✅ CÁLCULO DE FRETE ESCALONADO — MUVV ROTAS
 * Regras: 
 * - Saída fixa até 5km
 * - Valor por KM extra até 50km (Urbano)
 * - Valor por KM extra acima de 50km (Rodoviário)
 */
export function calcFreightFromKm(distanceKm: number, category: FreightCategory): number {
  if (category === 'zpe') return 0;

  let basePrice = 0;           // Valor de saída (até 5km)
  let extraKmUrbano = 0;       // Até 50km
  let extraKmRodoviario = 0;   // Acima de 50km
  
  const thresholdSaida = 5;
  const thresholdRodoviario = 50;

  // Configuração das faixas por categoria
  if (category === 'light') {
    // Fiorino, Strada, Hilux, Montana, D20...
    basePrice = 50.00;
    extraKmUrbano = 2.50;
    extraKmRodoviario = 3.50;
  } 
  else if (category === 'heavy') {
    // Pequenos Caminhões abertos/fechados
    basePrice = 150.00;
    extraKmUrbano = 3.50;
    extraKmRodoviario = 5.00;
  }

  // 1. Caso esteja dentro da franquia de saída
  if (distanceKm <= thresholdSaida) {
    return basePrice;
  }

  // 2. Cálculo dos KMs excedentes
  const kmAcimaDaSaida = distanceKm - thresholdSaida;

  if (distanceKm <= thresholdRodoviario) {
    // Cálculo apenas urbano (entre 5km e 50km)
    return Math.round(basePrice + (kmAcimaDaSaida * extraKmUrbano));
  } else {
    // Cálculo misto (5km até 50km urbano + o que passar de 50km rodoviário)
    const kmUrbanos = thresholdRodoviario - thresholdSaida; // 45km
    const kmRodoviarios = distanceKm - thresholdRodoviario;
    
    const total = basePrice + (kmUrbanos * extraKmUrbano) + (kmRodoviarios * extraKmRodoviario);
    return Math.round(total);
  }
}

/**
 * Total dos serviços adicionais selecionados.
 */
export function calcServicesTotal(services?: AdditionalServices): number {
  if (!services) return 0
  return (Object.keys(services) as (keyof AdditionalServices)[])
    .filter(k => services[k])
    .reduce((sum, k) => sum + SERVICE_COSTS[k], 0)
}

/**
 * Cálculo principal: Bruto → Taxa Muvv → Serviços → Líquido do motorista.
 */
export function calcNet(
  gross:    number,
  category: FreightCategory,
  services?: AdditionalServices,
): FreightCalc {
  const rate         = MUVV_RATES[category]
  const fee          = gross * rate
  const servicesAmt  = calcServicesTotal(services)
  const net          = gross - fee + servicesAmt

  return { gross, fee, services: servicesAmt, net, rate }
}

// ── Utilitários de Formatação ────────────────────────────────────────────────
export function brlToEur(brl: number): number { return brl / EUR_BRL_RATE }

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatEUR(value: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function periodMultiplier(period: SimPeriod): number {
  return { daily: 1, weekly: 7, monthly: 30, yearly: 365 }[period]
}

/**
 * Projeção de ganhos do MOTORISTA.
 */
export function calcSimProjection(
  grossPerFreight: number,
  freightsPerDay:  number,
  fuelCostPerKm:   number,
  avgKmPerFreight: number,
  category:        FreightCategory,
  period:          SimPeriod,
): SimProjection {
  const days       = periodMultiplier(period)
  const deliveries = freightsPerDay * days
  const revenue    = grossPerFreight * deliveries
  const fees       = revenue * MUVV_RATES[category]
  const net        = revenue - fees
  const fuel       = fuelCostPerKm * avgKmPerFreight * deliveries
  const profit     = net - fuel

  return { period, deliveries, revenue, fees, net, fuel, profit }
}

/**
 * Projeção de faturamento da PLATAFORMA MUVV.
 */
export function calcMuvvProjection(
  lightPerDay:       number,
  lightAvgGross:     number,
  heavyPerDay:       number,
  heavyAvgGross:     number,
  zpePerDay:         number,
  zpeAvgGross:       number,
  servicesPerFreight: number,
  period:            SimPeriod,
): MuvvProjection {
  const days = periodMultiplier(period)

  const lightRevenue = lightPerDay  * lightAvgGross * days
  const heavyRevenue = heavyPerDay  * heavyAvgGross * days
  const zpeRevenue   = zpePerDay    * zpeAvgGross   * days
  const totalFreights = (lightPerDay + heavyPerDay + zpePerDay) * days

  const lightFees   = lightRevenue * MUVV_RATES.light
  const heavyFees   = heavyRevenue * MUVV_RATES.heavy
  const zpeFees     = zpeRevenue   * MUVV_RATES.zpe
  const serviceFees = totalFreights * servicesPerFreight

  return {
    period,
    totalRevenue:  lightRevenue + heavyRevenue + zpeRevenue,
    lightFees,
    heavyFees,
    zpeFees,
    serviceFees,
    totalPlatform: lightFees + heavyFees + zpeFees + serviceFees,
  }
}