import { Module } from "@nestjs/common";
import { AuditController } from "./audit.controller.ts";
import { Audit, AuditInterceptor } from "./audit.ts";

@Module({ controllers: [AuditController], providers: [Audit, AuditInterceptor], exports: [Audit, AuditInterceptor] })
export class AuditModule {}
