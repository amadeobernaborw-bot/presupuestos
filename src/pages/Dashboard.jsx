import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import BudgetPreview from './Budgets/BudgetPreview'
import Modal from '../components/Modal'
import toast from 'react-hot-toast'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

const fmt = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n || 0)

function genNumber() {
  const now = new Date()
  const ym  = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const rnd = String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0')
  return `PRE-${ym}-${rnd}`
}

const EMPTY_VEHICLE = { brand: '', model: '', year: '', license_plate: '' }
const EMPTY_CLIENT  = { name: '', phone: '' }

export default function Dashboard() {
  const { user, profile } = useAuth()

  // ── Servicios ──────────────────────────────────────────────
  const [services,   setServices]   = useState([])
  const [showSvcModal, setShowSvcModal] = useState(false)
  const [svcForm,    setSvcForm]    = useState({ description: '', price: '', category: '' })
  const [savingSvc,  setSavingSvc]  = useState(false)
  const [editingSvc, setEditingSvc] = useState(null)

  // ── Cliente / Vehículo ──────────────────────────────────────
  const [clientSearch,      setClientSearch]      = useState('')
  const [clientSuggestions, setClientSuggestions] = useState([])
  const [selectedClient,    setSelectedClient]    = useState(null)
  const [clientVehicles,    setClientVehicles]    = useState([])
  const [selectedVehicleId, setSelectedVehicleId] = useState('')
  const [clientForm,  setClientForm]  = useState(EMPTY_CLIENT)
  const [vehicleForm, setVehicleForm] = useState(EMPTY_VEHICLE)

  // ── Presupuesto ─────────────────────────────────────────────
  const [budgetNumber, setBudgetNumber] = useState(genNumber())
  const [items,       setItems]       = useState([])
  const [includeIVA,  setIncludeIVA]  = useState(false)
  const [validDays,   setValidDays]   = useState('7')
  const [notes,       setNotes]       = useState('')
  const [discount,    setDiscount]    = useState('0')
  const [savedId,     setSavedId]     = useState(null)

  // ── UI ──────────────────────────────────────────────────────
  const [saving,    setSaving]    = useState(false)
  const [exporting, setExporting] = useState(false)

  // ── Cálculos ────────────────────────────────────────────────
  const subtotal    = items.reduce((s, i) => s + (parseFloat(i.subtotal) || 0), 0)
  const ivaAmount   = includeIVA ? Math.round(subtotal * 0.21 * 100) / 100 : 0
  const discountAmt = parseFloat(discount) || 0
  const total       = subtotal + ivaAmount - discountAmt

  const ivaNote       = includeIVA ? '✓ IVA incluido (21%)' : ''
  const fullNotes     = [notes, ivaNote].filter(Boolean).join(' · ')
  const validUntilDate = new Date(Date.now() + parseInt(validDays || 7) * 86400000)
    .toISOString().split('T')[0]

  // Datos para BudgetPreview
  const previewClient  = { name: clientForm.name, phone: clientForm.phone }
  const activeVehicle  = selectedVehicleId
    ? clientVehicles.find(v => v.id === selectedVehicleId) || null
    : (vehicleForm.brand ? vehicleForm : null)

  // ── Carga inicial ───────────────────────────────────────────
  useEffect(() => { if (user) loadServices() }, [user])

  async function loadServices() {
    const { data } = await supabase
      .from('services').select('*').eq('user_id', user.id).order('description')
    setServices(data || [])
  }

  // ── Búsqueda de cliente ─────────────────────────────────────
  useEffect(() => {
    if (!clientSearch.trim() || clientSearch.length < 2) { setClientSuggestions([]); return }
    if (selectedClient?.name === clientSearch) return
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('clients').select('*').eq('user_id', user.id)
        .ilike('name', `%${clientSearch}%`).limit(6)
      setClientSuggestions(data || [])
    }, 280)
    return () => clearTimeout(t)
  }, [clientSearch, selectedClient, user])

  async function handleSelectClient(client) {
    setSelectedClient(client)
    setClientForm({ name: client.name, phone: client.phone || '' })
    setClientSearch(client.name)
    setClientSuggestions([])
    setSelectedVehicleId('')
    setVehicleForm(EMPTY_VEHICLE)

    const { data } = await supabase.from('vehicles').select('*').eq('client_id', client.id).order('brand')
    setClientVehicles(data || [])
    if (data?.length === 1) setSelectedVehicleId(data[0].id)
  }

  function handleVehicleSelect(id) {
    setSelectedVehicleId(id)
    const v = clientVehicles.find(x => x.id === id)
    setVehicleForm(v ? { brand: v.brand, model: v.model, year: String(v.year || ''), license_plate: v.license_plate || '' } : EMPTY_VEHICLE)
  }

  // ── Servicios CRUD ──────────────────────────────────────────
  function openNewSvc() { setSvcForm({ description: '', price: '', category: '' }); setEditingSvc(null); setShowSvcModal(true) }
  function openEditSvc(s) { setSvcForm({ description: s.description, price: String(s.price), category: s.category || '' }); setEditingSvc(s.id); setShowSvcModal(true) }

  async function saveSvc(e) {
    e.preventDefault()
    setSavingSvc(true)
    const payload = { description: svcForm.description, price: parseFloat(svcForm.price) || 0, category: svcForm.category, user_id: user.id }
    const op = editingSvc
      ? supabase.from('services').update(payload).eq('id', editingSvc)
      : supabase.from('services').insert(payload)
    const { error } = await op
    if (error) { toast.error('Error: ' + error.message) }
    else { toast.success(editingSvc ? 'Servicio actualizado' : 'Servicio guardado'); setShowSvcModal(false); loadServices() }
    setSavingSvc(false)
  }

  async function deleteSvc(id, e) {
    e.stopPropagation()
    if (!confirm('¿Eliminar este servicio?')) return
    await supabase.from('services').delete().eq('id', id)
    toast.success('Servicio eliminado')
    loadServices()
  }

  // ── Items del presupuesto ───────────────────────────────────
  function addService(s) {
    setItems(prev => [...prev, { description: s.description, quantity: 1, unit_price: s.price, subtotal: s.price, service_id: s.id }])
  }

  function addManual() {
    setItems(prev => [...prev, { description: '', quantity: 1, unit_price: 0, subtotal: 0, service_id: null }])
  }

  function updateItem(idx, field, value) {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item
      const u = { ...item, [field]: value }
      if (field === 'quantity' || field === 'unit_price') {
        const q = parseFloat(field === 'quantity' ? value : item.quantity) || 0
        const p = parseFloat(field === 'unit_price' ? value : item.unit_price) || 0
        u.subtotal = q * p
      }
      return u
    }))
  }

  function removeItem(idx) { setItems(prev => prev.filter((_, i) => i !== idx)) }

  // ── Guardar presupuesto ─────────────────────────────────────
  async function doSave() {
    if (!clientForm.name.trim()) throw new Error('Ingresá el nombre del cliente')
    const validItems = items.filter(i => i.description.trim())
    if (validItems.length === 0) throw new Error('Agregá al menos un servicio al presupuesto')

    setSaving(true)

    let clientId = selectedClient?.id
    if (!clientId) {
      const { data, error } = await supabase.from('clients')
        .insert({ name: clientForm.name, phone: clientForm.phone, user_id: user.id })
        .select().single()
      if (error) throw new Error('Error guardando cliente: ' + error.message)
      clientId = data.id
    }

    let vehicleId = selectedVehicleId || null
    if (!vehicleId && vehicleForm.brand && vehicleForm.model) {
      const { data } = await supabase.from('vehicles').insert({
        ...vehicleForm,
        year: vehicleForm.year ? parseInt(vehicleForm.year) : null,
        client_id: clientId,
        user_id: user.id,
      }).select().single()
      if (data) vehicleId = data.id
    }

    const { data: b, error: bErr } = await supabase.from('budgets').insert({
      user_id: user.id, client_id: clientId, vehicle_id: vehicleId,
      budget_number: budgetNumber, status: 'pending',
      notes: fullNotes, discount: discountAmt,
      total_amount: total, valid_until: validUntilDate,
    }).select().single()

    if (bErr) throw new Error('Error guardando presupuesto: ' + bErr.message)

    await supabase.from('budget_items').insert(
      validItems.map(i => ({
        budget_id: b.id, service_id: i.service_id || null,
        description: i.description,
        quantity: parseFloat(i.quantity) || 1,
        unit_price: parseFloat(i.unit_price) || 0,
        subtotal: parseFloat(i.subtotal) || 0,
      }))
    )

    setSavedId(b.id)
    setSaving(false)
    return b.id
  }

  function resetForm() {
    setClientForm(EMPTY_CLIENT); setVehicleForm(EMPTY_VEHICLE)
    setClientSearch(''); setSelectedClient(null)
    setClientVehicles([]); setSelectedVehicleId('')
    setItems([]); setDiscount('0'); setNotes('')
    setIncludeIVA(false); setValidDays('7')
    setBudgetNumber(genNumber()); setSavedId(null)
  }

  // ── Exportar ────────────────────────────────────────────────
  async function handleExport(type) {
    if (!savedId) {
      try { await doSave() } catch (err) { toast.error(err.message); setSaving(false); return }
    }
    setExporting(true)
    await new Promise(r => setTimeout(r, 150))
    try {
      const el = document.getElementById('budget-preview')
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#fff' })
      if (type === 'pdf') {
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, (canvas.height * 210) / canvas.width)
        pdf.save(`${budgetNumber}.pdf`)
        toast.success('PDF descargado')
      } else {
        const a = document.createElement('a')
        a.download = `${budgetNumber}.png`
        a.href = canvas.toDataURL('image/png')
        a.click()
        toast.success('Imagen descargada')
      }
    } catch { toast.error('Error al exportar. Intentá de nuevo.') }
    setExporting(false)
  }

  function handleWhatsApp() {
    const phone = clientForm.phone?.replace(/\D/g, '') || ''
    const lines  = items.filter(i => i.description).map((i, n) => `${n + 1}. ${i.description} — ${fmt(i.subtotal)}`).join('\n')
    const msg = encodeURIComponent(
      `🔧 Hola ${clientForm.name}!\n\nPresupuesto *${budgetNumber}*\n\n${lines}` +
      (includeIVA ? `\n\nSubtotal: ${fmt(subtotal)}\nIVA (21%): ${fmt(ivaAmount)}` : '') +
      `\n\n*TOTAL: ${fmt(total)}*\n\n📅 Válido por ${validDays} días` +
      (notes ? `\n📋 ${notes}` : '') +
      `\n\n_${profile?.name || 'Taller'}_`
    )
    window.open((phone ? `https://wa.me/${phone}` : 'https://wa.me/') + `?text=${msg}`, '_blank')
    if (!savedId) doSave().catch(() => {})
  }

  async function handleSaveAndNew() {
    try { await doSave(); toast.success(`✅ ${budgetNumber} guardado`); resetForm() }
    catch (err) { toast.error(err.message); setSaving(false) }
  }

  const busy = saving || exporting

  return (
    <>
      {/* Preview oculto para captura */}
      <div style={{ position: 'fixed', left: '-9999px', top: 0, width: 794, pointerEvents: 'none' }}>
        <BudgetPreview
          profile={profile}
          client={previewClient}
          vehicle={activeVehicle}
          items={items}
          discount={discount}
          notes={fullNotes}
          budgetNumber={budgetNumber}
          validUntil={validUntilDate}
        />
      </div>

      <div className="page-header">
        <h1 className="page-title gradient-text">Nuevo Presupuesto</h1>
        <p className="page-subtitle">{budgetNumber}</p>
      </div>

      <div className="page-body" style={{ maxWidth: 860 }}>

        {/* ── SECCIÓN 1: SERVICIOS ─────────────────────────── */}
        <div className="card card-pad section">
          <div className="section-header">
            <h3 className="section-title">Servicios disponibles</h3>
            <button className="btn btn-primary btn-sm" onClick={openNewSvc}>+ Agregar</button>
          </div>

          {services.length === 0 ? (
            <div style={{ padding: '14px 0', color: 'var(--text-3)', fontSize: '0.85rem' }}>
              Sin servicios. Agregá los trabajos de tu taller para seleccionarlos rápido.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {services.map(s => (
                <div key={s.id} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                  <button className="service-chip" onClick={() => addService(s)}>
                    {s.description}
                    <span className="chip-price">{fmt(s.price)}</span>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); openEditSvc(s) }}
                    style={{ padding: '4px 6px', background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', fontSize: '0.7rem', marginLeft: 2 }}
                    title="Editar"
                  >✏️</button>
                  <button
                    onClick={(e) => deleteSvc(s.id, e)}
                    style={{ padding: '4px 4px', background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', fontSize: '0.7rem' }}
                    title="Eliminar"
                  >✕</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── SECCIÓN 2: CLIENTE Y VEHÍCULO ────────────────── */}
        <div className="card card-pad section">
          <h3 className="section-title" style={{ marginBottom: 14 }}>Datos del cliente y vehículo</h3>

          {/* Búsqueda de cliente existente */}
          <div style={{ position: 'relative', marginBottom: 14 }}>
            <div className="search-wrap" style={{ maxWidth: '100%' }}>
              <span className="search-icon">🔍</span>
              <input
                className="search-input"
                style={{ width: '100%', paddingRight: 14 }}
                placeholder="Buscar cliente guardado o escribir nombre nuevo..."
                value={clientSearch}
                onChange={e => {
                  setClientSearch(e.target.value)
                  setClientForm(f => ({ ...f, name: e.target.value }))
                  if (selectedClient && e.target.value !== selectedClient.name) {
                    setSelectedClient(null)
                    setClientVehicles([])
                    setSelectedVehicleId('')
                  }
                }}
              />
            </div>
            {clientSuggestions.length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0,
                background: '#1a1010', border: '1px solid var(--glass-border)',
                borderRadius: 'var(--radius-md)', overflow: 'hidden', zIndex: 50,
                boxShadow: '0 8px 30px rgba(0,0,0,0.6)', marginTop: 4,
              }}>
                {clientSuggestions.map(c => (
                  <div
                    key={c.id}
                    onClick={() => handleSelectClient(c)}
                    style={{
                      padding: '10px 14px', cursor: 'pointer',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.1)'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}
                  >
                    <span style={{ fontWeight: 600 }}>{c.name}</span>
                    <span style={{ color: 'var(--text-3)', fontSize: '0.8rem' }}>{c.phone}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div className="form-group">
              <label className="form-label">Nombre del cliente *</label>
              <input
                className="form-input"
                value={clientForm.name}
                onChange={e => setClientForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Juan Pérez"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Teléfono</label>
              <input
                className="form-input"
                value={clientForm.phone}
                onChange={e => setClientForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="+54 9 11 1234-5678"
              />
            </div>
          </div>

          {/* Selector de vehículo guardado (si hay cliente seleccionado) */}
          {selectedClient && clientVehicles.length > 0 && (
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label className="form-label">Vehículo guardado</label>
              <select
                className="form-input"
                value={selectedVehicleId}
                onChange={e => handleVehicleSelect(e.target.value)}
              >
                <option value="">— Ingresar nuevo vehículo —</option>
                {clientVehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} {v.year || ''}{v.license_plate ? ` · ${v.license_plate}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Datos del vehículo (si no hay uno seleccionado) */}
          {!selectedVehicleId && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 80px 120px', gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Marca</label>
                <input className="form-input" value={vehicleForm.brand} onChange={e => setVehicleForm(f => ({ ...f, brand: e.target.value }))} placeholder="Toyota" />
              </div>
              <div className="form-group">
                <label className="form-label">Modelo</label>
                <input className="form-input" value={vehicleForm.model} onChange={e => setVehicleForm(f => ({ ...f, model: e.target.value }))} placeholder="Corolla" />
              </div>
              <div className="form-group">
                <label className="form-label">Año</label>
                <input className="form-input" type="number" value={vehicleForm.year} onChange={e => setVehicleForm(f => ({ ...f, year: e.target.value }))} placeholder="2020" />
              </div>
              <div className="form-group">
                <label className="form-label">Patente</label>
                <input className="form-input" value={vehicleForm.license_plate} onChange={e => setVehicleForm(f => ({ ...f, license_plate: e.target.value.toUpperCase() }))} placeholder="ABC123" />
              </div>
            </div>
          )}
        </div>

        {/* ── SECCIÓN 3: PRESUPUESTO ───────────────────────── */}
        <div className="card card-pad section">
          <div className="section-header">
            <h3 className="section-title">Detalle del presupuesto</h3>
            <button className="btn btn-ghost btn-sm" onClick={addManual}>+ Ítem manual</button>
          </div>

          {/* Header columnas */}
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 72px 110px 90px 32px',
            gap: 6, padding: '5px 6px',
            fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.07em',
            textTransform: 'uppercase', color: 'var(--text-3)',
          }}>
            <span>Descripción</span>
            <span style={{ textAlign: 'center' }}>Cant.</span>
            <span style={{ textAlign: 'right' }}>P. Unitario</span>
            <span style={{ textAlign: 'right' }}>Subtotal</span>
            <span />
          </div>

          {items.length === 0 ? (
            <div style={{
              padding: '28px', textAlign: 'center', color: 'var(--text-3)',
              fontSize: '0.85rem', border: '1px dashed rgba(239,68,68,0.2)',
              borderRadius: 'var(--radius-md)', marginTop: 4,
            }}>
              Hacé clic en un servicio de arriba para agregarlo, o usá "+ Ítem manual"
            </div>
          ) : (
            items.map((item, idx) => (
              <div key={idx} className="item-row">
                <input
                  className="form-input"
                  style={{ padding: '6px 9px', fontSize: '0.82rem' }}
                  value={item.description}
                  onChange={e => updateItem(idx, 'description', e.target.value)}
                  placeholder="Descripción del trabajo"
                />
                <input
                  className="form-input"
                  style={{ padding: '6px 7px', fontSize: '0.82rem', textAlign: 'center' }}
                  type="number" min="0.01" step="0.01"
                  value={item.quantity}
                  onChange={e => updateItem(idx, 'quantity', e.target.value)}
                />
                <input
                  className="form-input"
                  style={{ padding: '6px 7px', fontSize: '0.82rem', textAlign: 'right' }}
                  type="number" min="0" step="0.01"
                  value={item.unit_price}
                  onChange={e => updateItem(idx, 'unit_price', e.target.value)}
                />
                <div style={{ padding: '6px 7px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--success)', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                  {fmt(item.subtotal)}
                </div>
                <button
                  className="btn btn-danger btn-icon"
                  style={{ padding: '5px', fontSize: '0.7rem', minWidth: 28, justifyContent: 'center' }}
                  onClick={() => removeItem(idx)}
                >✕</button>
              </div>
            ))
          )}

          {/* Totales + IVA + descuento */}
          <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
            <div className="totals-panel">
              <div className="total-row">
                <span className="total-label">Subtotal</span>
                <span className="total-value">{fmt(subtotal)}</span>
              </div>

              <div className="total-row" style={{ alignItems: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', color: 'var(--text-2)', fontSize: '0.875rem' }}>
                  <input
                    type="checkbox"
                    checked={includeIVA}
                    onChange={e => setIncludeIVA(e.target.checked)}
                    style={{ accentColor: 'var(--accent)', width: 15, height: 15, cursor: 'pointer' }}
                  />
                  IVA (21%)
                </label>
                <span style={{ color: includeIVA ? 'var(--text-1)' : 'var(--text-3)', fontWeight: includeIVA ? 700 : 400 }}>
                  {includeIVA ? fmt(ivaAmount) : '—'}
                </span>
              </div>

              <div className="total-row" style={{ alignItems: 'center' }}>
                <span className="total-label">Descuento</span>
                <input
                  className="form-input"
                  type="number" min="0" step="0.01"
                  value={discount}
                  onChange={e => setDiscount(e.target.value)}
                  style={{ width: 100, padding: '5px 8px', textAlign: 'right', fontSize: '0.82rem' }}
                />
              </div>

              <div className="total-row final">
                <span className="total-final-label">TOTAL</span>
                <span className="total-final-value">{fmt(total)}</span>
              </div>
            </div>
          </div>

          {/* Validez y notas */}
          <div className="grid-2" style={{ marginTop: 18 }}>
            <div className="form-group">
              <label className="form-label">Validez del presupuesto</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  className="form-input"
                  type="number" min="1" max="90"
                  value={validDays}
                  onChange={e => setValidDays(e.target.value)}
                  style={{ width: 70 }}
                />
                <span style={{ color: 'var(--text-2)', whiteSpace: 'nowrap', fontSize: '0.875rem' }}>días</span>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notas / condiciones</label>
              <input
                className="form-input"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Ej: Precios con mano de obra incluida"
              />
            </div>
          </div>

          {/* Etiqueta de validez */}
          <div className="validity-tag" style={{ marginTop: 12 }}>
            📅 Presupuesto válido por{' '}
            <strong>{validDays || 7} días</strong>
            {notes && <>&nbsp;·&nbsp;{notes}</>}
            {includeIVA && <>&nbsp;·&nbsp;✓ IVA incluido</>}
          </div>

          {/* Botones de acción */}
          <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn btn-ghost" onClick={() => handleExport('image')} disabled={busy}>
              📷 Exportar imagen
            </button>
            <button className="btn btn-ghost" onClick={() => handleExport('pdf')} disabled={busy}>
              📄 Exportar PDF
            </button>
            <button className="btn btn-success" onClick={handleWhatsApp} disabled={busy}>
              💬 Enviar por WhatsApp
            </button>
            <div style={{ flex: 1 }} />
            <button className="btn btn-ghost btn-sm" onClick={resetForm} disabled={busy} style={{ color: 'var(--text-3)' }}>
              🔄 Nuevo
            </button>
            <button className="btn btn-primary" onClick={handleSaveAndNew} disabled={busy}>
              {saving ? '⏳ Guardando...' : '💾 Guardar y nuevo'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal: agregar / editar servicio */}
      <Modal
        open={showSvcModal}
        onClose={() => setShowSvcModal(false)}
        title={editingSvc ? 'Editar servicio' : 'Nuevo servicio'}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowSvcModal(false)}>Cancelar</button>
            <button className="btn btn-primary" form="svc-form" type="submit" disabled={savingSvc}>
              {savingSvc ? 'Guardando...' : editingSvc ? 'Actualizar' : 'Guardar servicio'}
            </button>
          </>
        }
      >
        <form id="svc-form" onSubmit={saveSvc}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Descripción del servicio *</label>
              <input className="form-input" value={svcForm.description} onChange={e => setSvcForm(f => ({ ...f, description: e.target.value }))} required placeholder="Cambio de aceite y filtro" />
            </div>
            <div className="form-group">
              <label className="form-label">Precio (ARS) *</label>
              <input className="form-input" type="number" min="0" step="0.01" value={svcForm.price} onChange={e => setSvcForm(f => ({ ...f, price: e.target.value }))} required placeholder="5000" />
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
