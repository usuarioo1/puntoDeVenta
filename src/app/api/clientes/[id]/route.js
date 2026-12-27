import { NextResponse } from 'next/server';

async function authHeader(request) {
    return request.headers.get('authorization') || '';
}

async function parseResponse(res) {
    const texto = await res.text();
    try {
        return JSON.parse(texto);
    } catch {
        return {
            error: 'El backend respondió con un formato inesperado',
            detalles: texto?.slice(0, 300) || 'Respuesta vacía'
        };
    }
}

export async function GET(request, { params }) {
    try {
        const { id } = await params;
        const res = await fetch(`${process.env.API_VENTAS}/clientes/${id}`, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            cache: 'no-store'
        });
        const data = await parseResponse(res);
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        console.error('Error al obtener cliente desde el frontend:', error);
        return NextResponse.json(
            { error: 'No se pudo cargar el cliente', detalles: error.message },
            { status: 500 }
        );
    }
}

export async function PUT(request, { params }) {
    try {
        const { id } = await params;
        const body = await request.json();
        const res = await fetch(`${process.env.API_VENTAS}/clientes/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            body: JSON.stringify(body),
            cache: 'no-store'
        });
        const data = await parseResponse(res);
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        console.error('Error al actualizar cliente desde el frontend:', error);
        return NextResponse.json(
            { error: 'No se pudo actualizar el cliente', detalles: error.message },
            { status: 500 }
        );
    }
}

export async function DELETE(request, { params }) {
    try {
        const { id } = await params;
        const res = await fetch(`${process.env.API_VENTAS}/clientes/${id}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            cache: 'no-store'
        });
        const data = await parseResponse(res);
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        console.error('Error al eliminar cliente desde el frontend:', error);
        return NextResponse.json(
            { error: 'No se pudo eliminar el cliente', detalles: error.message },
            { status: 500 }
        );
    }
}
