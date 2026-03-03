// ─── Tipos globais do app Muvv v2.2 ──────────────────────────────────────────

/** Categorias de carga */
export type FreightCategory = 'light' | 'heavy' | 'zpe'

export type Screen    = 'home' | 'docs' | 'wallet' | 'order' | 'profile'
export type NavTab    = Exclude<Screen, 'order'>
export type SimPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly'

/** Serviços adicionais opcionais */
export interface AdditionalServices {
  insurance:   boolean  // Seguro de carga
  tracking:    boolean  // Rastreamento GPS
  lockMonitor: boolean  // Monitoramento com travas
}

/** Custo fixo de cada serviço adicional (R$) */
export const SERVICE_COSTS: Record<keyof AdditionalServices, number> = {
  insurance:   85,
  tracking:    45,
  lockMonitor: 65,
}

export const SERVICE_LABELS: Record<keyof AdditionalServices, string> = {
  insurance:   '🛡 Seguro de Carga',
  tracking:    '📡 Rastreamento GPS',
  lockMonitor: '🔒 Monitoramento com Travas',
}

/** Dados de um frete */
export interface Freight {
  from:         string
  to:           string
  distance:     string
  distanceKm:   number           // km real retornado pelo OSRM
  durationMin:  number           // minutos reais retornados pelo OSRM
  value:        number           // valor bruto calculado
  category:     FreightCategory
  nfValue?:     number           // valor da NF (só para ZPE/especial)
  nfPct?:       number           // % da NF usada (14%–18%)
  services?:    AdditionalServices
  fromCoords?:  { lat: number; lng: number }
  toCoords?:    { lat: number; lng: number }
}

export interface FreightCalc {
  gross:    number  // bruto antes de taxas
  fee:      number  // taxa Muvv
  services: number  // total serviços adicionais
  net:      number  // líquido para o motorista
  rate:     number  // taxa decimal
}

export interface Transaction {
  id:     number
  label:  string
  type:   'credit' | 'debit'
  amount: number
  cat:    string
  time:   string
  euro?:  number
}

export interface DocItem {
  id:       string
  label:    string
  subtitle: string
  iconPath: string
  required: boolean
  isGold?:  boolean
}

export interface RouteWaypoint {
  id:      string
  lat:     number
  lng:     number
  label:   string
  address: string
}

export interface NominatimResult {
  place_id:     number
  display_name: string
  lat:          string
  lon:          string
  address: {
    road?:     string
    suburb?:   string
    city?:     string
    town?:     string
    village?:  string
    state?:    string
    country?:  string
    postcode?: string
  }
}

/** Projeção do motorista */
export interface SimProjection {
  period:     SimPeriod
  deliveries: number
  revenue:    number
  fees:       number
  net:        number
  fuel:       number
  profit:     number
}

/** Projeção da plataforma Muvv (empresa) */
export interface MuvvProjection {
  period:        SimPeriod
  totalRevenue:  number   // receita bruta total dos fretes
  lightFees:     number   // taxas de carga pequena (15%)
  heavyFees:     number   // taxas de carga média (12%)
  zpeFees:       number   // taxas de carga especial (10%)
  serviceFees:   number   // receita de serviços adicionais
  totalPlatform: number   // total que entra para a Muvv
}
