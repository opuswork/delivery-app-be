import {
  Body,
  Controller,
  Get,
  Put,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthUser } from '../common/types/auth.types';
import { toUserResponse, UserResponseDto } from './dto/user-response.dto';
import { UpdatePhoneDto } from './dto/update-phone.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async me(@CurrentUser() auth: AuthUser): Promise<UserResponseDto> {
    const user = await this.usersService.findById(auth.id);
    // Token is valid but the account no longer exists.
    if (!user) throw new UnauthorizedException('인증이 필요합니다.');
    return toUserResponse(user);
  }

  /** The app asks once for the phone number, so the dashboard can show whose device this is. */
  @Put('me/phone')
  async setPhone(
    @CurrentUser() auth: AuthUser,
    @Body() dto: UpdatePhoneDto,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.findById(auth.id);
    if (!user) throw new UnauthorizedException('인증이 필요합니다.');
    return toUserResponse(await this.usersService.setPhone(auth.id, dto.phone));
  }
}
