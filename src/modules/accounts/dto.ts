import { z } from 'zod';

export const CreateAccountSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  currency: z.string().regex(/^[A-Z]{3}$/, 'must be a 3-letter uppercase ISO 4217 code'),
  allow_negative: z.boolean().default(false),
});
export type CreateAccountInput = z.infer<typeof CreateAccountSchema>;

export const AccountIdSchema = z.uuid();

/** API shape of an account. balance is bigint minor units; serialized as an exact JSON number. */
export interface Account {
  id: string;
  name: string;
  currency: string;
  allow_negative: boolean;
  balance: bigint;
  created_at: Date;
}
