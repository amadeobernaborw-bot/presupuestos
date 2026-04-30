import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import toast from 'react-hot-toast'

const STATUS_LABEL = { pending:'Pendiente', approved:'Aprobado', rejected:'Rechazado', completed:'Completado' }
const STATUS_CLASS = { pending:'badge-pending', approved:'badge-approved', rejected:'badge-rejected', completed:'badge-completed' }
const fmt     = n => new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS'}).format(n||0)
const fmtDate = d => new Date(d).toLocaleDateString('es-AR')

export default function Budgets() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [budgets, setBudgets] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [filter, setFilter]   = useState('all')

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('budgets')
      .select('*,clients(name),vehicles(brand,model,license_plate)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    setBudgets(data || [])
    setLoading(false)
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este presupuesto? Esta acción no se puede deshacer.')) return
    const { error } = await supabase.from('budgets').delete().eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Presupuesto eliminado'); load() }
  }

  async function updateStatus(id, status) {
    const { error } = await supabase.from('budgets').update({ status }).eq('id', id)
    if (error) toast.error('Error: ' + error.message)
    else { toast.success('Estado actualizado'); load() }
  }

  const filtered = budgets.filter(b => {
    const q = search.toLowerCase()
    const matchSearch = !q ||
      b.budget_number?.toLowerCase().includes(q) ||
      b.clients?.name?.toLowerCase().includes(q) ||
      b.vehicles?.license_plate?.toLowerCase().includes(q)
    const matchFilter = filter === 'all' || b.status === filter
    return matchSearch && matchFilter
  })

  const STATUS_OPTS = [
    { value:'pending',   label:'⏳ Pendiente' },
    { value:'approved',  label:'✅ Aprobado' },
    { value:'rejected',  label:'❌ Rechazado' },
    { value:'completed', label:'🏁 Completado' },
  ]

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Presupuestos</h1>
        <p className="page-subtitle">{budgets.length} presupuesto{budgets.length !== 1 ? 's' : ''} en total</p>
      </div>

      <div className="page-body">
        <div className="toolbar">
          <div style={{ display:'flex', gap:10, flex:1, flexWrap:'wrap' }}>
            <div className="search-wrap" style={{ flex:1, maxWidth:280 }}>
              <span className="search-icon">🔍</span>
              <input
                className="search-input"
                placeholder="Buscar número, cliente, patente..."
                value={search}
                onChange={e=>setSearch(e.target.value)}
              />
            </div>
            <select
              className="form-input"
              style={{ width:'auto', padding:'10px 14px' }}
              value={filter}
              onChange={e=>setFilter(e.target.value)}
            >
              <option value="all">Todos los estados</option>
              {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <Link to="/presupuestos/nuevo" className="btn btn-primary">➕ Nuevo presupuesto</Link>
        </div>

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="card card-pad empty-state">
            <div className="empty-state-icon">📋</div>
            <h4>{search || filter !== 'all' ? 'Sin resultados' : 'Sin presupuestos aún'}</h4>
            <p>{search || filter !== 'all' ? 'Probá con otra búsqueda o filtro.' : 'Creá tu primer presupuesto.'}</p>
            {!search && filter === 'all' && (
              <Link to="/presupuestos/nuevo" className="btn btn-primary" style={{ marginTop:16 }}>➕ Crear presupuesto</Link>
            )}
          </div>
        ) : (
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Cliente</th>
                  <th>Vehículo</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(b => (
                  <tr key={b.id}>
                    <td>
                      <Link to={`/presupuestos/${b.id}`} style={{ color:'var(--accent)', fontWeight:700 }}>
                        {b.budget_number}
                      </Link>
                    </td>
                    <td style={{ fontWeight:500, color:'var(--text-1)' }}>{b.clients?.name || '—'}</td>
                    <td>
                      {b.vehicles
                        ? `${b.vehicles.brand} ${b.vehicles.model}${b.vehicles.license_plate ? ' · '+b.vehicles.license_plate : ''}`
                        : '—'}
                    </td>
                    <td style={{ fontWeight:700 }}>{fmt(b.total_amount)}</td>
                    <td>
                      <select
                        className={`badge ${STATUS_CLASS[b.status]}`}
                        style={{ cursor:'pointer', appearance:'none', paddingRight:10 }}
                        value={b.status}
                        onChange={e => updateStatus(b.id, e.target.value)}
                      >
                        {STATUS_OPTS.map(o => (
                          <option key={o.value} value={o.value}>{STATUS_LABEL[o.value]}</option>
                        ))}
                      </select>
                    </td>
                    <td>{fmtDate(b.created_at)}</td>
                    <td>
                      <div style={{ display:'flex', gap:6 }}>
                        <Link to={`/presupuestos/${b.id}`} className="btn btn-ghost btn-sm">✏️ Editar</Link>
                        <button className="btn btn-danger btn-sm" onClick={()=>handleDelete(b.id)}>🗑</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
