'use client';
import Link from 'next/link';

export default function Dashboard() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 p-6">
            <h1 className="text-2xl font-bold mb-4">Bienvenido al Dashboard Web</h1>
            <p className="mb-8 text-gray-700">Aquí puedes gestionar los productos y pedidos de tu página web.</p>

            <div className="flex flex-col space-y-4 w-full max-w-md">
                <Link href="/dashboard/create">
                    <button className="w-full bg-blue-600 text-white text-center py-2 rounded-md hover:bg-blue-700 transition duration-300">
                        Crear Productos
                    </button>
                </Link>
                <Link href="/dashboard/editProduct">
                    <button className="w-full bg-yellow-600 text-white text-center py-2 rounded-md hover:bg-yellow-700 transition duration-300">
                        Editar Productos
                    </button>
                </Link>
                <Link href="/dashboard/deleteProduct">
                    <button className="w-full bg-red-600 text-white text-center py-2 rounded-md hover:bg-red-700 transition duration-300">
                        Eliminar Productos
                    </button>
                </Link>
                <Link href="/dashboard/ventas">
                    <button className="w-full bg-green-600 text-white text-center py-2 rounded-md hover:bg-green-700 transition duration-300">
                        Ver Pedidos Web
                    </button>
                </Link>
                <Link href="/dashboard/contacto">
                    <button className="w-full bg-orange-600 text-white text-center py-2 rounded-md hover:bg-orange-700 transition duration-300">
                        Contacto
                    </button>
                </Link>
                <Link href="/dashboard/editorMasivo">
                    <button className="w-full bg-purple-600 text-white text-center py-2 rounded-md hover:bg-purple-700 transition duration-300">
                        Editor Masivo
                    </button>
                </Link>
                <Link href="/dashboard/editorfacil">
                    <button className="w-full bg-indigo-600 text-white text-center py-2 rounded-md hover:bg-indigo-700 transition duration-300">
                        Editor Fácil
                    </button>
                </Link>
            </div>
        </div>
    );
}
