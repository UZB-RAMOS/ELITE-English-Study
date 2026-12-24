import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/prisma/client';

export const createDb = (connectionString: string) =>
  new PrismaClient({ adapter: new PrismaPg({ connectionString }), transactionOptions: { maxWait: 10_000, timeout: 15_000 } });
export type Db = ReturnType<typeof createDb>;
export type Tx = Prisma.TransactionClient;
