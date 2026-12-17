import { arenaConsents, getDb, usageSessions, users } from '@nowcoding/cloud-db';
import { deriveLiveStatus } from '@nowcoding/core';
import { sql } from 'drizzle-orm';

type BuilderRow = {
  username: string;
  display_name: string | null;
  now_text: string | null;
  at: string;
  source: string;
};

export function publicBuilder(row: BuilderRow, now: Date) {
  return {
    username: row.username,
    name: row.display_name || row.username,
    note: row.now_text,
    source: row.source,
    live: deriveLiveStatus(new Date(row.at), now) === 'live',
  };
}

export async function loadLiveBuilderRows(now = new Date(), limit = 6) {
  const rows = await getDb().execute<BuilderRow>(sql`
    select * from (
      select distinct on (u.id) u.username,u.display_name,u.now_text,s.source,s.last_message_at::text as at
      from ${usageSessions} s
      join ${users} u on u.id=s.user_id
      join ${arenaConsents} c on c.user_id=u.id
      where c.joined is true and u.profile_paused_at is null and u.hidden_at is null
        and u.username is not null and u.show_live is true
        and s.last_message_at between ${new Date(now.getTime() - 86_400_000).toISOString()} and ${now.toISOString()}
      order by u.id,s.last_message_at desc
    ) recent order by at desc limit ${Math.max(1, Math.min(limit, 12))}
  `);
  return rows.map((row) => publicBuilder(row, now));
}
