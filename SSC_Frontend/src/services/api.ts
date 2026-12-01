import axiosClient from '../api/axiosClient';

export const getAvailableProducts = () => {
  return axiosClient.get('/products');
};

export const getOptimalSupplier = (
  templateId: number,
  quantity: number,
  maxLeadTime: number
) => {
  return axiosClient.get('/suppliers/optimal', {
    params: {
      templateId,
      requiredQuantity: quantity,
      maxLeadTime,
    },
  });
};

export const placeOrder = (
  templateId: number,
  quantity: number,
  maxLeadTime: number
) => {
  return axiosClient.post('/orders/place', null, {
    params: {
      templateId,
      quantity,
      maxLeadTime,
    },
  });
};

export const getMyOrders = () => {
  return axiosClient.get('/orders/my-orders');
};