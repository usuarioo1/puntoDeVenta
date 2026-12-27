import { NextResponse } from 'next/server';

async function authHeader(request) {
    return request.headers.get('authorization') || '';
}

const urlBackend = () => `${process.env.API_VENTAS}/clientes`;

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

export async function GET(request) {
    try {
        const res = await fetch(urlBackend(), {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': await authHeader(request)
            },
            cache: 'no-store'
        });
        const data = await parseResponse(res);
        return NextResponse.json(data, { status: res.status });
    } catch (error) {
        console.error('Error al obtener clientes desde el frontend:', error);
        return NextResponse.json(
            { error: 'No se pudieron cargar los clientes', detalles: error.message },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const res = await fetch(urlBackend(), {
            method: 'POST',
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
        console.error('Error al crear cliente desde el frontend:', error);
        return NextResponse.json(
            { error: 'No se pudo crear el cliente', detalles: error.message },
            { status: 500 }
        );
    }
}
