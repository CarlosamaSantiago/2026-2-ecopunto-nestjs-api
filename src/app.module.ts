import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AddressesModule } from './addresses/addresses.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CollectionPointsModule } from './collection-points/collection-points.module.js';
import { typeOrmConfigFactory } from './config/database.config.js';
import { validateEnv } from './config/env.validation.js';
import { HealthController } from './health/health.controller.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PickupsModule } from './pickups/pickups.module.js';
import { RewardsModule } from './rewards/rewards.module.js';
import { SeedModule } from './seed/seed.module.js';
import { UsersModule } from './users/users.module.js';
import { WasteCategoriesModule } from './waste-categories/waste-categories.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // .env.test se usa al correr los e2e (NODE_ENV=test)
      envFilePath:
        process.env.NODE_ENV === 'test' ? ['.env.test', '.env'] : ['.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: typeOrmConfigFactory,
    }),
    // Rate limit global: 100 requests por minuto por IP.
    // En los e2e (NODE_ENV=test) se apaga: todas las suites suman cientos de requests.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
      skipIf: () => process.env.NODE_ENV === 'test',
    }),

    AuthModule,
    UsersModule,
    WasteCategoriesModule,
    CollectionPointsModule,
    AddressesModule,
    PickupsModule,
    RewardsModule,
    NotificationsModule,
    SeedModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
