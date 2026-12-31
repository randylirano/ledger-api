import { Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { InjectPool } from '../../db/pool';
import { Account, CreateAccountInput } from './dto';

@Injectable()
export class AccountsRepository {
  constructor(@InjectPool() private readonly pool: Pool) {}

  async create(input: CreateAccountInput): Promise<Account> {
    const { rows } = await this.pool.query<Account>(
      `INSERT INTO accounts (name, currency, allow_negative)
       VALUES ($1, $2, $3)
       RETURNING id, name, currency, allow_negative, created_at`,
      [input.name, input.currency, input.allow_negative],
    );
    return rows[0]!;
  }

  async findById(id: string): Promise<Account | undefined> {
    const { rows } = await this.pool.query<Account>(
      `SELECT id, name, currency, allow_negative, created_at
       FROM accounts
       WHERE id = $1`,
      [id],
    );
    return rows[0];
  }
}
