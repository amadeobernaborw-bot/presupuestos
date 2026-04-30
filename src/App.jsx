import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import WorkshopProfile from './pages/WorkshopProfile'
import Clients from './pages/Clients'
import Vehicles from './pages/Vehicles'
import Services from './pages/Services'
import Budgets from './pages/Budgets/index'
import BudgetForm from './pages/Budgets/BudgetForm'

function AppRoutes() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="loading-center" style={{ minHeight: '100vh' }}>
        <div className="spinner" />
      </div>
    )
  }

  if (!user) return <Login />

  return (
    <Layout>
      <Routes>
        <Route path="/"                  element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard"         element={<Dashboard />} />
        <Route path="/perfil"            element={<WorkshopProfile />} />
        <Route path="/clientes"          element={<Clients />} />
        <Route path="/vehiculos"         element={<Vehicles />} />
        <Route path="/servicios"         element={<Services />} />
        <Route path="/presupuestos"      element={<Budgets />} />
        <Route path="/presupuestos/nuevo" element={<BudgetForm />} />
        <Route path="/presupuestos/:id"  element={<BudgetForm />} />
        <Route path="*"                  element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a1a35',
            color: '#f1f5f9',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
          },
        }}
      />
    </AuthProvider>
  )
}
