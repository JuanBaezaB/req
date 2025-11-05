import { InvocationType, InvokeCommandOutput } from '@aws-sdk/client-lambda';
import { Test, TestingModule } from '@nestjs/testing';
import { LambdaService } from './lambda.service';

const mockLambdaClient = {
  send: jest.fn(),
};

describe('LambdaService', () => {
  let service: LambdaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LambdaService,
        { provide: 'LAMBDA_CLIENT', useValue: mockLambdaClient },
      ],
    }).compile();
    service = module.get<LambdaService>(LambdaService);
    jest.clearAllMocks();
  });

  it('debe ser definido', () => {
    expect(service).toBeDefined();
  });

  describe('invokeLambda', () => {
    it('debe invocar la lambda con RequestResponse y retornar el payload parseado', async () => {
      const functionName = 'test-function';
      const payload = { key: 'value' };
      const expectedResponse = { success: true, data: 'lambda-result' };

      const mockResponseString = JSON.stringify(expectedResponse);
      const mockPayloadAdapter = {
        transformToString: jest.fn().mockReturnValue(mockResponseString),
      };

      const mockInvokeOutput: Partial<InvokeCommandOutput> = {
        Payload:
          mockPayloadAdapter as unknown as InvokeCommandOutput['Payload'],
        StatusCode: 200,
      };

      mockLambdaClient.send.mockResolvedValue(mockInvokeOutput);

      const result = await service.invokeLambda(functionName, payload);

      expect(result).toEqual(expectedResponse);
      expect(mockLambdaClient.send).toHaveBeenCalledTimes(1);
      expect(mockPayloadAdapter.transformToString).toHaveBeenCalledTimes(1);
    });

    it('debe invocar la lambda con tipo Event y no retornar nada (undefined)', async () => {
      const mockInvokeOutput: Partial<InvokeCommandOutput> = {
        StatusCode: 202,
      };
      mockLambdaClient.send.mockResolvedValue(mockInvokeOutput);
      const result = await service.invokeLambda(
        'event-function',
        { event: 'fire' },
        InvocationType.Event,
      );
      expect(result).toBeUndefined();
      expect(mockLambdaClient.send).toHaveBeenCalledTimes(1);
    });

    it('debe retornar undefined si es RequestResponse pero no viene payload', async () => {
      const mockInvokeOutput: Partial<InvokeCommandOutput> = {
        StatusCode: 200,
        Payload: undefined,
      };
      mockLambdaClient.send.mockResolvedValue(mockInvokeOutput);
      const result = await service.invokeLambda(
        'test-function',
        { key: 'value' },
        InvocationType.RequestResponse,
      );
      expect(result).toBeUndefined();
    });
  });
});
