import { pgTable, uuid, text, timestamp, boolean, json, unique, index } from 'drizzle-orm/pg-core'
import { users } from './user'
import { rt } from './rw-rt'

export const poll = pgTable('poll', {
  id: uuid('id').defaultRandom().primaryKey(),
  pengurusId: uuid('pengurus_id').references(() => users.id).notNull(),
  pertanyaan: text('pertanyaan').notNull(),
  tipe: text('tipe', { enum: ['single_choice', 'multiple_choice'] }).notNull(),
  opsi: json('opsi').$type<string[]>().notNull(),
  rtId: uuid('rt_id')
    .references(() => rt.id, { onDelete: 'cascade' })
    .notNull(),
  startAt: timestamp('start_at').notNull(),
  endAt: timestamp('end_at').notNull(),
  isPrivateResult: boolean('is_private_result').default(false).notNull(),
  isDeleted: boolean('is_deleted').default(false).notNull(), // soft delete
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const pollVote = pgTable(
  'poll_vote',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pollId: uuid('poll_id')
      .references(() => poll.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    jawaban: json('jawaban').$type<string[]>().notNull(), // single or multiple
    votedAt: timestamp('voted_at').defaultNow().notNull(),
  },
  (table) => [
    unique('uq_poll_vote_user').on(table.pollId, table.userId),
    index('idx_poll_vote_poll').on(table.pollId),
  ]
)

export type Poll = typeof poll.$inferSelect
export type NewPoll = typeof poll.$inferInsert
export type PollVote = typeof pollVote.$inferSelect
export type NewPollVote = typeof pollVote.$inferInsert
