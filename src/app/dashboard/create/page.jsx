'use client';
import { useRef, useState } from 'react';
import axios from 'axios';
import { dashboardEndpoints, dashboardProductEndpoints } from '@/endpoints/api';

const apiRoutes = {
    ...dashboardProductEndpoints,
    contactos: dashboardEndpoints.contactos,
};

export default function CrearProducto() {
    const fileInputRef = useRef(null);
    const [formData, setFormData] = useState({
        name: '',
        descripcion: '',
        precioBase: '',
        precio: '',
        codigo: '',
        stock: '',
        img: null,
        categoria: '',
    });
    const [submitError, setSubmitError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleChange = (e) => {
        const { name, value, type, files } = e.target;

        setFormData((prevData) => {
            const newData = {
                ...prevData,
                [name]: type === 'file' ? files[0] : value,
            };

            if (name === 'precioBase') {
                const precioBase = parseFloat(value) || 0;
                newData.precio = Math.floor(precioBase * 1.5).toString();
            }

            return newData;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitError('');

        const selectedApi = apiRoutes[formData.categoria];

        if (!selectedApi) {
            const message = `Categoría no válida: ${formData.categoria || '(vacía)'}`;
            console.error('[create] Error de validación:', message, {
                categoria: formData.categoria,
                apiRoutes,
            });
            setSubmitError(message);
            return;
        }

        setSubmitting(true);
        try {
            const formDataToSend = new FormData();
            formDataToSend.append('name', formData.name);
            formDataToSend.append('descripcion', formData.descripcion);
            formDataToSend.append('precio', formData.precio);
            formDataToSend.append('codigo', formData.codigo);
            formDataToSend.append('stock', formData.stock);
            formDataToSend.append('imagen', formData.img);

            const res = await axios.post(selectedApi, formDataToSend);

            if (res.status >= 200 && res.status < 300) {
                alert('Producto creado con éxito');
                setFormData({
                    name: '',
                    descripcion: '',
                    precioBase: '',
                    precio: '',
                    codigo: '',
                    stock: '',
                    img: null,
                    categoria: '',
                });
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            }
        } catch (error) {
            const status = error.response?.status;
            const statusText = error.response?.statusText || '';
            const detail =
                typeof error.response?.data === 'string'
                    ? error.response.data
                    : error.response?.data?.message || error.message || 'sin detalle del servidor';
            const message = status
                ? `Error al crear el producto (${status} ${statusText}): ${detail}`
                : `Error inesperado al crear el producto: ${detail}`;
            console.error('[create] Error al crear producto:', error);
            setSubmitError(message);
            alert('Error al crear el producto');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
            <form
                onSubmit={handleSubmit}
                className="bg-white p-8 rounded-lg shadow-lg w-full max-w-lg space-y-4"
            >
                <h2 className="text-2xl font-bold text-center mb-6">Crear Producto</h2>
                {submitError && (
                    <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {submitError}
                    </p>
                )}

                <input
                    type="text"
                    name="name"
                    placeholder="Nombre"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                    type="text"
                    name="descripcion"
                    placeholder="Descripción"
                    value={formData.descripcion}
                    onChange={handleChange}
                    required
                    className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                    type="number"
                    name="precioBase"
                    placeholder="Precio Base"
                    value={formData.precioBase}
                    onChange={handleChange}
                    required
                    className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="relative">
                    <input
                        type="number"
                        name="precio"
                        placeholder="Precio Final (automático)"
                        value={formData.precio}
                        readOnly
                        className="w-full p-2 border border-gray-300 rounded-lg bg-gray-50 focus:outline-none"
                    />
                    <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 text-sm">
                        Auto (×1.5)
                    </span>
                </div>
                <input
                    type="text"
                    name="codigo"
                    placeholder="Código"
                    value={formData.codigo}
                    onChange={handleChange}
                    required
                    className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <input
                    type="number"
                    name="stock"
                    placeholder="Stock"
                    value={formData.stock}
                    onChange={handleChange}
                    required
                    className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="relative">
                    <input
                        ref={fileInputRef}
                        type="file"
                        name="img"
                        accept="image/*"
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {formData.img && (
                        <p className="text-sm text-gray-500 mt-1">
                            Archivo seleccionado: {formData.img.name}
                        </p>
                    )}
                </div>
                <select
                    name="categoria"
                    value={formData.categoria}
                    onChange={handleChange}
                    required
                    className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                    <option value="">Seleccionar categoría</option>
                    <option value="anillos">Oferta</option>
                    <option value="aros">Aros</option>
                    <option value="colgantes">Colgantes</option>
                    <option value="collares">Collares</option>
                    <option value="conjuntos">Conjuntos</option>
                    <option value="contactos">Contactos</option>
                    <option value="figuras">Figuras</option>
                    <option value="pulseras">Pulseras</option>
                    <option value="cadenas">Cadenas</option>
                    <option value="accesorios">Accesorios</option>
                </select>

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-blue-500 text-white p-2 rounded-lg hover:bg-blue-600 transition duration-200 disabled:opacity-50"
                >
                    {submitting ? 'Creando...' : 'Crear Producto'}
                </button>
            </form>
        </div>
    );
}
