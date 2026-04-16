import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'

const url = process.env.DATABASE_URL ?? 'postgresql://user:pass@ep-placeholder-123456.us-east-2.aws.neon.tech/neondb?sslmode=require'
const sql = neon(url)

export const db = drizzle(sql, { schema })

export * from './schema'
