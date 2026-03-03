// ─── HomeScreen v2.2 — Saudação dinâmica, KM→frete, NF para ZPE, serviços ────

import { useState, useCallback, useMemo } from 'react'
import { RouteMap }            from '@/components/RouteMap'
import { AddressAutocomplete } from '@/components/AddressAutocomplete'
import { SlideToAccept }       from '@/components/SlideToAccept'
import {
  calcNet, calcFreightFromKm, calcFreightFromNF, formatBRL,
  MUVV_RATES, CATEGORY_LABELS, CATEGORY_SHORT, NF_PCT_MIN, NF_PCT_MAX, NF_PCT_DEFAULT,
} from '@/utils/calculations'
import { Icon, ICON_PATHS } from '@/components/Icon'
import { SERVICE_COSTS, SERVICE_LABELS } from '@/types'
import type { Freight, RouteWaypoint, FreightCategory, AdditionalServices } from '@/types'

interface Props { onOrderDetail: (freight: Freight) => void }

const PIN_COLORS = ['#1CC8C8','#57A6C1','#DAA520','#3D6B7D','#E57373','#81C784']
const MAX_STOPS  = 4

const CAT_COLORS: Record<FreightCategory, string> = {
  light: '#57A6C1', heavy: '#3D6B7D', zpe: '#DAA520',
}

function getGreeting(): string {
  const h = new Date().getHours()
  if (h >= 5  && h < 12) return 'Bom dia'
  if (h >= 12 && h < 18) return 'Boa tarde'
  return 'Boa noite'
}

const EMPTY_SERVICES: AdditionalServices = {
  insurance: false, tracking: false, lockMonitor: false,
}

