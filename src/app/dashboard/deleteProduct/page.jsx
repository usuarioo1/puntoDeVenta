'use client';
import { useState } from 'react';
import axios from 'axios';
import { dashboardProductEndpoints as apiRoutes } from '@/endpoints/api';

export default function ListaProductosPorCategoria() {
    const [productos, setProductos] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [ruta, setRuta] = useState('');

    const fetchProductos = async (selectedRoute) => {
        setLoading(true);
        setError('');
        try {
            const { data } = await axios.get(selectedRoute);
            setProductos(data?.info || []);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al obtener productos');
        } finally {
            setLoading(false);
        }
    };

    const handleShowProducts = () => {
        if (ruta) {
            fetchProductos(apiRoutes[ruta]);
        } else {
            setError('Por favor, selecciona una categoría.');
        }
    };

    const handleDelete = async (id) => {
        const confirmDelete = window.confirm('¿Estás seguro de que deseas eliminar este producto?');
        if (!confirmDelete) return;

        setLoading(true);
        setError('');
        try {
            await axios.delete(`${apiRoutes[ruta]}/${id}`);
            setProductos((prev) => prev.filter((producto) => producto._id !== id));
            alert('Producto eliminado con éxito');
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Error al eliminar el producto');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 p-4">
            <select
                value={ruta}
                onChange={(e) => setRuta(e.target.value)}
                required
                className="mb-4 p-2 border border-gray-300 rounded-lg"
            >
                <option value="">Seleccionar categoría</option>
                <option value="anillos">Ofertas</option>
                <option value="aros">Aros</option>
                <option value="colgantes">Colgantes</option>
                <option value="collares">Collares</option>
                <option value="conjuntos">Conjuntos</option>
                <option value="figuras">Figuras</option>
                <option value="pulseras">Pulseras</option>
                <option value="cadenas">Cadenas</option>
                <option value="accesorios">Accesorios</option>
            </select>
            <button
                onClick={handleShowProducts}
                className="p-2 bg-blue-500 text-white rounded-lg"
                disabled={loading}
            >
                {loading ? 'Cargando...' : 'Mostrar Productos'}
            </button>

            {error && <p className="text-red-500 mt-2">{error}</p>}

            {loading && <p className="mt-2">Cargando productos...</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 mt-4">
                {productos.map((producto) => (
                    <div key={producto._id} className="bg-white p-4 rounded-lg shadow-lg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={producto.img} alt={producto.name} className="h-32 w-full object-cover rounded-md" />
                        <h3 className="text-lg font-bold">{producto.name}</h3>
                        <p>codigo: {producto.codigo}</p>
                        <p className="font-semibold">${Number(producto.precio || 0).toFixed(0)}</p>
                        <button
                            onClick={() => handleDelete(producto._id)}
                            className="mt-2 w-full p-2 bg-red-500 text-white rounded-lg"
                        >
                            Eliminar
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
