import { HttpService } from '@nestjs/axios';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { EnvironmentService } from '../config/environment.service';
import { EnvEnum } from '../config/types/enviroment.enum';
import { UserInfoDto } from '../guards/dtos/user-info.dto';

@Injectable()
export class UserInfoGuard implements CanActivate {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: EnvironmentService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authorization = request.headers['authorization'];
    const endpoint = this.configService.get(EnvEnum.GET_USER_INFO_API_URL);

    if (!authorization) {
      return false;
    }

    const response = await firstValueFrom(
      this.httpService.get<UserInfoDto>(endpoint, {
        headers: { authorization },
      }),
    );

    request.userInfo = response.data;
    return true;
  }
}
