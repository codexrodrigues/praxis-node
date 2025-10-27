import { Module } from '@nestjs/common';
import { PraxisNestStarterModule } from '@praxis/nest-starter';
import { EmployeesModule } from './employees/employees.module';
import { DepartmentsModule } from './departments/departments.module';
import { RolesModule } from './roles/roles.module';
import { DependentsModule } from './dependents/dependents.module';
import { PayrollModule } from './payroll/payroll.module';
import { PayrollEventsModule } from './payroll-events/payroll-events.module';
import { AddressesModule } from './addresses/addresses.module';
import { LeavesModule } from './leaves/leaves.module';
import { SalaryHistoryModule } from './salary-history/salary-history.module';
import { RoleHistoryModule } from './role-history/role-history.module';
import { DbBootstrapService } from './bootstrap/db-bootstrap.service';
import { HealthController } from './health.controller';
import { VersionController } from './version.controller';

@Module({
  imports: [
    PraxisNestStarterModule.forRoot({ strongEtag: true, schemasRoute: process.env.PRAXIS_SCHEMAS_ROUTE, apiPrefix: process.env.PRAXIS_API_PREFIX }),
    EmployeesModule,
    DepartmentsModule,
    RolesModule,
    DependentsModule,
    PayrollModule,
    PayrollEventsModule,
    AddressesModule,
    LeavesModule,
    SalaryHistoryModule,
    RoleHistoryModule,
  ],
  controllers: [HealthController, VersionController],
  providers: [DbBootstrapService],
})
export class AppModule {}
