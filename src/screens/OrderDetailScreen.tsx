// ─── OrderDetailScreen v2.2 ───────────────────────────────────────────────────

import { useState, useMemo } from 'react'
import { Icon, ICON_PATHS }   from '@/components/Icon'
import { EarningsSimulator }  from '@/components/EarningsSimulator'
import { RouteMap }           from '@/components/RouteMap'
import {
  calcNet, brlToEur, formatBRL, formatEUR,
  MUVV_RATES, CATEGORY_LABELS, calcFreightFromNF, NF_PCT_MIN, NF_PCT_MAX,
} from '@/utils/calculations'
import { SERVICE_COSTS, SERVICE_LABELS } from '@/types'
import type { Freight, FreightCategory, RouteWaypoint, AdditionalServices } from '@/types'

interface Props { freight: Freight | null }

const CAT_COLORS: Record<FreightCategory, string> = {
  light: '#57A6C1', heavy: '#3D6B7D', zpe: '#DAA520',
}

export function OrderDetailScreen({ freight }: Props) {
  const [category,   setCategory]   = useState<FreightCategory>(freight?.category ?? 'heavy')
  const [grossInput, setGrossInput] = useState<number>(freight?.value ?? 0)
  const [nfValue,    setNfValue]    = useState(freight?.nfValue ?? 0)
  const [nfPct,      setNfPct]      = useState(freight?.nfPct ?? 0.16)
  const [services,   setServices]   = useState<AdditionalServices>(
    freight?.services ?? { insurance: false, tracking: false, lockMonitor: false }
  )

  const computedGross = useMemo(() => {
    if (category === 'zpe' && nfValue > 0) return calcFreightFromNF(nfValue, nfPct)
    return Math.max(1, grossInput)
  }, [category, nfValue, nfPct, grossInput])

  const { gross, fee, services: servicesAmt, net, rate } = useMemo(
    () => calcNet(computedGross, category, services),
    [computedGross, category, services]
  )

  const routeWps = useMemo((): RouteWaypoint[] => {
    const wps: RouteWaypoint[] = []
    if (freight?.fromCoords) wps.push({ id:'o', ...freight.fromCoords, label:'Origem',  address:freight.from })
    if (freight?.toCoords)   wps.push({ id:'d', ...freight.toCoords,   label:'Destino', address:freight.to   })
    return wps
  }, [freight])

  const activeServices = (Object.keys(services) as (keyof AdditionalServices)[]).filter(k => services[k])

  return (
    <div className="flex-1 overflow-y-auto">

      {/* Hero */}
      <div className="bg-gradient-header-dark px-5 pt-14 pb-6 rounded-b-[28px]">
        <p className="text-white/50 text-[10px] uppercase tracking-widest mb-1">Frete Aceito</p>
        <h1 className="text-white text-lg font-extrabold mb-1 leading-snug line-clamp-2">{freight?.to ?? 'Destino'}</h1>
        {freight?.distanceKm ? (
          <p className="text-white/50 text-xs mb-4">📍 {freight.distanceKm.toFixed(1)} km de rota real</p>
        ) : null}
        <div className="bg-white/8 rounded-[18px] p-4 border border-muvv-accent/30">
          <p className="text-white/50 text-[10px] mb-1 uppercase tracking-widest">Valor Líquido</p>
          <div className="flex items-baseline gap-2">
            <span className="text-muvv-accent text-sm font-semibold">R$</span>
            <span className="text-muvv-accent text-glow-accent font-black" style={{ fontSize: 44 }}>
              {formatBRL(net)}
            </span>
          </div>
          {activeServices.length > 0 && (
            <p className="text-muvv-accent/70 text-[10px] mt-1">
              Inclui serviços: +R$ {formatBRL(servicesAmt)}
            </p>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {routeWps.length >= 2 && <RouteMap waypoints={routeWps} height={200} />}

        {/* Categoria */}
        <div className="bg-white rounded-2xl p-4 shadow-card">
          <p className="text-muvv-muted text-[11px] font-bold uppercase tracking-widest mb-2.5">Tipo de Carga</p>
          <div className="grid grid-cols-3 gap-2">
            {(['light','heavy','zpe'] as FreightCategory[]).map(cat => {
              const on = category === cat
              return (
                <button key={cat} onClick={() => setCategory(cat)}
                  className={`rounded-xl py-2.5 px-1 border-none cursor-pointer transition-all duration-200 ${on ? 'text-white' : 'bg-muvv-primary text-muvv-muted hover:text-muvv-dark'}`}
                  style={on ? { background: CAT_COLORS[cat], boxShadow: `0 4px 14px ${CAT_COLORS[cat]}44` } : {}}>
                  <p className="text-[11px] font-bold leading-snug">
                    {cat === 'light' ? '🚗 Carro' : cat === 'heavy' ? '🚛 Caminhão' : '⭐ ZPE'}
                  </p>
                  <p className={`text-[9px] mt-0.5 ${on ? 'opacity-70' : ''}`}>{(MUVV_RATES[cat]*100).toFixed(0)}% taxa</p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Valor bruto / NF */}
        {category === 'zpe' ? (
          <div className="bg-muvv-prestige-light rounded-2xl p-4 border border-muvv-prestige/20 shadow-card">
            <p className="text-muvv-prestige text-sm font-bold mb-3">📄 Nota Fiscal — Carga Especial ZPE</p>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-muvv-prestige text-lg font-bold">R$</span>
              <input type="number" value={nfValue || ''} placeholder="Valor da NF"
                onChange={e => setNfValue(Math.max(0, Number(e.target.value)))}
                className="flex-1 bg-white rounded-xl px-3 py-2 text-muvv-dark text-2xl font-black outline-none focus:ring-2 focus:ring-muvv-prestige/30 border border-muvv-prestige/20" />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-muvv-prestige/70">
                <span>{(NF_PCT_MIN*100).toFixed(0)}%</span>
                <span className="font-bold">{(nfPct*100).toFixed(0)}% do valor da NF</span>
                <span>{(NF_PCT_MAX*100).toFixed(0)}%</span>
              </div>
              <input type="range" min={NF_PCT_MIN} max={NF_PCT_MAX} step={0.01} value={nfPct}
                onChange={e => setNfPct(Number(e.target.value))}
                className="w-full accent-amber-500" />
              {nfValue > 0 && (
                <p className="text-muvv-prestige text-sm font-extrabold text-center mt-1">
                  Frete = R$ {formatBRL(calcFreightFromNF(nfValue, nfPct))}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-4 shadow-card">
            <p className="text-muvv-muted text-[11px] font-bold uppercase tracking-widest mb-2">Valor Bruto</p>
            <div className="flex items-center gap-2">
              <span className="text-muvv-muted text-xl font-semibold">R$</span>
              <input type="number" value={grossInput}
                onChange={e => setGrossInput(Math.max(1, Number(e.target.value)))}
                className="flex-1 bg-transparent outline-none text-muvv-dark text-3xl font-black" />
            </div>
            {freight?.distanceKm ? (
              <p className="text-muvv-muted text-[10px] mt-1">
                Calculado: {freight.distanceKm.toFixed(1)} km × base {CATEGORY_LABELS[category]}
              </p>
            ) : null}
          </div>
        )}

        {/* Serviços adicionais */}
        <div className="bg-white rounded-2xl p-4 shadow-card">
          <p className="text-muvv-muted text-[11px] font-bold uppercase tracking-widest mb-3">Serviços Adicionais</p>
          <div className="space-y-2">
            {(Object.keys(services) as (keyof AdditionalServices)[]).map(key => (
              <button key={key}
                onClick={() => setServices(prev => ({ ...prev, [key]: !prev[key] }))}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer border-2 transition-all ${
                  services[key]
                    ? 'bg-muvv-accent-light border-muvv-accent/30'
                    : 'bg-muvv-primary border-transparent'
                }`}>
                <span className={`text-sm font-semibold ${services[key] ? 'text-muvv-accent' : 'text-muvv-dark'}`}>
                  {SERVICE_LABELS[key]}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-muvv-muted text-xs">+R$ {SERVICE_COSTS[key]}</span>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                    services[key] ? 'bg-muvv-accent border-muvv-accent' : 'border-muvv-border'
                  }`}>
                    {services[key] && <Icon path={ICON_PATHS.check} size={10} color="white" strokeWidth={3} />}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Breakdown financeiro */}
        <div className="bg-white rounded-[18px] overflow-hidden shadow-card divide-y divide-muvv-border">
          <div className="flex justify-between items-center px-4 py-3.5">
            <p className="text-muvv-dark text-sm">Valor Bruto</p>
            <span className="text-muvv-dark text-[15px] font-bold">R$ {formatBRL(gross)}</span>
          </div>
          <div className="flex justify-between items-start px-4 py-3.5 bg-red-50/40">
            <div>
              <p className="text-muvv-dark text-sm">Taxa Muvv ({(rate*100).toFixed(0)}%) — {CATEGORY_LABELS[category]}</p>
              <p className="text-muvv-muted text-[10px] mt-0.5">Plataforma, seguro e suporte</p>
            </div>
            <span className="text-red-400 text-[15px] font-bold">-R$ {formatBRL(fee)}</span>
          </div>
          {servicesAmt > 0 && (
            <div className="flex justify-between items-start px-4 py-3.5 bg-blue-50/40">
              <div>
                <p className="text-muvv-dark text-sm">Serviços Adicionais</p>
                <p className="text-muvv-muted text-[10px] mt-0.5">{activeServices.map(k => SERVICE_LABELS[k].split(' ').slice(1).join(' ')).join(' · ')}</p>
              </div>
              <span className="text-blue-500 text-[15px] font-bold">+R$ {formatBRL(servicesAmt)}</span>
            </div>
          )}
          <div className="flex justify-between items-start px-4 py-3.5 bg-gradient-accent-light">
            <div>
              <p className="text-muvv-accent text-sm font-extrabold">✓ VALOR LÍQUIDO</p>
              <p className="text-muvv-secondary text-[10px] mt-0.5">Depositado em até 2h</p>
            </div>
            <span className="text-muvv-accent text-[22px] font-black">R$ {formatBRL(net)}</span>
          </div>
        </div>

        {/* Euro ZPE */}
        {category === 'zpe' && (
          <div className="bg-gradient-prestige rounded-2xl p-4 border border-muvv-prestige/20 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-muvv-prestige/15 flex items-center justify-center flex-shrink-0">
              <Icon path={ICON_PATHS.euro} size={20} color="#DAA520" />
            </div>
            <div>
              <p className="text-muvv-prestige text-xs font-bold mb-0.5">Equivalente Euro — ZPE Export</p>
              <p className="text-amber-700 text-xl font-black">€ {formatEUR(brlToEur(net))}</p>
              <p className="text-amber-600 text-[10px]">1 EUR = R$ 5,50</p>
            </div>
          </div>
        )}

        <EarningsSimulator initialGross={computedGross} initialCategory={category} />

        <div className="bg-white rounded-2xl p-4 flex items-center gap-3 shadow-card border border-muvv-prestige/15">
          <Icon path={ICON_PATHS.shield} size={22} color="#DAA520" />
          <div>
            <p className="text-muvv-prestige text-xs font-bold">Cargo Insurance Gold · Muvv Holding</p>
            <p className="text-muvv-muted text-xs">Cobertura total inclusa para fretes ZPE</p>
          </div>
        </div>
        <div className="h-4" />
      </div>
    </div>
  )
}
