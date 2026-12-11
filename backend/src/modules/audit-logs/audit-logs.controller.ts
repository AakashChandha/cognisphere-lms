import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { AppRole } from '../../common/constants/roles.constant';
import { PaginatedResult } from '../../common/interfaces/paginated-result.interface';
import { QueryAuditLogDto } from './dto/query-audit-log.dto';
import { AuditLogResponseDto } from './dto/audit-log-response.dto';
import { ApiPaginatedResponse } from '../../common/decorators/api-paginated-response.decorator';
import { AuditLogService } from './audit-log.service';

@ApiTags('Master - Audit Logs')
@ApiBearerAuth('access-token')
@Roles(AppRole.MASTER)
@Controller('master/auditlogs')
export class AuditLogsController {
  constructor(private readonly auditLog: AuditLogService) {}

  @Get()
  @ApiOperation({ summary: 'List system audit logs (Master only)' })
  @ApiPaginatedResponse(AuditLogResponseDto)
  findAll(@Query() query: QueryAuditLogDto): Promise<PaginatedResult<AuditLogResponseDto>> {
    return this.auditLog.findAll(query);
  }
}
