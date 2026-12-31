import axios from 'axios';
import { dashboardEndpoints } from '@/endpoints/api';

export const getVentaById = async (id) => {
    try {
        const response = await axios.get(`${dashboardEndpoints.orders}/${id}`);
        return response.data;
    } catch (error) {
        console.error('Error al obtener la venta por id:', error);
        return null;
    }
};
