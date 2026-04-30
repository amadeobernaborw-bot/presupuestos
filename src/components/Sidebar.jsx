import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

const NAV_MAIN = [
  { to: '/dashboard',    icon: '📋', label: 'Nuevo presupuesto' },
]
const NAV_HIST = [
  { to: '/clientes',     icon: '👥', label: 'Clientes guardados' },
  { to: '/presupuestos', icon: '🗒️', label: 'Presupuestos' },
]
const NAV_CONFIG = [
  { to: '/servicios',    icon: '🔧', label: 'Lista de servicios' },
  { to: '/vehiculos',    icon: '🚗', label: 'Vehículos' },
  { to: '/perfil',       icon: '⚙️', label: 'Configuración' },
]

export default function Sidebar({ open, onClose }) {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await signOut()
    toast.success('Sesión cerrada')
    navigate('/')
  }

  const initial = (profile?.name || user?.email || 'U').charAt(0).toUpperCase()

  const renderNav = (items) =>
    items.map(({ to, icon, label }) => (
      <NavLink
        key={to}
        to={to}
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        onClick={onClose}
      >
        <span className="nav-item-icon">{icon}</span>
        {label}
      </NavLink>
    ))

  return (
    <>
      {open && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 99 }}
          onClick={onClose}
        />
      )}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">🔧</div>
          <div>
            <div className="sidebar-logo-text gradient-text">TallerPro</div>
            <div className="sidebar-logo-sub">{profile?.name || 'Mi taller'}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-title">Principal</div>
          {renderNav(NAV_MAIN)}

          <div className="nav-section-title">Historial</div>
          {renderNav(NAV_HIST)}

          <div className="nav-section-title">Gestión</div>
          {renderNav(NAV_CONFIG)}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initial}</div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div className="sidebar-user-name">{profile?.name || 'Mi taller'}</div>
              <div className="sidebar-user-email">{user?.email}</div>
            </div>
          </div>
          <button className="btn btn-ghost" style={{ width: '100%', fontSize: '0.82rem' }} onClick={handleSignOut}>
            🚪 Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  )
}
