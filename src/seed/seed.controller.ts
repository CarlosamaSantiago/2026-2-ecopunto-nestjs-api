import { Controller, ForbiddenException, HttpCode, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SeedService } from './seed.service.js';

@ApiTags('Seed')
@Controller('seed')
export class SeedController {
  constructor(
    private readonly seedService: SeedService,
    private readonly config: ConfigService,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary:
      '⚠️ Borra la BD y carga datos iniciales (requiere SEED_ENABLED=true)',
  })
  run() {
    if (this.config.get('SEED_ENABLED') !== 'true') {
      throw new ForbiddenException('Seed deshabilitado (SEED_ENABLED != true)');
    }
    return this.seedService.run();
  }
}
