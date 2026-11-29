import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { EcoPointTransaction } from './entities/eco-point-transaction.entity.js';
import { Redemption } from './entities/redemption.entity.js';
import { Reward } from './entities/reward.entity.js';
import { EcoPointsService } from './eco-points.service.js';
import { RewardsController } from './rewards.controller.js';
import { RewardsService } from './rewards.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Reward, Redemption, EcoPointTransaction]),
    AuthModule,
    NotificationsModule,
  ],
  controllers: [RewardsController],
  providers: [RewardsService, EcoPointsService],
  exports: [RewardsService, EcoPointsService, TypeOrmModule],
})
export class RewardsModule {}
