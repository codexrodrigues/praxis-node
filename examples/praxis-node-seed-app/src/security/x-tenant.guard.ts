import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class XTenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const req = context.switchToHttp().getRequest<any>();
    const tenant = (req?.headers?.['x-tenant'] as string) || '';
    if (!tenant) {
      throw new UnauthorizedException('X-Tenant header is required');
    }
    return true;
  }
}

