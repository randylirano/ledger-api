import { Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { InjectPool } from '../../db/pool';
import { Account, CreateAccountInput } from './dto';

interface AccountRow {
  id: string;
  name: string;
  currency: string;
  allow_negative: boolean;
  balance: string; // bigint arrives as a string from node-postgres
  created_at: Date;
}

const toAccount = (row: AccountRow): Account => ({ ...row, balance: BigInt(row.balance) });

@Injectable()
export class AccountsRepository {
  constructor(@InjectPool() private readonly pool: Pool) {}

  /** Creates the account and its balances row in one statement, so neither exists without the other. */
  async create(input: CreateAccountInput): Promise<Account> {
    const { rows } = await this.pool.query<AccountRow>(
      `WITH a AS (
         INSERT INTO accounts (name, currency, allow_negative)
         VALUES ($1, $2, $3)
         RETURNING id, name, currency, allow_negative, created_at
       ), b AS (
         INSERT INTO balances (account_id) SELECT id FROM a RETURNING balance
       )
       SELECT a.id, a.name, a.currency, a.allow_negative, b.balance, a.created_at
       FROM a, b`,
      [input.name, input.currency, input.allow_negative],
    );
    return toAccount(rows[0]!);
  }

  async findById(id: string): Promise<Account | undefined> {
    const { rows } = await this.pool.query<AccountRow>(
      `SELECT a.id, a.name, a.currency, a.allow_negative, b.balance, a.created_at
       FROM accounts a
       JOIN balances b ON b.account_id = a.id
       WHERE a.id = $1`,
      [id],
    );
    return rows[0] && toAccount(rows[0]);
  }
}
