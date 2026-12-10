import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Application } from 'express';
import { Logger } from 'nestjs-pino';
import { bigintReplacer } from './common/json';
import { ProblemFilter } from './common/problem';

/** Shared by main.ts and the integration tests so both run the same app. */
export function configureApp(app: INestApplication): INestApplication {
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.useGlobalFilters(new ProblemFilter());
  const express = app.getHttpAdapter().getInstance() as Application;
  express.set('json replacer', bigintReplacer);

  const config = new DocumentBuilder()
    .setTitle('Ledger API')
    .setDescription('Double-entry ledger with provable correctness under concurrency')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));

  return app;
}
