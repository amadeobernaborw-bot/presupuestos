import { useState } from 'react'
import Sidebar from './Sidebar'

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="app-layout">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="main-content">
        {/* Mobile header */}
        <div style={{
          display: 'none',
          padding: '14px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          alignItems: 'center',
          gap: '12px',
          position: 'sticky', top: 0,
          background: 'rgba(7,7,26,0.9)',
          backdropFilter: 'blur(20px)',
          zIndex: 50,
        }}
          className="mobile-header"
        >
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
          >
            ☰
          </button>
          <span style={{ fontWeight: 800 }} className="gradient-text">TallerPro</span>
        </div>
        {children}
      </main>
      <style>{`
        @media (max-width: 768px) {
          .mobile-header { display: flex !important; }
        }
      `}</style>
    </div>
  )
}
