import { Module } from '@nestjs/common';
import { AutomationController } from './automation.controller';
import { AutomationService } from './automation.service';
import { AuthModule } from '../auth/auth.module';

@Module({ imports:[AuthModule], controllers:[AutomationController], providers:[AutomationService], exports:[AutomationService] })
export class AutomationModule {}
