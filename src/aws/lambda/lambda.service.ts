import {
  InvocationType,
  InvokeCommand,
  InvokeCommandOutput,
  LambdaClient,
} from '@aws-sdk/client-lambda';
import { Inject, Injectable } from '@nestjs/common';
import { LambdaInvokeError } from 'src/errors/lambda-invoke.error';

@Injectable()
export class LambdaService {
  constructor(
    @Inject('LAMBDA_CLIENT') private readonly lambdaClient: LambdaClient,
  ) {}

  async invokeLambda<Input, Output>(
    functionName: string,
    payload: Input,
    invocationType: InvocationType = InvocationType.RequestResponse,
  ): Promise<Output> {
    const command = new InvokeCommand({
      FunctionName: functionName,
      Payload: Buffer.from(JSON.stringify(payload)),
      InvocationType: invocationType,
    });
    const response: InvokeCommandOutput = await this.lambdaClient.send(command);

    if (invocationType === InvocationType.Event) {
      return;
    }

    if (response.FunctionError) {
      const errorPayload = JSON.parse(response.Payload.transformToString());
      throw new LambdaInvokeError(functionName, errorPayload);
    }

    if (!response.Payload) {
      return undefined;
    }

    return JSON.parse(response.Payload.transformToString()) as Output;
  }
}
