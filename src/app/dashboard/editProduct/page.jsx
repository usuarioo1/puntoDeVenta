'use client';
import { useState } from 'react';
import axios from 'axios';
import { dashboardEndpoints, dashboardProductEndpoints } from '@/endpoints/api';

const apiRoutes = {
    ...dashboardProductEndpoints,
    contactos: dashboardEndpoints.contactos,
};

export default function EditarProducto() {
    const [codigo, setCodigo] = useState('');
    const [producto, setProducto] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [ruta, setRuta] = useState('');

    const handleSearch = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const selectedApi = apiRoutes[ruta];
        if (!selectedApi) {
            setError('Ruta no válida.');
            setLoading(false);
            return;
        }

        try {
            const { data } = await axios.get(`${selectedApi}?codigo=${encodeURIComponent(codigo)}`);
            const productoEncontrado = (data?.info || []).find((p) => p.codigo === codigo);

            if (!productoEncontrado) {
                throw new Error('Producto no encontrado');
            }

            setProducto(productoEncontrado);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Producto no encontrado');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        setProducto({
            ...producto,
            [e.target.name]: e.target.value,
        });
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            await axios.put(`${apiRoutes[ruta]}/${producto._id}`, producto);
            alert('Producto actualizado con éxito');
            setProducto(null);
            setCodigo('');
            setRuta('');
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al actualizar el producto');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 p-4">
            <form onSubmit={handleSearch} className="mb-4 w-full max-w-md">
                <h2 className="text-2xl font-bold mb-4">Buscar Producto por Código</h2>
                <select
                    value={ruta}
                    onChange={(e) => setRuta(e.target.value)}
                    required
                    className="mb-2 p-2 border border-gray-300 rounded-lg w-full"
                >
                    <option value="">Seleccionar categoría</option>
                    <option value="anillos">Ofertas</option>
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
                <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Código del producto"
                    required
                    className="mb-2 p-2 border border-gray-300 rounded-lg w-full"
                />
                <button
                    type="submit"
                    className="w-full p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-700 transition duration-300"
                    disabled={loading}
                >
                    {loading ? 'Buscando...' : 'Buscar'}
                </button>
            </form>

            {error && <p className="text-red-500 mb-4">{error}</p>}

            {producto && (
                <form onSubmit={handleUpdate} className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md space-y-4">
                    <h2 className="text-2xl font-bold">Editar Producto</h2>

                    <label className="block text-gray-700">Nombre</label>
                    <input
                        type="text"
                        name="name"
                        value={producto.name || ''}
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg"
                    />

                    <label className="block text-gray-700">Descripción</label>
                    <input
                        type="text"
                        name="descripcion"
                        value={producto.descripcion || ''}
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg"
                    />

                    <label className="block text-gray-700">Precio</label>
                    <input
                        type="number"
                        name="precio"
                        value={producto.precio || ''}
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg"
                    />

                    <label className="block text-gray-700">Código</label>
                    <input
                        type="text"
                        name="codigo"
                        value={producto.codigo || ''}
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg"
                    />

                    <label className="block text-gray-700">Stock</label>
                    <input
                        type="number"
                        name="stock"
                        value={producto.stock || ''}
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg"
                    />

                    <label className="block text-gray-700">Imagen</label>
                    <input
                        type="text"
                        name="img"
                        value={producto.img || ''}
                        onChange={handleChange}
                        required
                        className="w-full p-2 border border-gray-300 rounded-lg"
                    />

                    <button
                        type="submit"
                        className="w-full p-2 bg-green-500 text-white rounded-lg hover:bg-green-700 transition duration-300"
                        disabled={loading}
                    >
                        {loading ? 'Actualizando...' : 'Actualizar Producto'}
                    </button>
                </form>
            )}
        </div>
    );
}
