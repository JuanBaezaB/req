import { Request } from 'express';
import { UserInfoDto } from '../dtos/user-info.dto';

export interface RequestWithUserInfo extends Request {
  userInfo: UserInfoDto;
}
