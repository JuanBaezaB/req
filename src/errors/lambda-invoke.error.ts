export class LambdaInvokeError extends Error {
  public readonly payload: unknown;

  constructor(lambdaName: string, payload: unknown) {
    super(`El Lambda ${lambdaName} falló al procesar la petición`);
    this.name = 'LambdaInvokeError';
    this.payload = payload;

    Object.setPrototypeOf(this, new.target.prototype);
    Object.defineProperty(this, 'message', { enumerable: true });
    Object.defineProperty(this, 'stack', { enumerable: true });
    Object.defineProperty(this, 'payload', { enumerable: true });
  }
}
