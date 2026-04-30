import { useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

export default function WorkshopProfile() {
  const { user, profile, fetchProfile } = useAuth()
  const fileRef = useRef()

  const [form, setForm] = useState({
    name:    profile?.name    || '',
    cuit:    profile?.cuit    || '',
    address: profile?.address || '',
    phone:   profile?.phone   || '',
    email:   profile?.email   || '',
    notes:   profile?.notes   || '',
    logo_url: profile?.logo_url || '',
    social_links: {
      instagram: profile?.social_links?.instagram || '',
      facebook:  profile?.social_links?.facebook  || '',
      whatsapp:  profile?.social_links?.whatsapp  || '',
    },
  })
  const [saving, setSaving]     = useState(false)
  const [uploading, setUploading] = useState(false)

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }))
  }
  function setSocial(field, value) {
    setForm(f => ({ ...f, social_links: { ...f.social_links, [field]: value } }))
  }

  async function handleLogoUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { toast.error('El archivo supera 2 MB'); return }

    setUploading(true)
    const ext  = file.name.split('.').pop()
    const path = `${user.id}/logo.${ext}`

    const { error } = await supabase.storage
      .from('workshop-assets')
      .upload(path, file, { upsert: true })

    if (error) { toast.error('Error al subir la imagen'); setUploading(false); return }

    const { data } = supabase.storage.from('workshop-assets').getPublicUrl(path)
    set('logo_url', data.publicUrl + '?t=' + Date.now())
    setUploading(false)
    toast.success('Logo cargado')
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)

    const payload = { ...form, user_id: user.id, updated_at: new Date().toISOString() }

    const { error } = profile
      ? await supabase.from('workshop_profile').update(payload).eq('user_id', user.id)
      : await supabase.from('workshop_profile').insert(payload)

    if (error) {
      toast.error('Error al guardar: ' + error.message)
    } else {
      toast.success('Perfil guardado correctamente')
      fetchProfile()
    }
    setSaving(false)
  }

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Configuración del taller</h1>
        <p className="page-subtitle">Esta información aparecerá en todos tus presupuestos</p>
      </div>

      <div className="page-body">
        <form onSubmit={handleSave} style={{ maxWidth: 720 }}>
          {/* Logo */}
          <div className="card card-pad section">
            <h3 className="section-title" style={{ marginBottom:16 }}>Logo del taller</h3>
            <div style={{ display:'flex', alignItems:'center', gap:24, flexWrap:'wrap' }}>
              <div
                className="profile-logo-preview"
                style={{ cursor:'pointer' }}
                onClick={() => fileRef.current.click()}
              >
                {form.logo_url
                  ? <img src={form.logo_url} alt="Logo" style={{ width:'100%', height:'100%', objectFit:'contain', borderRadius:'inherit' }} />
                  : '🔧'
                }
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => fileRef.current.click()}
                  disabled={uploading}
                >
                  {uploading ? '⏳ Subiendo...' : '📁 Seleccionar imagen'}
                </button>
                <p style={{ fontSize:'0.75rem', color:'var(--text-3)', marginTop:6 }}>
                  PNG, JPG o SVG · Máx. 2 MB
                </p>
                {form.logo_url && (
                  <button type="button" className="btn btn-danger btn-sm" style={{ marginTop:8 }} onClick={() => set('logo_url','')}>
                    🗑 Quitar logo
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display:'none' }} onChange={handleLogoUpload} />
            </div>
          </div>

          {/* Info principal */}
          <div className="card card-pad section">
            <h3 className="section-title" style={{ marginBottom:16 }}>Datos del taller</h3>
            <div className="grid-2" style={{ gap:16 }}>
              <div className="form-group" style={{ gridColumn:'1/-1' }}>
                <label className="form-label">Nombre del taller *</label>
                <input className="form-input" value={form.name} onChange={e=>set('name',e.target.value)} placeholder="Taller El Mecánico" required />
              </div>
              <div className="form-group">
                <label className="form-label">CUIT</label>
                <input className="form-input" value={form.cuit} onChange={e=>set('cuit',e.target.value)} placeholder="20-12345678-9" />
              </div>
              <div className="form-group">
                <label className="form-label">Teléfono</label>
                <input className="form-input" value={form.phone} onChange={e=>set('phone',e.target.value)} placeholder="+54 9 11 1234-5678" />
              </div>
              <div className="form-group" style={{ gridColumn:'1/-1' }}>
                <label className="form-label">Dirección</label>
                <input className="form-input" value={form.address} onChange={e=>set('address',e.target.value)} placeholder="Av. Corrientes 1234, Buenos Aires" />
              </div>
              <div className="form-group" style={{ gridColumn:'1/-1' }}>
                <label className="form-label">Email de contacto</label>
                <input className="form-input" type="email" value={form.email} onChange={e=>set('email',e.target.value)} placeholder="taller@email.com" />
              </div>
              <div className="form-group" style={{ gridColumn:'1/-1' }}>
                <label className="form-label">Notas al pie del presupuesto</label>
                <textarea className="form-input" value={form.notes} onChange={e=>set('notes',e.target.value)} placeholder="Los precios incluyen IVA. Válido por 15 días." />
              </div>
            </div>
          </div>

          {/* Redes sociales */}
          <div className="card card-pad section">
            <h3 className="section-title" style={{ marginBottom:16 }}>Redes sociales</h3>
            <div className="grid-3" style={{ gap:16 }}>
              <div className="form-group">
                <label className="form-label">📸 Instagram</label>
                <input className="form-input" value={form.social_links.instagram} onChange={e=>setSocial('instagram',e.target.value)} placeholder="@taller_mecanico" />
              </div>
              <div className="form-group">
                <label className="form-label">📘 Facebook</label>
                <input className="form-input" value={form.social_links.facebook} onChange={e=>setSocial('facebook',e.target.value)} placeholder="facebook.com/taller" />
              </div>
              <div className="form-group">
                <label className="form-label">💬 WhatsApp</label>
                <input className="form-input" value={form.social_links.whatsapp} onChange={e=>setSocial('whatsapp',e.target.value)} placeholder="+54 9 11 1234-5678" />
              </div>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? '⏳ Guardando...' : '💾 Guardar configuración'}
          </button>
        </form>
      </div>
    </>
  )
}
