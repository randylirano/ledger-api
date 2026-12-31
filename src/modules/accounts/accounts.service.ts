import { Injectable } from '@nestjs/common';
import { ProblemCode, ProblemError } from '../../common/problem';
import { AccountsRepository } from './accounts.repository';
import { Account, CreateAccountInput } from './dto';

@Injectable()
export class AccountsService {
  constructor(private readonly accounts: AccountsRepository) {}

  create(input: CreateAccountInput): Promise<Account> {
    return this.accounts.create(input);
  }

  async get(id: string): Promise<Account> {
    const account = await this.accounts.findById(id);
    if (!account) throw new ProblemError(ProblemCode.NOT_FOUND, 404, `account ${id} not found`);
    return account;
  }
}