export function HomeScreen({ onOrderDetail }: Props) {
  const [slots,        setSlots]        = useState<(RouteWaypoint | null)[]>([null, null])
  const [category,     setCategory]     = useState<FreightCategory>('heavy')
  const [grossValue,   setGrossValue]   = useState(0)
  const [distanceKm,   setDistanceKm]   = useState(0)
  const [nfValue,      setNfValue]      = useState(0)
  const [nfPct,        setNfPct]        = useState(NF_PCT_DEFAULT)
  const [services,     setServices]     = useState<AdditionalServices>(EMPTY_SERVICES)
  const [showSearch,   setShowSearch]   = useState(true)
  const [showCatMenu,  setShowCatMenu]  = useState(false)
  const [showServices, setShowServices] = useState(false)

  const filledWps = useMemo(() => slots.filter((w): w is RouteWaypoint => w !== null), [slots])
  const origin    = filledWps[0] ?? null
  const dest      = filledWps[filledWps.length - 1] ?? null
  const extraStops = slots.length - 2

  // SlideToAccept só aparece quando:
  // • Origem e destino preenchidos  E
  // • Para Ligeiro/Pesado: OSRM já retornou distanceKm > 0
  // • Para Especial ZPE:   valor da NF preenchido (nfValue > 0)
  const addressesReady = filledWps.length >= 2 && origin !== null && dest !== null
  const valueReady     = category === 'zpe' ? nfValue > 0 : distanceKm > 0
  const canAccept      = addressesReady && valueReady

  // Calcula frete bruto: ZPE usa NF, outros usam km × base
  const computedGross = useMemo(() => {
    if (category === 'zpe' && nfValue > 0) return calcFreightFromNF(nfValue, nfPct)
    if (distanceKm > 0 && category !== 'zpe') return calcFreightFromKm(distanceKm, category)
    return grossValue
  }, [category, nfValue, nfPct, distanceKm, grossValue])

  const { net, fee, services: servicesAmt, rate } = useMemo(
    () => calcNet(computedGross, category, services),
    [computedGross, category, services]
  )

  const handleRouteCalculated = useCallback((km: number) => {
    setDistanceKm(km)
    if (category !== 'zpe') setGrossValue(calcFreightFromKm(km, category))
  }, [category])

  const setSlot = useCallback((i: number, wp: RouteWaypoint | null) => {
    setSlots(prev => { const n = [...prev]; n[i] = wp; return n })
  }, [])

  const addStop = useCallback(() => {
    if (extraStops >= MAX_STOPS) return
    setSlots(prev => { const n = [...prev]; n.splice(n.length - 1, 0, null); return n })
  }, [extraStops])

  const removeStop = useCallback((i: number) => {
    setSlots(prev => prev.filter((_, idx) => idx !== i))
  }, [])

  const toggleService = useCallback((key: keyof AdditionalServices) => {
    setServices(prev => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const handleAccept = useCallback(() => {
    if (!origin || !dest) return
    onOrderDetail({
      from: origin.address, to: dest.address,
      distance: distanceKm > 0 ? `${distanceKm.toFixed(1)} km` : '—',
      distanceKm, durationMin: 0,
      value: computedGross, category,
      nfValue: category === 'zpe' ? nfValue : undefined,
      nfPct:   category === 'zpe' ? nfPct   : undefined,
      services,
      fromCoords: { lat: origin.lat, lng: origin.lng },
      toCoords:   { lat: dest.lat,   lng: dest.lng   },
    })
  }, [origin, dest, computedGross, distanceKm, category, nfValue, nfPct, services, onOrderDetail])

  const slotLabels = [
    'Ponto de Coleta (Origem)',
    ...Array.from({ length: extraStops }, (_, i) => `Parada ${i + 1}`),
    'Destino Final',
  ]

  const activeServicesCount = Object.values(services).filter(Boolean).length

  return (
    <div className="flex-1 relative overflow-hidden">

      {/* MAPA FULL-SCREEN */}
      <div className="absolute inset-0">
        <RouteMap
          waypoints={filledWps}
          fullHeight
          onRouteCalculated={handleRouteCalculated}
        />
      </div>

      {/* TOP: saudação dinâmica */}
      <div className="absolute top-0 left-0 right-0 z-[500] px-4 pt-5 pb-3 pointer-events-none"
           style={{ background: 'linear-gradient(180deg,rgba(26,43,53,0.72) 0%,transparent 100%)' }}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-white/65 text-xs font-medium">{getGreeting()},</p>
            <h2 className="text-white text-lg font-extrabold leading-tight">Marcos Piauí 🌊</h2>
          </div>
          <div className="flex items-center gap-2 pointer-events-auto">
            <span className="bg-muvv-accent/90 text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-accent">
              ● Online
            </span>
          </div>
        </div>
      </div>

      {/* PAINEL DE BUSCA */}
      <div className="absolute left-3 right-3 z-[500] top-[72px]">
        <div className="glass rounded-[20px] shadow-sheet border border-white/50 overflow-visible">

          <button onClick={() => setShowSearch(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 cursor-pointer border-none bg-transparent">
            <div className="flex items-center gap-2">
              <Icon path={ICON_PATHS.map} size={15} color="#57A6C1" />
              <span className="text-muvv-dark text-sm font-extrabold">Planejar Rota</span>
              {filledWps.length > 0 && (
                <span className="bg-muvv-accent text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {filledWps.length}pts
                </span>
              )}
            </div>
            <div className={`transition-transform duration-200 ${showSearch ? 'rotate-90' : '-rotate-90'}`}>
              <Icon path={ICON_PATHS.arrowLeft} size={14} color="#8AAEBB" />
            </div>
          </button>

          {showSearch && (
            <div className="px-3 pb-3 space-y-2 animate-fade-in">
              {/* Trilha de endereços */}
              <div className="relative">
                {slots.length > 1 && (
                  <div className="absolute left-[12px] top-4 bottom-4 w-0.5 z-0"
                       style={{ background: 'linear-gradient(#1CC8C8,#57A6C1)' }} />
                )}
                <div className="space-y-1.5 relative z-10">
                  {slotLabels.map((label, i) => {
                    const isFirst   = i === 0
                    const isLast    = i === slots.length - 1
                    const canRemove = !isFirst && !isLast
                    const color     = PIN_COLORS[i % PIN_COLORS.length]
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 border-2 border-white shadow-card-sm text-[9px] font-black text-white"
                             style={{ background: color }}>
                          {isLast ? '🏁' : i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <AddressAutocomplete
                            placeholder={label} pinColor={color} pinLabel={label}
                            confirmedAddress={slots[i]?.address}
                            onSelect={wp => setSlot(i, wp)}
                            onClear={() => setSlot(i, null)}
                          />
                        </div>
                        {canRemove && (
                          <button onClick={() => removeStop(i)}
                            className="w-7 h-7 rounded-full bg-red-50 border border-red-100 flex items-center justify-center flex-shrink-0 cursor-pointer border-none">
                            <Icon path={ICON_PATHS.x} size={10} color="#EF4444" strokeWidth={2.5} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {extraStops < MAX_STOPS && (
                <button onClick={addStop}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed border-muvv-secondary/40 text-muvv-secondary text-xs font-semibold cursor-pointer bg-transparent hover:text-muvv-accent transition-colors">
                  <Icon path={ICON_PATHS.plus} size={12} color="currentColor" />
                  Adicionar parada
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Aguarda OSRM para Ligeiro/Pesado: enderecos prontos, km pendente */}
      {addressesReady && !canAccept && category !== 'zpe' && (
        <div className="absolute bottom-0 left-0 right-0 z-[500] animate-slide-up">
          <div className="glass rounded-t-[24px] shadow-sheet border-t border-white/50 px-4 pt-4 pb-6 text-center">
            <div className="w-10 h-1 bg-muvv-border rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-center gap-2">
              <div className="w-4 h-4 border-2 border-muvv-accent/30 border-t-muvv-accent rounded-full animate-spin" />
              <p className="text-muvv-muted text-sm font-medium">Calculando rota real...</p>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM SHEET: frete */}
      {canAccept && (
        <div className="absolute bottom-0 left-0 right-0 z-[500] animate-slide-up">
          <div className="glass rounded-t-[24px] shadow-sheet border-t border-white/50 px-4 pt-3 pb-5">

            <div className="w-10 h-1 bg-muvv-border rounded-full mx-auto mb-3" />

            {/* Rota resumida + categoria */}
            <div className="flex items-center gap-2.5 mb-3">
              <div className="flex flex-col items-center gap-0.5 flex-shrink-0">
                <div className="w-2 h-2 rounded-full bg-muvv-accent" />
                <div className="w-px h-5 bg-gradient-road" />
                <div className="w-2 h-2 rounded-full bg-muvv-prestige" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-muvv-dark text-xs font-semibold truncate">{origin?.address}</p>
                <p className="text-muvv-muted text-[10px]">↓ {distanceKm > 0 ? `${distanceKm.toFixed(1)} km` : '...'}</p>
                <p className="text-muvv-dark text-xs font-semibold truncate">{dest?.address}</p>
              </div>

              {/* Seletor de categoria */}
              <div className="relative flex-shrink-0">
                <button onClick={() => setShowCatMenu(v => !v)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-white text-[11px] font-bold cursor-pointer border-none shadow-card-sm"
                  style={{ background: CAT_COLORS[category] }}>
                  {CATEGORY_SHORT[category]} <span className="opacity-70">▾</span>
                </button>
                {showCatMenu && (
                  <div className="absolute right-0 bottom-full mb-1 bg-white rounded-xl shadow-freight border border-muvv-border overflow-hidden z-10 animate-fade-in w-52">
                    {(['light','heavy','zpe'] as FreightCategory[]).map(cat => (
                      <button key={cat}
                        onClick={() => { setCategory(cat); setShowCatMenu(false); setGrossValue(0) }}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-xs cursor-pointer border-none transition-colors ${category === cat ? 'bg-muvv-primary text-muvv-accent font-bold' : 'bg-white text-muvv-dark font-medium hover:bg-muvv-primary'}`}>
                        <span>{CATEGORY_LABELS[cat]}</span>
                        <span className="text-muvv-muted">{(MUVV_RATES[cat]*100).toFixed(0)}%</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Campo NF (apenas ZPE) */}
            {category === 'zpe' && (
              <div className="bg-muvv-prestige-light rounded-xl p-3 mb-3 border border-muvv-prestige/20 animate-fade-in">
                <p className="text-muvv-prestige text-[11px] font-bold mb-2">📄 Carga Especial ZPE — Valor da Nota Fiscal</p>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-muvv-prestige text-sm font-bold">R$</span>
                  <input type="number" value={nfValue || ''} placeholder="0,00"
                    onChange={e => setNfValue(Math.max(0, Number(e.target.value)))}
                    className="flex-1 bg-white rounded-lg px-2 py-1.5 text-muvv-dark text-base font-bold outline-none focus:ring-2 focus:ring-muvv-prestige/30 border border-muvv-prestige/20" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-muvv-prestige/70">
                    <span>{(NF_PCT_MIN*100).toFixed(0)}%</span>
                    <span className="font-bold">{(nfPct*100).toFixed(0)}% do valor da NF</span>
                    <span>{(NF_PCT_MAX*100).toFixed(0)}%</span>
                  </div>
                  <input type="range" min={NF_PCT_MIN} max={NF_PCT_MAX} step={0.01} value={nfPct}
                    onChange={e => setNfPct(Number(e.target.value))}
                    className="w-full accent-amber-500 h-1.5" />
                  {nfValue > 0 && (
                    <p className="text-muvv-prestige text-xs font-bold text-center">
                      Frete calculado: R$ {formatBRL(calcFreightFromNF(nfValue, nfPct))}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Serviços adicionais */}
            <button onClick={() => setShowServices(v => !v)}
              className="w-full flex items-center justify-between py-1.5 mb-2 cursor-pointer border-none bg-transparent">
              <span className="text-muvv-dark text-xs font-bold">
                ➕ Serviços Adicionais
                {activeServicesCount > 0 && (
                  <span className="ml-2 bg-muvv-accent text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                    {activeServicesCount}
                  </span>
                )}
              </span>
              <Icon path={showServices ? ICON_PATHS.arrowLeft : ICON_PATHS.arrow} size={13} color="#8AAEBB" />
            </button>

            {showServices && (
              <div className="bg-muvv-primary rounded-xl p-2.5 mb-3 space-y-1.5 animate-fade-in">
                {(Object.keys(EMPTY_SERVICES) as (keyof AdditionalServices)[]).map(key => (
                  <button key={key} onClick={() => toggleService(key)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer border-none transition-all ${
                      services[key] ? 'bg-muvv-accent-light border border-muvv-accent/25' : 'bg-white'
                    }`}>
                    <span className={`text-xs font-semibold ${services[key] ? 'text-muvv-accent' : 'text-muvv-dark'}`}>
                      {SERVICE_LABELS[key]}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-muvv-muted text-[10px]">+R$ {SERVICE_COSTS[key]}</span>
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        services[key] ? 'bg-muvv-accent border-muvv-accent' : 'border-muvv-border'
                      }`}>
                        {services[key] && <Icon path={ICON_PATHS.check} size={9} color="white" strokeWidth={3} />}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Grid de valores */}
            <div className="grid grid-cols-4 gap-1.5 mb-3">
              <div className="bg-muvv-primary rounded-xl p-2 text-center">
                <p className="text-muvv-muted text-[8px] mb-0.5">BRUTO</p>
                {category !== 'zpe' && distanceKm === 0 ? (
                  <div className="flex items-center justify-center gap-0.5">
                    <span className="text-muvv-muted text-[9px]">R$</span>
                    <input type="number" value={grossValue || ''} placeholder="0"
                      onChange={e => setGrossValue(Math.max(0, Number(e.target.value)))}
                      className="w-12 bg-transparent outline-none text-muvv-dark text-xs font-black text-center" />
                  </div>
                ) : (
                  <p className="text-muvv-dark text-xs font-black">R${formatBRL(computedGross)}</p>
                )}
              </div>
              <div className="bg-muvv-prestige-light rounded-xl p-2 text-center">
                <p className="text-muvv-prestige text-[8px] mb-0.5">TAXA {(rate*100).toFixed(0)}%</p>
                <p className="text-muvv-prestige text-xs font-black">-{formatBRL(fee)}</p>
              </div>
              {activeServicesCount > 0 && (
                <div className="bg-blue-50 rounded-xl p-2 text-center">
                  <p className="text-blue-400 text-[8px] mb-0.5">SERVIÇOS</p>
                  <p className="text-blue-500 text-xs font-black">+{formatBRL(servicesAmt)}</p>
                </div>
              )}
              <div className={`bg-muvv-accent-light rounded-xl p-2 text-center border border-muvv-accent/20 ${activeServicesCount > 0 ? '' : 'col-span-2'}`}>
                <p className="text-muvv-accent text-[8px] font-bold mb-0.5">LÍQUIDO</p>
                <p className="text-muvv-accent text-xs font-black">{formatBRL(net)}</p>
              </div>
            </div>

            <SlideToAccept onAccept={handleAccept} />
          </div>
        </div>
      )}
    </div>
  )
}