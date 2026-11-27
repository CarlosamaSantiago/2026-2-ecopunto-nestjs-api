import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator.js';
import { GetUser } from '../auth/decorators/get-user.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';
import { User } from '../users/entities/user.entity.js';
import { ValidRoles } from '../users/enums/valid-roles.enum.js';
import { CreateRewardDto, UpdateRewardDto } from './dto/reward.dto.js';
import { EcoPointsService } from './eco-points.service.js';
import { RewardsService } from './rewards.service.js';

/** 👤 Dueña: María José — "Mis recompensas" */
@ApiTags('Rewards')
@Controller('rewards')
export class RewardsController {
  constructor(
    private readonly rewardsService: RewardsService,
    private readonly ecoPointsService: EcoPointsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Catálogo de cupones (público)' })
  findAll() {
    return this.rewardsService.findAll();
  }

  @Get('me')
  @Auth()
  @ApiOperation({ summary: 'Mis EcoPuntos, nivel e impacto' })
  getSummary(@GetUser() user: User) {
    return this.rewardsService.getSummary(user);
  }

  @Get('me/transactions')
  @Auth()
  @ApiOperation({ summary: 'Historial de EcoPuntos' })
  findTransactions(@GetUser() user: User, @Query() pagination: PaginationDto) {
    return this.ecoPointsService.findTransactions(user, pagination);
  }

  @Get('me/redemptions')
  @Auth()
  @ApiOperation({ summary: 'Mis cupones canjeados' })
  findMyRedemptions(@GetUser() user: User) {
    return this.rewardsService.findMyRedemptions(user);
  }

  @Post(':id/redeem')
  @Auth()
  @ApiOperation({ summary: 'Canjear cupón' })
  redeem(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: User) {
    return this.rewardsService.redeem(id, user);
  }

  @Post()
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Crear cupón' })
  create(@Body() dto: CreateRewardDto) {
    return this.rewardsService.create(dto);
  }

  @Patch(':id')
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Editar cupón' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRewardDto) {
    return this.rewardsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Auth(ValidRoles.admin)
  @ApiOperation({ summary: '[admin] Desactivar cupón' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.rewardsService.remove(id);
  }
}
