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
  customerId: number,
  templateId: number,
  quantity: number,
  maxLeadTime: number
) => {
  return axiosClient.post('/orders/place', null, {
    params: {
      customerId,
      templateId,
      quantity,
      maxLeadTime,
    },
  });
};