import "server-only";
import { desc, eq, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { getDb } from "./client";
import {
  adminAudit,
  dailyActivity,
  lessonTaskProgress,
  problemProgress,
  siteSettings,
  submissions,
  userBadges,
  users,
} from "./schema";

/** Everything the admin dashboard reads or changes. Only the admin API routes call these. */

async function rows<T>(query: SQL): Promise<T[]> {
  const r = (await getDb().execute(query)) as unknown as { rows?: T[] } | T[];
  return Array.isArray(r) ? r : (r.rows ?? []);
}

const num = (v: unknown) => Number(v ?? 0);

// ---------- overview ----------

export interface Overview {
  users: { saved: number; new7: number; active1: number; active7: number; active30: number };
  submissions: { total: number; last24h: number; last7d: number; pass7d: number };
  solves: number;
  tasksPassed: number;
  daily: { day: string; submissions: number; passes: number; newUsers: number }[];
  verdicts: { verdict: string; count: number }[];
  mostTried: { slug: string; submissions: number; passes: number; people: number }[];
  hardest: { slug: string; submissions: number; passes: number; people: number }[];
}

export async function overview(): Promise<Overview> {
  const [u] = await rows<Record<string, unknown>>(sql`
    select count(*)::int as saved,
      count(*) filter (where created_at > now() - interval '7 days')::int as new7,
      count(*) filter (where last_seen_at > now() - interval '1 day')::int as active1,
      count(*) filter (where last_seen_at > now() - interval '7 days')::int as active7,
      count(*) filter (where last_seen_at > now() - interval '30 days')::int as active30
    from users`);
  const [s] = await rows<Record<string, unknown>>(sql`
    select count(*)::int as total,
      count(*) filter (where created_at > now() - interval '1 day')::int as last24h,
      count(*) filter (where created_at > now() - interval '7 days')::int as last7d,
      count(*) filter (where created_at > now() - interval '7 days' and pass)::int as pass7d
    from submissions`);
  const [solves] = await rows<{ n: number }>(
    sql`select count(*)::int as n from problem_progress where solved`,
  );
  const [tasks] = await rows<{ n: number }>(
    sql`select count(*)::int as n from lesson_task_progress`,
  );
  const daily = await rows<Record<string, unknown>>(sql`
    select to_char(d, 'YYYY-MM-DD') as day,
      (select count(*) from submissions where created_at::date = d)::int as submissions,
      (select count(*) from submissions where created_at::date = d and pass)::int as passes,
      (select count(*) from users where created_at::date = d)::int as new_users
    from generate_series(current_date - 29, current_date, interval '1 day') as d
    order by d`);
  const verdicts = await rows<{ verdict: string; count: number }>(sql`
    select verdict, count(*)::int as count from submissions
    where created_at > now() - interval '30 days' group by verdict order by count desc`);
  const perProblem = sql`
    select slug, count(*)::int as submissions, count(*) filter (where pass)::int as passes,
      count(distinct user_id)::int as people
    from submissions where kind = 'problem' group by slug`;
  const mostTried = await rows<Overview["mostTried"][number]>(
    sql`select * from (${perProblem}) t order by submissions desc limit 8`,
  );
  const hardest = await rows<Overview["hardest"][number]>(
    sql`select * from (${perProblem}) t where submissions >= 5
        order by passes::float / submissions asc, submissions desc limit 8`,
  );
  return {
    users: {
      saved: num(u?.saved),
      new7: num(u?.new7),
      active1: num(u?.active1),
      active7: num(u?.active7),
      active30: num(u?.active30),
    },
    submissions: {
      total: num(s?.total),
      last24h: num(s?.last24h),
      last7d: num(s?.last7d),
      pass7d: num(s?.pass7d),
    },
    solves: solves?.n ?? 0,
    tasksPassed: tasks?.n ?? 0,
    daily: daily.map((d) => ({
      day: String(d.day),
      submissions: num(d.submissions),
      passes: num(d.passes),
      newUsers: num(d.new_users),
    })),
    verdicts,
    mostTried,
    hardest,
  };
}

// ---------- users ----------

export interface UserRow {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  solved: number;
  tasks: number;
  submissions: number;
  badges: number;
}

const userCounts = sql`
  select u.id, u.created_at, u.last_seen_at,
    (select count(*) from problem_progress p where p.user_id = u.id and p.solved)::int as solved,
    (select count(*) from lesson_task_progress l where l.user_id = u.id)::int as tasks,
    (select count(*) from submissions s where s.user_id = u.id)::int as submissions,
    (select count(*) from user_badges b where b.user_id = u.id)::int as badges
  from users u`;

const toUserRow = (r: Record<string, unknown>): UserRow => ({
  id: String(r.id),
  createdAt: new Date(String(r.created_at)).toISOString(),
  lastSeenAt: new Date(String(r.last_seen_at)).toISOString(),
  solved: num(r.solved),
  tasks: num(r.tasks),
  submissions: num(r.submissions),
  badges: num(r.badges),
});

/** A page of the people who have saved something, most recently seen first, or just these ids. */
export async function listUsers(opts: {
  limit: number;
  offset: number;
  ids?: string[];
}): Promise<{ rows: UserRow[]; total: number }> {
  const filter = opts.ids
    ? opts.ids.length
      ? sql`where t.id in (${sql.join(
          opts.ids.map((i) => sql`${i}`),
          sql`, `,
        )})`
      : sql`where false`
    : sql``;
  const page = await rows<Record<string, unknown>>(
    sql`select t.* from (${userCounts}) t ${filter} order by t.last_seen_at desc limit ${opts.limit} offset ${opts.offset}`,
  );
  const [t] = await rows<{ n: number }>(
    sql`select count(*)::int as n from (${userCounts}) t ${filter}`,
  );
  return { rows: page.map(toUserRow), total: t?.n ?? 0 };
}

export interface UserDetail {
  user: UserRow;
  problems: {
    slug: string;
    solved: boolean;
    solvedAt: string | null;
    attempts: number;
    hintsUsed: number;
    updatedAt: string;
  }[];
  lessonTasks: { lesson: string; task: number; completedAt: string }[];
  activity: { day: string; attempts: number; solves: number; tasks: number }[];
  badges: { id: string; earnedAt: string }[];
  submissions: AdminSubmission[];
}

export async function userDetail(id: string): Promise<UserDetail | null> {
  const [u] = await rows<Record<string, unknown>>(
    sql`select t.* from (${userCounts}) t where t.id = ${id}`,
  );
  if (!u) return null;
  const db = getDb();
  const [problems, lessonTasks, activity, badges] = await Promise.all([
    db.select().from(problemProgress).where(eq(problemProgress.userId, id)),
    db.select().from(lessonTaskProgress).where(eq(lessonTaskProgress.userId, id)),
    db
      .select()
      .from(dailyActivity)
      .where(eq(dailyActivity.userId, id))
      .orderBy(desc(dailyActivity.day))
      .limit(60),
    db.select().from(userBadges).where(eq(userBadges.userId, id)),
  ]);
  const subs = await listSubmissions({ userId: id, limit: 50 });
  return {
    user: toUserRow(u),
    problems: problems.map((p) => ({
      slug: p.problemSlug,
      solved: p.solved,
      solvedAt: p.solvedAt?.toISOString() ?? null,
      attempts: p.attempts,
      hintsUsed: p.hintsUsed,
      updatedAt: p.updatedAt.toISOString(),
    })),
    lessonTasks: lessonTasks.map((l) => ({
      lesson: l.lessonSlug,
      task: l.taskIndex,
      completedAt: l.completedAt.toISOString(),
    })),
    activity: activity.map((a) => ({
      day: a.day,
      attempts: a.attempts,
      solves: a.solves,
      tasks: a.tasks,
    })),
    badges: badges.map((b) => ({ id: b.badgeId, earnedAt: b.earnedAt.toISOString() })),
    submissions: subs,
  };
}

/** Wipe a person's progress, activity, submissions and badges, but keep them as a user. */
export async function resetUser(id: string): Promise<void> {
  const db = getDb();
  const steps: BatchItem<"pg">[] = [
    db.delete(problemProgress).where(eq(problemProgress.userId, id)),
    db.delete(lessonTaskProgress).where(eq(lessonTaskProgress.userId, id)),
    db.delete(dailyActivity).where(eq(dailyActivity.userId, id)),
    db.delete(submissions).where(eq(submissions.userId, id)),
    db.delete(userBadges).where(eq(userBadges.userId, id)),
  ];
  await db.batch(steps as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
}

/** Delete everything held about a person here (their rows go with the user row). */
export async function deleteUserData(id: string): Promise<void> {
  await getDb().delete(users).where(eq(users.id, id));
}

export async function grantBadge(id: string, badgeId: string): Promise<void> {
  await getDb().insert(users).values({ id }).onConflictDoNothing();
  await getDb().insert(userBadges).values({ userId: id, badgeId }).onConflictDoNothing();
}

export async function revokeBadge(id: string, badgeId: string): Promise<void> {
  await getDb()
    .delete(userBadges)
    .where(sql`${userBadges.userId} = ${id} and ${userBadges.badgeId} = ${badgeId}`);
}

// ---------- submissions ----------

export interface AdminSubmission {
  id: number;
  userId: string;
  kind: "problem" | "lesson";
  slug: string;
  task: number | null;
  query: string;
  pass: boolean;
  verdict: string;
  createdAt: string;
}

export async function listSubmissions(f: {
  userId?: string;
  slug?: string;
  pass?: boolean;
  before?: number;
  limit: number;
}): Promise<AdminSubmission[]> {
  const conds: SQL[] = [];
  if (f.userId) conds.push(sql`user_id = ${f.userId}`);
  if (f.slug) conds.push(sql`slug = ${f.slug}`);
  if (f.pass !== undefined) conds.push(sql`pass = ${f.pass}`);
  if (f.before) conds.push(sql`id < ${f.before}`);
  const where = conds.length ? sql`where ${sql.join(conds, sql` and `)}` : sql``;
  const r = await rows<Record<string, unknown>>(
    sql`select id, user_id, kind, slug, task, query, pass, verdict, created_at from submissions ${where}
        order by id desc limit ${f.limit}`,
  );
  return r.map((x) => ({
    id: num(x.id),
    userId: String(x.user_id),
    kind: x.kind as "problem" | "lesson",
    slug: String(x.slug),
    task: x.task === null ? null : num(x.task),
    query: String(x.query),
    pass: Boolean(x.pass),
    verdict: String(x.verdict),
    createdAt: new Date(String(x.created_at)).toISOString(),
  }));
}

export async function deleteSubmission(id: number): Promise<void> {
  await getDb().delete(submissions).where(eq(submissions.id, id));
}

// ---------- content analytics ----------

export interface ProblemStat {
  slug: string;
  submissions: number;
  passes: number;
  people: number;
  solvers: number;
  avgAttempts: number;
  avgHints: number;
}

export async function problemStats(): Promise<ProblemStat[]> {
  const r = await rows<Record<string, unknown>>(sql`
    select coalesce(s.slug, p.slug) as slug,
      coalesce(s.submissions, 0)::int as submissions, coalesce(s.passes, 0)::int as passes,
      coalesce(s.people, 0)::int as people, coalesce(p.solvers, 0)::int as solvers,
      coalesce(p.avg_attempts, 0)::float as avg_attempts, coalesce(p.avg_hints, 0)::float as avg_hints
    from (select slug, count(*) as submissions, count(*) filter (where pass) as passes,
            count(distinct user_id) as people from submissions where kind = 'problem' group by slug) s
    full join (select problem_slug as slug, count(*) filter (where solved) as solvers,
            avg(attempts) as avg_attempts, avg(hints_used) as avg_hints
            from problem_progress group by problem_slug) p on p.slug = s.slug`);
  return r.map((x) => ({
    slug: String(x.slug),
    submissions: num(x.submissions),
    passes: num(x.passes),
    people: num(x.people),
    solvers: num(x.solvers),
    avgAttempts: Math.round(num(x.avg_attempts) * 10) / 10,
    avgHints: Math.round(num(x.avg_hints) * 10) / 10,
  }));
}

/** For each lesson task: how many people passed it. */
export async function taskStats(): Promise<{ lesson: string; task: number; passed: number }[]> {
  const r = await rows<Record<string, unknown>>(sql`
    select lesson_slug, task_index, count(*)::int as passed from lesson_task_progress
    group by lesson_slug, task_index`);
  return r.map((x) => ({
    lesson: String(x.lesson_slug),
    task: num(x.task_index),
    passed: num(x.passed),
  }));
}

export async function badgeCounts(): Promise<{ id: string; count: number }[]> {
  const r = await rows<{ badge_id: string; count: number }>(
    sql`select badge_id, count(*)::int as count from user_badges group by badge_id`,
  );
  return r.map((x) => ({ id: x.badge_id, count: num(x.count) }));
}

// ---------- system ----------

export interface SystemInfo {
  tables: { name: string; rows: number }[];
  databaseBytes: number;
  migrations: number;
  lastMigrationAt: string | null;
  serverTime: string;
}

export async function systemInfo(): Promise<SystemInfo> {
  const counts = await rows<{ name: string; n: number }>(sql`
    select 'users' as name, count(*)::int as n from users
    union all select 'problem_progress', count(*)::int from problem_progress
    union all select 'lesson_task_progress', count(*)::int from lesson_task_progress
    union all select 'daily_activity', count(*)::int from daily_activity
    union all select 'submissions', count(*)::int from submissions
    union all select 'user_badges', count(*)::int from user_badges
    union all select 'site_settings', count(*)::int from site_settings
    union all select 'admin_audit', count(*)::int from admin_audit`);
  const [size] = await rows<{ b: string }>(
    sql`select pg_database_size(current_database())::text as b`,
  );
  const [m] = await rows<{ n: number; last: string | null }>(
    sql`select count(*)::int as n, max(created_at)::text as last from drizzle.__drizzle_migrations`,
  ).catch(() => [{ n: 0, last: null }]);
  return {
    tables: counts.map((c) => ({ name: c.name, rows: num(c.n) })),
    databaseBytes: num(size?.b),
    migrations: m?.n ?? 0,
    lastMigrationAt: m?.last ? new Date(num(m.last)).toISOString() : null,
    serverTime: new Date().toISOString(),
  };
}

// ---------- settings and audit ----------

export interface Announcement {
  text: string;
  enabled: boolean;
}

const ANNOUNCEMENT = "announcement";

export async function getAnnouncement(): Promise<Announcement> {
  const [row] = await getDb().select().from(siteSettings).where(eq(siteSettings.key, ANNOUNCEMENT));
  if (!row) return { text: "", enabled: false };
  try {
    const v = JSON.parse(row.value) as Partial<Announcement>;
    return { text: String(v.text ?? ""), enabled: Boolean(v.enabled) };
  } catch {
    return { text: "", enabled: false };
  }
}

export async function setAnnouncement(a: Announcement, adminId: string): Promise<void> {
  const value = JSON.stringify(a);
  await getDb()
    .insert(siteSettings)
    .values({ key: ANNOUNCEMENT, value, updatedBy: adminId })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value, updatedBy: adminId, updatedAt: sql`now()` },
    });
}

export async function logAdmin(
  adminId: string,
  action: string,
  target?: string,
  detail?: string,
): Promise<void> {
  await getDb()
    .insert(adminAudit)
    .values({ adminId, action, target: target ?? null, detail: detail ?? null });
}

export async function listAudit(limit: number) {
  const r = await getDb().select().from(adminAudit).orderBy(desc(adminAudit.id)).limit(limit);
  return r.map((a) => ({
    id: a.id,
    adminId: a.adminId,
    action: a.action,
    target: a.target,
    detail: a.detail,
    createdAt: a.createdAt.toISOString(),
  }));
}
