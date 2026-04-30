import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'
import toast from 'react-hot-toast'

const EMPTY = { name:'', phone:'', email:'', address:'', notes:'' }

export default function Clients() {
  const { user } = useAuth()
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [modal, setModal]     = useState(false)
  const [form, setForm]       = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving]   = useState(false)

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('clients')
      .select('*')
      .eq('user_id', user.id)
      .order('name')
    setClients(data || [])
    setLoading(false)
  }

  function openNew() { setForm(EMPTY); setEditing(null); setModal(true) }
  function openEdit(c) { setForm(c); setEditing(c.id); setModal(true) }
  function closeModal() { setModal(false); setForm(EMPTY); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    const payload = { ...form, user_id: user.id }

    const op = editing
      ? supabase.from('clients').update(payload).eq('id', editing)
      : supabase.from('clients').insert(payload)

    const { error } = await op
    if (error) { toast.error('Error: ' + error.message) }
    else { toast.success(editing ? 'Cliente actualizado' : 'Cliente creado'); closeModal(); load() }
    setSaving(false)
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este cliente? También se eliminarán sus vehículos.')) return
    const { error } = await supabase.from('clients').delete().eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Cliente eliminado'); load() }
  }

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search) ||
    c.email?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Clientes</h1>
        <p className="page-subtitle">{clients.length} cliente{clients.length !== 1 ? 's' : ''} registrado{clients.length !== 1 ? 's' : ''}</p>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div className="search-wrap">
            <span className="search-icon">🔍</span>
            <input
              className="search-input"
              placeholder="Buscar por nombre, teléfono o email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={openNew}>➕ Nuevo cliente</button>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="card card-pad empty-state">
            <div className="empty-state-icon">👥</div>
            <h4>{search ? 'Sin resultados' : 'Sin clientes aún'}</h4>
            <p>{search ? 'Probá con otra búsqueda.' : 'Agregá tu primer cliente.'}</p>
            {!search && <button className="btn btn-primary" style={{ marginTop:16 }} onClick={openNew}>➕ Agregar cliente</button>}
          </div>
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Teléfono</th>
                  <th>Email</th>
                  <th>Dirección</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id}>
                    <td style={{ fontWeight:600, color:'var(--text-1)' }}>{c.name}</td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.email || '—'}</td>
                    <td>{c.address || '—'}</td>
                    <td>
                      <div style={{ display:'flex', gap:6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>✏️ Editar</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c.id)}>🗑</button>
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
        onClose={closeModal}
        title={editing ? 'Editar cliente' : 'Nuevo cliente'}
        footer={
          <>
            <button className="btn btn-ghost" onClick={closeModal}>Cancelar</button>
            <button className="btn btn-primary" form="client-form" type="submit" disabled={saving}>
              {saving ? 'Guardando...' : editing ? 'Actualizar' : 'Crear cliente'}
            </button>
          </>
        }
      >
        <form id="client-form" onSubmit={handleSave}>
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            <div className="form-group">
              <label className="form-label">Nombre completo *</label>
              <input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} required placeholder="Juan Pérez" />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Teléfono</label>
                <input className="form-input" value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} placeholder="+54 9 11 1234-5678" />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="juan@email.com" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Dirección</label>
              <input className="form-input" value={form.address} onChange={e=>setForm(f=>({...f,address:e.target.value}))} placeholder="Calle 123, Ciudad" />
            </div>
            <div className="form-group">
              <label className="form-label">Notas</label>
              <textarea className="form-input" value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Observaciones del cliente..." />
            </div>
          </div>
        </form>
      </Modal>
    </>
  )
}
