import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'
import toast from 'react-hot-toast'

const EMPTY = { client_id:'', brand:'', model:'', year:'', license_plate:'', color:'', vin:'', notes:'' }
const YEAR  = new Date().getFullYear()

export default function Vehicles() {
  const { user } = useAuth()
  const [vehicles, setVehicles] = useState([])
  const [clients, setClients]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [modal, setModal]       = useState(false)
  const [form, setForm]         = useState(EMPTY)
  const [editing, setEditing]   = useState(null)
  const [saving, setSaving]     = useState(false)

  useEffect(() => { if (user) { loadAll() } }, [user])

  async function loadAll() {
    setLoading(true)
    const [{ data: v }, { data: c }] = await Promise.all([
      supabase.from('vehicles').select('*,clients(name)').eq('user_id', user.id).order('brand'),
      supabase.from('clients').select('id,name').eq('user_id', user.id).order('name'),
    ])
    setVehicles(v || [])
    setClients(c || [])
    setLoading(false)
  }

  function openNew()  { setForm(EMPTY); setEditing(null); setModal(true) }
  function openEdit(v) { setForm({...v, client_id: v.client_id}); setEditing(v.id); setModal(true) }
  function close()    { setModal(false); setForm(EMPTY); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    const payload = { ...form, user_id: user.id, year: form.year ? parseInt(form.year) : null }
    const { client_id, ...rest } = payload

    const op = editing
      ? supabase.from('vehicles').update({ ...rest, client_id }).eq('id', editing)
      : supabase.from('vehicles').insert({ ...rest, client_id })

    const { error } = await op
    if (error) toast.error('Error: ' + error.message)
    else { toast.success(editing ? 'Vehículo actualizado' : 'Vehículo creado'); close(); loadAll() }
    setSaving(false)
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este vehículo?')) return
    const { error } = await supabase.from('vehicles').delete().eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Vehículo eliminado'); loadAll() }
  }

  const filtered = vehicles.filter(v => {
    const q = search.toLowerCase()
    return v.brand?.toLowerCase().includes(q) ||
           v.model?.toLowerCase().includes(q) ||
           v.license_plate?.toLowerCase().includes(q) ||
           v.clients?.name?.toLowerCase().includes(q)
  })

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Vehículos</h1>
        <p className="page-subtitle">{vehicles.length} vehículo{vehicles.length !== 1 ? 's' : ''} registrado{vehicles.length !== 1 ? 's' : ''}</p>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="search-wrap">
            <span className="search-icon">🔍</span>
            <input className="search-input" placeholder="Buscar por marca, patente o cliente..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openNew}>➕ Nuevo vehículo</button>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="card card-pad empty-state">
            <div className="empty-state-icon">🚗</div>
            <h4>{search ? 'Sin resultados' : 'Sin vehículos aún'}</h4>
            <p>{search ? 'Probá con otra búsqueda.' : 'Agregá el primer vehículo.'}</p>
            {!search && <button className="btn btn-primary" style={{ marginTop:16 }} onClick={openNew}>➕ Agregar vehículo</button>}
          </div>
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Vehículo</th>
                  <th>Año</th>
                  <th>Patente</th>
                  <th>Color</th>
                  <th>Cliente</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(v => (
                  <tr key={v.id}>
                    <td style={{ fontWeight:600, color:'var(--text-1)' }}>{v.brand} {v.model}</td>
                    <td>{v.year || '—'}</td>
                    <td>
                      <span style={{ background:'rgba(129,140,248,0.12)', color:'var(--accent)', padding:'2px 8px', borderRadius:6, fontWeight:700, letterSpacing:'0.05em' }}>
                        {v.license_plate || '—'}
                      </span>
                    </td>
                    <td>{v.color || '—'}</td>
                    <td>{v.clients?.name || '—'}</td>
                    <td>
                      <div style={{ display:'flex', gap:6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(v)}>✏️ Editar</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(v.id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modal}
        onClose={close}
        title={editing ? 'Editar vehículo' : 'Nuevo vehículo'}
        footer={
          <>
            <button className="btn btn-ghost" onClick={close}>Cancelar</button>
            <button className="btn btn-primary" form="vehicle-form" type="submit" disabled={saving}>
              {saving ? 'Guardando...' : editing ? 'Actualizar' : 'Crear vehículo'}
            </button>
          </>
        }
      >
        <form id="vehicle-form" onSubmit={handleSave}>
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            <div className="form-group">
              <label className="form-label">Cliente *</label>
              <select className="form-input" value={form.client_id} onChange={e=>setForm(f=>({...f,client_id:e.target.value}))} required>
                <option value="">Seleccionar cliente...</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Marca *</label>
                <input className="form-input" value={form.brand} onChange={e=>setForm(f=>({...f,brand:e.target.value}))} required placeholder="Toyota" />
              </div>
              <div className="form-group">
                <label className="form-label">Modelo *</label>
                <input className="form-input" value={form.model} onChange={e=>setForm(f=>({...f,model:e.target.value}))} required placeholder="Corolla" />
              </div>
              <div className="form-group">
                <label className="form-label">Año</label>
                <input className="form-input" type="number" value={form.year} onChange={e=>setForm(f=>({...f,year:e.target.value}))} min="1950" max={YEAR+1} placeholder={YEAR} />
              </div>
              <div className="form-group">
                <label className="form-label">Patente</label>
                <input className="form-input" value={form.license_plate} onChange={e=>setForm(f=>({...f,license_plate:e.target.value.toUpperCase()}))} placeholder="ABC123" />
              </div>
              <div className="form-group">
                <label className="form-label">Color</label>
                <input className="form-input" value={form.color} onChange={e=>setForm(f=>({...f,color:e.target.value}))} placeholder="Blanco" />
              </div>
              <div className="form-group">
                <label className="form-label">VIN / Chasis</label>
                <input className="form-input" value={form.vin} onChange={e=>setForm(f=>({...f,vin:e.target.value}))} placeholder="1HGBH41JXMN109186" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notas</label>
              <textarea className="form-input" value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Observaciones del vehículo..." />
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
