'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';

const dashboardLinks = [
    { href: '/dashboard', label: 'Inicio Dashboard', exact: true },
    { href: '/dashboard/create', label: 'Crear' },
    { href: '/dashboard/editProduct', label: 'Editar' },
    { href: '/dashboard/deleteProduct', label: 'Eliminar' },
    { href: '/dashboard/ventas', label: 'Pedidos Web' },
    { href: '/dashboard/contacto', label: 'Contacto' },
    { href: '/dashboard/editorMasivo', label: 'Editor Masivo' },
    { href: '/dashboard/editorfacil', label: 'Editor Fácil' },
];

export default function DashboardLayout({ children }) {
    const pathname = usePathname();

    return (
        <ProtectedRoute requireAdmin>
            <div className="min-h-screen bg-gray-100">
                <nav
                    aria-label="Navegación Dashboard Web"
                    className="bg-slate-800 text-white shadow-sm"
                >
                    <div className="container mx-auto px-4 py-2 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 mr-2">
                            Dashboard Web
                        </span>
                        {dashboardLinks.map((item) => {
                            const active = item.exact
                                ? pathname === item.href
                                : pathname?.startsWith(item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`px-3 py-1 rounded text-sm font-medium transition ${
                                        active
                                            ? 'bg-white text-slate-900'
                                            : 'text-slate-200 hover:bg-slate-700 hover:text-white'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </div>
                </nav>
                {children}
            </div>
        </ProtectedRoute>
    );
}
