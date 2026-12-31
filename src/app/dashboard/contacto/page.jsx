'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { dashboardEndpoints } from '@/endpoints/api';

export default function Contactos() {
    const [contactos, setContactos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchContacto = async () => {
        setLoading(true);
        setError('');
        try {
            const { data } = await axios.get(dashboardEndpoints.contactos);
            setContactos(Array.isArray(data?.info) ? data.info : []);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al cargar contactos');
        } finally {
            setLoading(false);
        }
    };

    const deleteContacto = async (id) => {
        setError('');
        try {
            await axios.delete(`${dashboardEndpoints.contactos}/${id}`);
            setContactos((prev) => prev.filter((contacto) => contacto._id !== id));
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al eliminar el contacto');
        }
    };

    useEffect(() => {
        fetchContacto();
    }, []);

    return (
        <div className="container mx-auto p-4 mt-4">
            <h1 className="text-2xl font-bold mb-6">Mensajes de Contacto</h1>

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm">
                    {error}
                </div>
            )}

            {loading ? (
                <p className="text-gray-600">Cargando contactos...</p>
            ) : contactos.length === 0 ? (
                <p className="text-gray-600 bg-white p-6 rounded-lg shadow">No hay mensajes de contacto.</p>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {contactos.map((contacto) => (
                        <div key={contacto._id} className="bg-white shadow-md rounded-lg p-6">
                            <h2 className="text-lg font-semibold mb-2">{contacto.name}</h2>
                            <p className="text-sm text-gray-600 mb-2">
                                <span className="font-medium">Email:</span> {contacto.mail}
                            </p>
                            <p className="text-sm text-gray-600 mb-2">
                                <span className="font-medium">Mensaje:</span> {contacto.message}
                            </p>
                            <p className="text-sm text-gray-600">
                                <span className="font-medium">Teléfono:</span> {contacto.phone || 'No disponible'}
                            </p>
                            <p className="text-sm text-gray-600">Fecha de contacto: {contacto.date}</p>
                            <button
                                onClick={() => deleteContacto(contacto._id)}
                                className="mt-4 bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
                            >
                                Eliminar
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
