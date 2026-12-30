import { Module } from '@nestjs/common';
import { AdminAttachmentsController } from './attachments/attachments.controller';
import { AccountsController } from './accounts/accounts.controller';
import { AgentsController } from './agents/agents.controller';
import { AdminAuthGuard } from './auth/admin-auth.guard';
import { AuthController } from './auth/auth.controller';
import { CaseTypesController } from './case-types/case-types.controller';
import { ClientsController } from './clients/clients.controller';
import { DashboardController } from './dashboard/dashboard.controller';
import { LawyersController } from './lawyers/lawyers.controller';
import { LeadsController } from './leads/leads.controller';
import { ModelsController } from './models/models.controller';

@Module({
  controllers: [
    AuthController,
    AccountsController,
    CaseTypesController,
    ModelsController,
    AgentsController,
    LawyersController,
    LeadsController,
    AdminAttachmentsController,
    ClientsController,
    DashboardController,
  ],
  providers: [AdminAuthGuard],
})
export class AdminModule {}
