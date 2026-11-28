// One module per backend feature. To add one: create api/<feature>.ts with its calls, add its types to
// types.ts, export it here.
export { ApiError, serverUrl, setServerUrl } from './client';
export { glyco, type ConnectOptions } from './glyco';
export { meals } from './meals';
export { chat } from './chat';
export { doctor } from './doctor';
export { products, type ScannedProduct, type ProductColor } from './products';
export type * from './types';
