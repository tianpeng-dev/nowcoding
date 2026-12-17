import { getCardTemplate } from '@nowcoding/badge/templates';
import { z } from 'zod';

export const publishingSchema = z
  .object({
    paused: z.boolean(),
    showLive: z.boolean(),
    nowText: z
      .string()
      .trim()
      .max(80)
      .refine((text) => !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text)),
    cardStyle: z.string().refine((value) => value === 'classic' || !!getCardTemplate(value)),
    timezone: z
      .string()
      .max(64)
      .refine((zone) => {
        if (!/^[a-zA-Z][a-zA-Z0-9._+\-/]*$/.test(zone)) return false;
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: zone }).format();
          return true;
        } catch {
          return false;
        }
      }),
  })
  .strict();

export type PublishingOptions = z.infer<typeof publishingSchema>;

export function publishingChanges(input: PublishingOptions, now = new Date()) {
  return {
    profilePausedAt: input.paused ? now : null,
    showLive: input.showLive,
    nowText: input.nowText || null,
    timezone: input.timezone,
    cardStyle: input.cardStyle,
    updatedAt: now,
  };
}
