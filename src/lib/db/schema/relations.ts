import { relations } from 'drizzle-orm'
import { rw, rt } from './rw-rt'
import { users, role } from './user'
import { warga, keluarga, anggotaKeluarga } from './warga'
import { iuran, iuranHistory, unregisteredWargaTemplate, unregisteredWargaTemplateHistory } from './iuran'
import { surat, suratHistory } from './surat'
import { forumThread, forumComment, threadStatusHistory } from './forum'
import { pengumuman } from './pengumuman'
import { poll, pollVote } from './poll'

// ─── RW / RT ─────────────────────────────────────────────────────────────────

export const rwRelations = relations(rw, ({ many }) => ({
  rts: many(rt),
  pengumumans: many(pengumuman),
}))

export const rtRelations = relations(rt, ({ one, many }) => ({
  rw: one(rw, { fields: [rt.rwId], references: [rw.id] }),
  wargas: many(warga),
  iurans: many(iuran),
  polls: many(poll),
  forumThreads: many(forumThread),
  pengumumans: many(pengumuman),
}))

// ─── USERS / ROLES ───────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ one, many }) => ({
  roles: many(role),
  warga: one(warga, { fields: [users.wargaId], references: [warga.id] }),
  suratApproved: many(surat, { relationName: 'approver' }),
  pengumumanCreated: many(pengumuman, { relationName: 'pengurus' }),
  pollCreated: many(poll, { relationName: 'pengurus' }),
  iuranRecorded: many(iuran, { relationName: 'pencatat' }),
  forumThreads: many(forumThread),
  forumComments: many(forumComment),
}))

export const roleRelations = relations(role, ({ one }) => ({
  user: one(users, { fields: [role.userId], references: [users.id] }),
  rt: one(rt, { fields: [role.rtId], references: [rt.id] }),
  rw: one(rw, { fields: [role.rwId], references: [rw.id] }),
}))

// ─── WARGA ───────────────────────────────────────────────────────────────────

export const wargaRelations = relations(warga, ({ one, many }) => ({
  rt: one(rt, { fields: [warga.rtId], references: [rt.id] }),
  rw: one(rw, { fields: [warga.rwId], references: [rw.id] }),
  user: one(users, { fields: [warga.id], references: [users.wargaId] }),
  iurans: many(iuran),
  surats: many(surat),
  forumThreads: many(forumThread),
}))

export const keluargaRelations = relations(keluarga, ({ one, many }) => ({
  kepalaKeluarga: one(warga, { fields: [keluarga.kepalaKeluargaId], references: [warga.id] }),
  anggota: many(anggotaKeluarga),
}))

export const anggotaKeluargaRelations = relations(anggotaKeluarga, ({ one }) => ({
  keluarga: one(keluarga, { fields: [anggotaKeluarga.keluargaId], references: [keluarga.id] }),
}))

// ─── IURAN ───────────────────────────────────────────────────────────────────

export const iuranRelations = relations(iuran, ({ one, many }) => ({
  warga: one(warga, { fields: [iuran.wargaId], references: [warga.id] }),
  rt: one(rt, { fields: [iuran.rtId], references: [rt.id] }),
  pencatat: one(users, {
    fields: [iuran.pencatatUser],
    references: [users.id],
    relationName: 'pencatat',
  }),
  unregisteredTemplate: one(unregisteredWargaTemplate, {
    fields: [iuran.unregisteredTemplateId],
    references: [unregisteredWargaTemplate.id],
  }),
  histories: many(iuranHistory),
}))

export const iuranHistoryRelations = relations(iuranHistory, ({ one }) => ({
  iuran: one(iuran, { fields: [iuranHistory.iuranId], references: [iuran.id] }),
  changedBy: one(users, { fields: [iuranHistory.changedBy], references: [users.id] }),
}))

export const unregisteredWargaTemplateRelations = relations(
  unregisteredWargaTemplate,
  ({ one, many }) => ({
    rt: one(rt, { fields: [unregisteredWargaTemplate.rtId], references: [rt.id] }),
    createdByUser: one(users, {
      fields: [unregisteredWargaTemplate.createdBy],
      references: [users.id],
    }),
    iurans: many(iuran),
    histories: many(unregisteredWargaTemplateHistory),
  })
)

export const unregisteredWargaTemplateHistoryRelations = relations(
  unregisteredWargaTemplateHistory,
  ({ one }) => ({
    template: one(unregisteredWargaTemplate, {
      fields: [unregisteredWargaTemplateHistory.templateId],
      references: [unregisteredWargaTemplate.id],
    }),
    changedBy: one(users, {
      fields: [unregisteredWargaTemplateHistory.changedBy],
      references: [users.id],
    }),
  })
)

// ─── SURAT ───────────────────────────────────────────────────────────────────

export const suratRelations = relations(surat, ({ one, many }) => ({
  warga: one(warga, { fields: [surat.wargaId], references: [warga.id] }),
  rt: one(rt, { fields: [surat.rtId], references: [rt.id] }),
  rw: one(rw, { fields: [surat.rwId], references: [rw.id] }),
  approver: one(users, {
    fields: [surat.approvedBy],
    references: [users.id],
    relationName: 'approver',
  }),
  suratHistory: many(suratHistory),
}))

export const suratHistoryRelations = relations(suratHistory, ({ one }) => ({
  surat: one(surat, { fields: [suratHistory.suratId], references: [surat.id] }),
  changedBy: one(users, { fields: [suratHistory.changedBy], references: [users.id] }),
}))

// ─── FORUM ───────────────────────────────────────────────────────────────────

export const forumThreadRelations = relations(forumThread, ({ one, many }) => ({
  user: one(users, { fields: [forumThread.userId], references: [users.id] }),
  rt: one(rt, { fields: [forumThread.rtId], references: [rt.id] }),
  forumComments: many(forumComment),
  statusHistories: many(threadStatusHistory),
}))

export const forumCommentRelations = relations(forumComment, ({ one }) => ({
  thread: one(forumThread, { fields: [forumComment.threadId], references: [forumThread.id] }),
  user: one(users, { fields: [forumComment.userId], references: [users.id] }),
}))

export const threadStatusHistoryRelations = relations(threadStatusHistory, ({ one }) => ({
  thread: one(forumThread, {
    fields: [threadStatusHistory.threadId],
    references: [forumThread.id],
  }),
  changedBy: one(users, { fields: [threadStatusHistory.changedBy], references: [users.id] }),
}))

// ─── PENGUMUMAN ───────────────────────────────────────────────────────────────

export const pengumumanRelations = relations(pengumuman, ({ one }) => ({
  pengurus: one(users, {
    fields: [pengumuman.pengurusId],
    references: [users.id],
    relationName: 'pengurus',
  }),
  rt: one(rt, { fields: [pengumuman.rtId], references: [rt.id] }),
  rw: one(rw, { fields: [pengumuman.rwId], references: [rw.id] }),
}))

// ─── POLL ────────────────────────────────────────────────────────────────────

export const pollRelations = relations(poll, ({ one, many }) => ({
  pengurus: one(users, {
    fields: [poll.pengurusId],
    references: [users.id],
    relationName: 'pengurus',
  }),
  rt: one(rt, { fields: [poll.rtId], references: [rt.id] }),
  pollVotes: many(pollVote),
}))

export const pollVoteRelations = relations(pollVote, ({ one }) => ({
  poll: one(poll, { fields: [pollVote.pollId], references: [poll.id] }),
  user: one(users, { fields: [pollVote.userId], references: [users.id] }),
}))
