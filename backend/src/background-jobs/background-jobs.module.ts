import { Global, Module } from '@nestjs/common';
import { BackgroundJobsService } from './background-jobs.service';
import { AuthModule } from '../auth/auth.module';
import { JobPolicy } from './job-policy';
import { AutomationModule } from '../automation/automation.module';

@Global()
@Module({ imports: [AuthModule, AutomationModule], providers: [BackgroundJobsService, JobPolicy], exports: [BackgroundJobsService] })
export class BackgroundJobsModule {}
