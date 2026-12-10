import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiKeyGuard } from '../../common/api-key.guard';
import { ZodPipe } from '../../common/zod.pipe';
import { AccountsService } from './accounts.service';
import { AccountIdSchema, CreateAccountSchema } from './dto';
import type { Account, CreateAccountInput } from './dto';

@ApiTags('accounts')
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Post()
  @HttpCode(201)
  @UseGuards(ApiKeyGuard)
  @ApiBearerAuth()
  create(@Body(new ZodPipe(CreateAccountSchema)) body: CreateAccountInput): Promise<Account> {
    return this.accounts.create(body);
  }

  @Get(':id')
  get(@Param('id', new ZodPipe(AccountIdSchema)) id: string): Promise<Account> {
    return this.accounts.get(id);
  }
}
