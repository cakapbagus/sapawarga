import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core'
import { rt, rw } from './rw-rt'

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: text('username').notNull().unique(), // login identifier
  email: text('email').unique(),                  // optional contact email
  passwordHash: text('password_hash').notNull(),
  nama: text('nama').notNull(),
  wargaId: uuid('warga_id'), // FK to warga — set after warga table
  status: text('status', { enum: ['active', 'inactive'] }).default('active').notNull(),
  lastLogin: timestamp('last_login'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const role = pgTable('role', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  nama: text('nama', {
    enum: ['warga', 'ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'admin'],
  }).notNull(),
  rtId: uuid('rt_id').references(() => rt.id, { onDelete: 'set null' }),
  rwId: uuid('rw_id').references(() => rw.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const userRoleHistory = pgTable('user_role_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  oldRole: text('old_role'),
  newRole: text('new_role').notNull(),
  changedBy: uuid('changed_by').references(() => users.id),
  changedAt: timestamp('changed_at').defaultNow().notNull(),
})

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Role = typeof role.$inferSelect
export type NewRole = typeof role.$inferInsert
