const fmt = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n || 0)
const fmtDate = (d) => d ? new Date(d + 'T00:00:00').toLocaleDateString('es-AR') : '—'

export default function BudgetPreview({ profile, client, vehicle, items, discount, notes, budgetNumber, validUntil, createdAt }) {
  const subtotal = items.reduce((sum, i) => sum + (i.subtotal || 0), 0)
  const total    = subtotal - (parseFloat(discount) || 0)
  const today    = createdAt ? fmtDate(createdAt.split('T')[0]) : new Date().toLocaleDateString('es-AR')

  return (
    <div className="preview-wrapper" id="budget-preview">
      {/* Header con branding del taller */}
      <div className="preview-header">
        {profile?.logo_url ? (
          <img src={profile.logo_url} alt="Logo" className="preview-logo" crossOrigin="anonymous" />
        ) : (
          <div className="preview-logo-placeholder">🔧</div>
        )}
        <div style={{ flex: 1 }}>
          <div className="preview-workshop-name">{profile?.name || 'Nombre del Taller'}</div>
          <div className="preview-workshop-info">
            {profile?.cuit    && <span>CUIT: {profile.cuit} &nbsp;·&nbsp; </span>}
            {profile?.address && <span>{profile.address} &nbsp;·&nbsp; </span>}
            {profile?.phone   && <span>Tel: {profile.phone}</span>}
          </div>
          {profile?.email && (
            <div className="preview-workshop-info">{profile.email}</div>
          )}
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.75rem', opacity: 0.8 }}>
          <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>PRESUPUESTO</div>
        </div>
      </div>

      {/* Número y fechas */}
      <div className="preview-meta">
        <div>
          <div className="preview-number">{budgetNumber || 'PRE-0000-0001'}</div>
          <div className="preview-dates">Emitido: {today}</div>
        </div>
        {validUntil && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Válido hasta</div>
            <div style={{ fontWeight: 700, color: '#e11d48' }}>{fmtDate(validUntil)}</div>
          </div>
        )}
      </div>

      {/* Datos del cliente y vehículo */}
      <div className="preview-client-section">
        <div>
          <div className="preview-section-title">Cliente</div>
          <div className="preview-client-name">{client?.name || 'Cliente no seleccionado'}</div>
          {client?.phone && <div className="preview-client-detail">📞 {client.phone}</div>}
          {client?.email && <div className="preview-client-detail">✉️ {client.email}</div>}
          {client?.address && <div className="preview-client-detail">📍 {client.address}</div>}
        </div>
        <div>
          <div className="preview-section-title">Vehículo</div>
          {vehicle ? (
            <>
              <div className="preview-client-name">{vehicle.brand} {vehicle.model} {vehicle.year || ''}</div>
              {vehicle.license_plate && <div className="preview-client-detail">🪪 Patente: <strong>{vehicle.license_plate}</strong></div>}
              {vehicle.color && <div className="preview-client-detail">🎨 Color: {vehicle.color}</div>}
              {vehicle.vin   && <div className="preview-client-detail">VIN: {vehicle.vin}</div>}
            </>
          ) : (
            <div className="preview-client-detail" style={{ color: '#94a3b8' }}>Sin vehículo seleccionado</div>
          )}
        </div>
      </div>

      {/* Tabla de servicios */}
      <div className="preview-items">
        <table className="preview-table">
          <thead>
            <tr>
              <th style={{ width: 32 }}>#</th>
              <th>Descripción del servicio / trabajo</th>
              <th style={{ width: 60, textAlign: 'center' }}>Cant.</th>
              <th style={{ width: 120, textAlign: 'right' }}>P. Unitario</th>
              <th style={{ width: 120, textAlign: 'right' }}>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', padding: '24px' }}>
                  No se agregaron servicios aún
                </td>
              </tr>
            ) : (
              items.map((item, i) => (
                <tr key={i}>
                  <td style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{i + 1}</td>
                  <td style={{ fontWeight: 500 }}>{item.description || '—'}</td>
                  <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(item.unit_price)}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(item.subtotal)}</td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} />
              <td style={{ textAlign: 'right', color: '#64748b', fontWeight: 600 }}>Subtotal</td>
              <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(subtotal)}</td>
            </tr>
            {parseFloat(discount) > 0 && (
              <tr>
                <td colSpan={3} />
                <td style={{ textAlign: 'right', color: '#64748b', fontWeight: 600 }}>Descuento</td>
                <td style={{ textAlign: 'right', color: '#e11d48', fontWeight: 600 }}>- {fmt(discount)}</td>
              </tr>
            )}
            <tr className="preview-total-row">
              <td colSpan={3} />
              <td style={{ textAlign: 'right' }}>TOTAL</td>
              <td style={{ textAlign: 'right' }}>{fmt(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Notas */}
      {notes && (
        <div className="preview-notes">
          <div className="preview-section-title" style={{ color: '#64748b' }}>Notas y condiciones</div>
          <div className="preview-notes-text">{notes}</div>
        </div>
      )}

      {/* Notas del taller */}
      {profile?.notes && (
        <div className="preview-notes" style={{ borderTop: notes ? 'none' : undefined }}>
          <div className="preview-notes-text" style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{profile.notes}</div>
        </div>
      )}

      {/* Footer con redes */}
      <div className="preview-footer">
        <div>{profile?.name || 'Taller Mecánico'}</div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {profile?.social_links?.instagram && (
            <span>📸 {profile.social_links.instagram}</span>
          )}
          {profile?.social_links?.facebook && (
            <span>📘 {profile.social_links.facebook}</span>
          )}
          {profile?.social_links?.whatsapp && (
            <span>💬 {profile.social_links.whatsapp}</span>
          )}
          {profile?.phone && !profile?.social_links?.whatsapp && (
            <span>📞 {profile.phone}</span>
          )}
        </div>
      </div>
    </div>
  )
}
