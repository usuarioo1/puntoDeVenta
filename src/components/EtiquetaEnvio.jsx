import React from 'react';

const EtiquetaEnvio = ({ venta }) => {
    if (!venta) return null;

    // Puedes ajustar el formato y los campos según tus necesidades
    return (
        <div id="etiqueta-envio" style={{ width: 350, border: '1px solid #000', padding: 16, fontSize: 14, background: '#fff' }}>
            <h2 style={{ fontWeight: 'bold', fontSize: 18, marginBottom: 8 }}>Etiqueta de Envío</h2>
            <div><strong>Nombre:</strong> {venta.nombre}</div>
            <div><strong>Teléfono:</strong> {venta.telefono}</div>
            <div><strong>Email:</strong> {venta.email}</div>
            <div><strong>RUT:</strong> {venta.rut}</div>
            <div><strong>Región:</strong> {venta.region}</div>
            <div><strong>Dirección:</strong> {venta.direccion}</div>
            <div><strong>Referencia:</strong> {venta.referencia}</div>
            
        </div>
    );
};

export default EtiquetaEnvio;
