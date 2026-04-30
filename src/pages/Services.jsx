import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'
import toast from 'react-hot-toast'

const EMPTY = { description:'', price:'', category:'' }
const CATS  = ['Motor','Frenos','Suspensión','Transmisión','Electricidad','Carrocería','Mantenimiento','Otros']
const fmt   = n => new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(n||0)

export default function Services() {
  const { user } = useAuth()
  const [services, setServices] = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [modal, setModal]       = useState(false)
  const [form, setForm]         = useState(EMPTY)
  const [editing, setEditing]   = useState(null)
  const [saving, setSaving]     = useState(false)

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('services')
      .select('*')
      .eq('user_id', user.id)
      .order('category').order('description')
    setServices(data || [])
    setLoading(false)
  }

  function openNew()  { setForm(EMPTY); setEditing(null); setModal(true) }
  function openEdit(s) { setForm({...s, price: s.price.toString()}); setEditing(s.id); setModal(true) }
  function close()    { setModal(false); setForm(EMPTY); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    const payload = { ...form, price: parseFloat(form.price) || 0, user_id: user.id }
    const op = editing
      ? supabase.from('services').update(payload).eq('id', editing)
      : supabase.from('services').insert(payload)
    const { error } = await op
    if (error) toast.error('Error: ' + error.message)
    else { toast.success(editing ? 'Servicio actualizado' : 'Servicio creado'); close(); load() }
    setSaving(false)
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este servicio?')) return
    const { error } = await supabase.from('services').delete().eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Servicio eliminado'); load() }
  }

  const filtered = services.filter(s =>
    s.description.toLowerCase().includes(search.toLowerCase()) ||
    s.category?.toLowerCase().includes(search.toLowerCase())
  )

  const grouped = filtered.reduce((acc, s) => {
    const cat = s.category || 'Sin categoría'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(s)
    return acc
  }, {})

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Servicios y Precios</h1>
        <p className="page-subtitle">Lista de servicios disponibles para agregar a presupuestos</p>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="search-wrap">
            <span className="search-icon">🔍</span>
            <input className="search-input" placeholder="Buscar servicio o categoría..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openNew}>➕ Nuevo servicio</button>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="card card-pad empty-state">
            <div className="empty-state-icon">🔧</div>
            <h4>{search ? 'Sin resultados' : 'Sin servicios aún'}</h4>
            <p>{search ? 'Probá con otra búsqueda.' : 'Creá tu lista de precios.'}</p>
            {!search && <button className="btn btn-primary" style={{ marginTop:16 }} onClick={openNew}>➕ Crear servicio</button>}
          </div>
        ) : (
          Object.entries(grouped).map(([cat, items]) => (
            <div key={cat} className="section">
              <div className="section-header">
                <h4 className="section-title" style={{ color:'var(--accent)' }}>{cat}</h4>
                <span style={{ fontSize:'0.8rem', color:'var(--text-3)' }}>{items.length} servicio{items.length!==1?'s':''}</span>
              </div>
              <div className="card table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Descripción</th>
                      <th>Precio</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(s => (
                      <tr key={s.id}>
                        <td style={{ color:'var(--text-1)', fontWeight:500 }}>{s.description}</td>
                        <td style={{ fontWeight:700, color:'var(--success)' }}>{fmt(s.price)}</td>
                        <td>
                          <div style={{ display:'flex', gap:6 }}>
                            <button className="btn btn-ghost btn-sm" onClick={()=>openEdit(s)}>✏️</button>
                            <button className="btn btn-danger btn-sm" onClick={()=>handleDelete(s.id)}>🗑</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        open={modal}
        onClose={close}
        title={editing ? 'Editar servicio' : 'Nuevo servicio'}
        footer={
          <>
            <button className="btn btn-ghost" onClick={close}>Cancelar</button>
            <button className="btn btn-primary" form="service-form" type="submit" disabled={saving}>
              {saving ? 'Guardando...' : editing ? 'Actualizar' : 'Crear servicio'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSave}>
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            <div className="form-group">
              <label className="form-label">Descripción del servicio *</label>
              <input className="form-input" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} required placeholder="Cambio de aceite y filtro" />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Precio (ARS) *</label>
                <input className="form-input" type="number" value={form.price} onChange={e=>setForm(f=>({...f,price:e.target.value}))} required min="0" step="0.01" placeholder="5000" />
              </div>
              <div className="form-group">
                <label className="form-label">Categoría</label>
                <select className="form-input" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>
                  <option value="">Sin categoría</option>
                  {CATS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
