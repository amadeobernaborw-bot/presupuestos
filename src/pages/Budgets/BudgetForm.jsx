import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import BudgetPreview from './BudgetPreview'
import toast from 'react-hot-toast'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

const EMPTY_ITEM = { description: '', quantity: 1, unit_price: 0, subtotal: 0, service_id: null }
const fmt = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n || 0)

function genBudgetNumber() {
  const now = new Date()
  const ym  = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}`
  const rnd = String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0')
  return `PRE-${ym}-${rnd}`
}

export default function BudgetForm() {
  const { user, profile } = useAuth()
  const navigate          = useNavigate()
  const { id }            = useParams()
  const isEdit            = Boolean(id)

  const [clients, setClients]   = useState([])
  const [vehicles, setVehicles] = useState([])
  const [services, setServices] = useState([])

  const [clientId,  setClientId]  = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [items, setItems]         = useState([{ ...EMPTY_ITEM }])
  const [discount, setDiscount]   = useState('0')
  const [notes, setNotes]         = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [budgetNumber, setBudgetNumber] = useState(genBudgetNumber())
  const [status, setStatus]       = useState('pending')

  const [selectedClient,  setSelectedClient]  = useState(null)
  const [selectedVehicle, setSelectedVehicle] = useState(null)

  const [saving,    setSaving]    = useState(false)
  const [exporting, setExporting] = useState(false)
  const [showServices, setShowServices] = useState(false)

  useEffect(() => {
    if (!user) return
    Promise.all([
      supabase.from('clients').select('*').eq('user_id', user.id).order('name'),
      supabase.from('services').select('*').eq('user_id', user.id).order('description'),
    ]).then(([{ data: c }, { data: s }]) => {
      setClients(c || [])
      setServices(s || [])
    })
  }, [user])

  useEffect(() => {
    if (!clientId) { setVehicles([]); setSelectedClient(null); return }
    const c = clients.find(x => x.id === clientId)
    setSelectedClient(c || null)
    supabase.from('vehicles').select('*').eq('client_id', clientId).order('brand')
      .then(({ data }) => setVehicles(data || []))
    setVehicleId('')
    setSelectedVehicle(null)
  }, [clientId, clients])

  useEffect(() => {
    if (!vehicleId) { setSelectedVehicle(null); return }
    setSelectedVehicle(vehicles.find(v => v.id === vehicleId) || null)
  }, [vehicleId, vehicles])

  useEffect(() => {
    if (!isEdit || !user) return
    loadBudget()
  }, [isEdit, id, user])

  async function loadBudget() {
    const { data: b } = await supabase
      .from('budgets')
      .select('*, budget_items(*)')
      .eq('id', id)
      .single()
    if (!b) { toast.error('Presupuesto no encontrado'); navigate('/presupuestos'); return }

    setBudgetNumber(b.budget_number)
    setStatus(b.status)
    setClientId(b.client_id || '')
    setVehicleId(b.vehicle_id || '')
    setDiscount(String(b.discount || 0))
    setNotes(b.notes || '')
    setValidUntil(b.valid_until || '')
    setItems(b.budget_items?.length ? b.budget_items : [{ ...EMPTY_ITEM }])
  }

  function addItem(service = null) {
    if (service) {
      setItems(prev => [...prev, {
        description: service.description,
        quantity: 1,
        unit_price: service.price,
        subtotal: service.price,
        service_id: service.id,
      }])
      setShowServices(false)
    } else {
      setItems(prev => [...prev, { ...EMPTY_ITEM }])
    }
  }

  function removeItem(idx) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  function updateItem(idx, field, value) {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item
      const updated = { ...item, [field]: value }
      if (field === 'quantity' || field === 'unit_price') {
        const q = parseFloat(field === 'quantity' ? value : item.quantity) || 0
        const p = parseFloat(field === 'unit_price' ? value : item.unit_price) || 0
        updated.subtotal = q * p
      }
      return updated
    }))
  }

  const subtotal = items.reduce((sum, i) => sum + (i.subtotal || 0), 0)
  const total    = subtotal - (parseFloat(discount) || 0)

  async function handleSave(e) {
    e.preventDefault()
    if (!clientId) { toast.error('Seleccioná un cliente'); return }
    setSaving(true)

    const budgetPayload = {
      user_id: user.id,
      client_id: clientId,
      vehicle_id: vehicleId || null,
      budget_number: budgetNumber,
      status,
      notes,
      discount: parseFloat(discount) || 0,
      total_amount: total,
      valid_until: validUntil || null,
      updated_at: new Date().toISOString(),
    }

    let budgetId = id
    if (isEdit) {
      const { error } = await supabase.from('budgets').update(budgetPayload).eq('id', id)
      if (error) { toast.error('Error: ' + error.message); setSaving(false); return }
      await supabase.from('budget_items').delete().eq('budget_id', id)
    } else {
      const { data, error } = await supabase.from('budgets').insert({ ...budgetPayload }).select().single()
      if (error) { toast.error('Error: ' + error.message); setSaving(false); return }
      budgetId = data.id
    }

    const itemsPayload = items
      .filter(i => i.description.trim())
      .map(i => ({
        budget_id: budgetId,
        service_id: i.service_id || null,
        description: i.description,
        quantity: parseFloat(i.quantity) || 1,
        unit_price: parseFloat(i.unit_price) || 0,
        subtotal: parseFloat(i.subtotal) || 0,
      }))

    if (itemsPayload.length > 0) {
      const { error } = await supabase.from('budget_items').insert(itemsPayload)
      if (error) { toast.error('Error en ítems: ' + error.message); setSaving(false); return }
    }

    toast.success(isEdit ? 'Presupuesto actualizado' : 'Presupuesto guardado')
    navigate(`/presupuestos/${budgetId}`)
    setSaving(false)
  }

  async function exportPDF() {
    setExporting(true)
    try {
      const el = document.getElementById('budget-preview')
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, allowTaint: true, backgroundColor: '#fff' })
      const img    = canvas.toDataURL('image/png')
      const pdf    = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const w = 210, h = (canvas.height * w) / canvas.width
      pdf.addImage(img, 'PNG', 0, 0, w, h)
      pdf.save(`${budgetNumber}.pdf`)
      toast.success('PDF descargado')
    } catch { toast.error('Error al generar PDF') }
    setExporting(false)
  }

  async function exportImage() {
    setExporting(true)
    try {
      const el = document.getElementById('budget-preview')
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, allowTaint: true, backgroundColor: '#fff' })
      const link = document.createElement('a')
      link.download = `${budgetNumber}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
      toast.success('Imagen descargada')
    } catch { toast.error('Error al generar imagen') }
    setExporting(false)
  }

  function shareWhatsApp() {
    const phone = selectedClient?.phone?.replace(/\D/g, '') || ''
    const msg = encodeURIComponent(
      `Hola ${selectedClient?.name || ''}! Te enviamos el presupuesto *${budgetNumber}*\n\n` +
      items.filter(i=>i.description).map((i,n)=>`${n+1}. ${i.description} (x${i.quantity}) — ${fmt(i.subtotal)}`).join('\n') +
      `\n\n*TOTAL: ${fmt(total)}*` +
      (notes ? `\n\n📋 ${notes}` : '') +
      `\n\n_${profile?.name || 'Taller'}_`
    )
    const url = phone
      ? `https://wa.me/${phone}?text=${msg}`
      : `https://wa.me/?text=${msg}`
    window.open(url, '_blank')
  }

  function createCalendarEvent() {
    const title = encodeURIComponent(`Turno — ${selectedClient?.name || 'Cliente'} — ${selectedVehicle ? selectedVehicle.brand + ' ' + selectedVehicle.model : ''}`)
    const detail = encodeURIComponent(`Presupuesto: ${budgetNumber}\nCliente: ${selectedClient?.name || ''}\nVehículo: ${selectedVehicle ? selectedVehicle.brand + ' ' + selectedVehicle.model : ''}`)
    const now = new Date()
    const start = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}T090000`
    const end   = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}T100000`
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${detail}`
    window.open(url, '_blank')
  }

  const STATUS_OPTS = [
    { value:'pending',   label:'⏳ Pendiente' },
    { value:'approved',  label:'✅ Aprobado' },
    { value:'rejected',  label:'❌ Rechazado' },
    { value:'completed', label:'🏁 Completado' },
  ]

  return (
    <>
      <div className="page-header">
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
          <div>
            <h1 className="page-title">{isEdit ? 'Editar presupuesto' : 'Nuevo presupuesto'}</h1>
            <p className="page-subtitle">{budgetNumber}</p>
          </div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/presupuestos')}>← Volver</button>
            {isEdit && (
              <>
                <button className="btn btn-ghost btn-sm" onClick={exportImage} disabled={exporting}>🖼 Imagen</button>
                <button className="btn btn-ghost btn-sm" onClick={exportPDF} disabled={exporting}>📄 PDF</button>
                <button className="btn btn-success btn-sm" onClick={shareWhatsApp}>💬 WhatsApp</button>
                <button className="btn btn-ghost btn-sm" onClick={createCalendarEvent}>📅 Turno</button>
              </>
            )}
            <button className="btn btn-primary btn-sm" form="budget-form" type="submit" disabled={saving}>
              {saving ? '⏳ Guardando...' : '💾 Guardar'}
            </button>
          </div>
        </div>
      </div>

      <div className="page-body">
        <div className="budget-layout">
          {/* ── Formulario ────────────────────────────────── */}
          <form id="budget-form" onSubmit={handleSave}>
            {/* Datos generales */}
            <div className="card card-pad section">
              <h3 className="section-title" style={{ marginBottom:16 }}>Datos del presupuesto</h3>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Número</label>
                  <input className="form-input" value={budgetNumber} onChange={e=>setBudgetNumber(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Estado</label>
                  <select className="form-input" value={status} onChange={e=>setStatus(e.target.value)}>
                    {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Válido hasta</label>
                  <input className="form-input" type="date" value={validUntil} onChange={e=>setValidUntil(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Cliente y vehículo */}
            <div className="card card-pad section">
              <h3 className="section-title" style={{ marginBottom:16 }}>Cliente y vehículo</h3>
              <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                <div className="form-group">
                  <label className="form-label">Cliente *</label>
                  <select className="form-input" value={clientId} onChange={e=>setClientId(e.target.value)} required>
                    <option value="">Seleccionar cliente...</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                {clientId && (
                  <div className="form-group">
                    <label className="form-label">Vehículo</label>
                    <select className="form-input" value={vehicleId} onChange={e=>setVehicleId(e.target.value)}>
                      <option value="">Sin vehículo / seleccionar...</option>
                      {vehicles.map(v => (
                        <option key={v.id} value={v.id}>
                          {v.brand} {v.model} {v.year || ''} {v.license_plate ? `· ${v.license_plate}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Servicios / ítems */}
            <div className="card card-pad section">
              <div className="section-header">
                <h3 className="section-title">Servicios</h3>
                <div style={{ display:'flex', gap:6 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowServices(s => !s)}>
                    📋 Lista de precios
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => addItem()}>
                    ➕ Ítem manual
                  </button>
                </div>
              </div>

              {showServices && services.length > 0 && (
                <div style={{
                  background:'rgba(255,255,255,0.03)',
                  border:'1px solid var(--glass-border)',
                  borderRadius:'var(--radius-md)',
                  padding:12, marginBottom:12,
                  maxHeight:200, overflowY:'auto',
                }}>
                  {services.map(s => (
                    <div
                      key={s.id}
                      onClick={() => addItem(s)}
                      style={{
                        display:'flex', justifyContent:'space-between', alignItems:'center',
                        padding:'8px 10px', borderRadius:8, cursor:'pointer',
                        transition:'background 0.15s',
                      }}
                      onMouseEnter={e=>e.currentTarget.style.background='rgba(129,140,248,0.1)'}
                      onMouseLeave={e=>e.currentTarget.style.background=''}
                    >
                      <span style={{ fontSize:'0.85rem' }}>{s.description}</span>
                      <span style={{ color:'var(--success)', fontWeight:700, fontSize:'0.85rem' }}>{fmt(s.price)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Header de columnas */}
              <div style={{
                display:'grid', gridTemplateColumns:'1fr 80px 120px 100px 36px',
                gap:8, padding:'6px 8px',
                fontSize:'0.7rem', fontWeight:700, letterSpacing:'0.06em',
                textTransform:'uppercase', color:'var(--text-3)',
              }}>
                <span>Descripción</span>
                <span>Cant.</span>
                <span>P. Unit.</span>
                <span>Subtotal</span>
                <span></span>
              </div>

              {items.map((item, idx) => (
                <div key={idx} className="item-row">
                  <input
                    className="form-input"
                    style={{ padding:'7px 10px', fontSize:'0.82rem' }}
                    value={item.description}
                    onChange={e => updateItem(idx, 'description', e.target.value)}
                    placeholder="Descripción del servicio"
                  />
                  <input
                    className="form-input"
                    style={{ padding:'7px 8px', fontSize:'0.82rem', textAlign:'center' }}
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onChange={e => updateItem(idx, 'quantity', e.target.value)}
                  />
                  <input
                    className="form-input"
                    style={{ padding:'7px 8px', fontSize:'0.82rem', textAlign:'right' }}
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unit_price}
                    onChange={e => updateItem(idx, 'unit_price', e.target.value)}
                    placeholder="0"
                  />
                  <div style={{ padding:'7px 8px', fontSize:'0.82rem', fontWeight:600, color:'var(--success)', display:'flex', alignItems:'center', justifyContent:'flex-end' }}>
                    {fmt(item.subtotal)}
                  </div>
                  <button type="button" className="btn btn-danger btn-icon" style={{ padding:'6px', fontSize:'0.75rem' }} onClick={() => removeItem(idx)}>✕</button>
                </div>
              ))}

              {/* Totales */}
              <div style={{ marginTop:16, display:'flex', flexDirection:'column', gap:8, alignItems:'flex-end' }}>
                <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                  <span style={{ fontSize:'0.85rem', color:'var(--text-2)' }}>Subtotal:</span>
                  <span style={{ fontWeight:700, minWidth:100, textAlign:'right' }}>{fmt(subtotal)}</span>
                </div>
                <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                  <span style={{ fontSize:'0.85rem', color:'var(--text-2)' }}>Descuento:</span>
                  <input
                    className="form-input"
                    type="number" min="0" step="0.01"
                    value={discount}
                    onChange={e=>setDiscount(e.target.value)}
                    style={{ width:100, padding:'6px 8px', textAlign:'right', fontSize:'0.85rem' }}
                  />
                </div>
                <div style={{ display:'flex', gap:12, alignItems:'center', paddingTop:8, borderTop:'1px solid var(--glass-border)' }}>
                  <span style={{ fontSize:'1rem', fontWeight:800 }}>TOTAL:</span>
                  <span style={{ fontSize:'1.2rem', fontWeight:900, color:'var(--accent)' }}>{fmt(total)}</span>
                </div>
              </div>
            </div>

            {/* Notas */}
            <div className="card card-pad section">
              <h3 className="section-title" style={{ marginBottom:12 }}>Notas del presupuesto</h3>
              <textarea
                className="form-input"
                value={notes}
                onChange={e=>setNotes(e.target.value)}
                placeholder="Condiciones, observaciones, garantías..."
                rows={3}
              />
            </div>

            {/* Acciones de exportación en móvil */}
            {isEdit && (
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                <button type="button" className="btn btn-ghost" onClick={exportPDF} disabled={exporting}>📄 Exportar PDF</button>
                <button type="button" className="btn btn-ghost" onClick={exportImage} disabled={exporting}>🖼 Exportar imagen</button>
                <button type="button" className="btn btn-success" onClick={shareWhatsApp}>💬 Enviar por WhatsApp</button>
                <button type="button" className="btn btn-ghost" onClick={createCalendarEvent}>📅 Agendar turno</button>
              </div>
            )}
          </form>

          {/* ── Preview ──────────────────────────────────── */}
          <div className="preview-scroll">
            <div style={{ marginBottom:12 }}>
              <h4 style={{ color:'var(--text-2)', fontSize:'0.78rem', textTransform:'uppercase', letterSpacing:'0.08em', fontWeight:700 }}>
                👁 Previsualización en tiempo real
              </h4>
            </div>
            <BudgetPreview
              profile={profile}
              client={selectedClient}
              vehicle={selectedVehicle}
              items={items}
              discount={discount}
              notes={notes}
              budgetNumber={budgetNumber}
              validUntil={validUntil}
            />
          </div>
        </div>
      </div>
    </>
  )
}
