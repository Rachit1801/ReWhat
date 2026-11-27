import { describe, expect, it } from 'vitest';
import { chatActivity, dateLabel, heatLevel, monthOf } from '../src/lib/chat-insights';
import { chatPhrases } from '../src/lib/chat-phrases';
import { parseTranscript } from '../src/lib/parser';

describe('chat activity', () => {
  it('counts starters by elapsed time, uses transcript order for tied stamps, and skips system records', () => {
    const { messages } = parseTranscript(`2026-03-08, 8:00 am - Bo: second start
2026-03-08, 12:00 am - Ana: first start
2026-03-08, 7:59 am - Group created
2026-03-08, 8:00 am - Cy: same time
2026-03-08, 3:59 pm - Ana: just under eight hours
2026-03-08, 11:59 pm - Cy: third start
2026-03-09, 12:00 am - Bo: midnight reply`);
    const activity = chatActivity(messages);
    expect(activity.total).toBe(6);
    expect(activity.totalStarts).toBe(3);
    expect(activity.first?.firstId).toBe(messages[1].id);
    expect(activity.participants.map(({ name, messages, starts, latestStart }) => [name, messages, starts, latestStart])).toEqual([
      ['Ana', 2, 1, 'm-2'], ['Bo', 2, 1, 'm-1'], ['Cy', 2, 1, 'm-6'],
    ]);
    expect(activity.peakWeekday).toBe(6);
    expect(activity.longestStreak?.days).toBe(2);
    expect(activity.reunions).toEqual([]);
  });

  it('tracks days across year boundaries and separates weeks at month boundaries', () => {
    const { messages } = parseTranscript(`2025-12-30, 23:58 - Ana: first day
2025-12-31, 23:59 - Bo: second day
2026-01-01, 00:01 - Bo: third day
2026-01-09, 00:01 - Ana: back after seven full days
2026-01-10, 01:00 - Bo: latest day`);
    const activity = chatActivity(messages);
    expect(activity.longestStreak?.days).toBe(3);
    expect(activity.lastStreak?.days).toBe(2);
    expect(activity.reunions).toHaveLength(1);
    expect(activity.reunions[0]).toMatchObject({ days: 7, resumed: { firstId: 'm-4', firstSender: 'Ana' } });
    const december = activity.months.get(monthOf(activity.first!.day))!;
    const january = activity.months.get(monthOf(activity.last!.day))!;
    expect([...january.weeks.values()].map(week => [dateLabel(week.first), week.messages])).toEqual([['1 Jan 2026', 1], ['5 Jan 2026', 2]]);
    expect([...december.weeks.values()].map(week => [dateLabel(week.last), week.messages])).toEqual([['31 Dec 2025', 2]]);
    expect([0, 1, 4, 5, 14, 15, 39, 40].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });

  it('handles a system-only transcript', () => {
    const { messages } = parseTranscript('2026-03-08, 00:00 - Group created');
    const activity = chatActivity(messages);
    expect(activity.total).toBe(0);
    expect(activity.first).toBeUndefined();
    expect(activity.participants).toEqual([]);
  });
});

describe('phrases and emojis', () => {
  it('counts matching messages once and retains links to examples', () => {
    const result = chatPhrases([
      { id: 'first', text: 'Emergency coffee! EMERGENCY COFFEE again? ☕☕' },
      { id: 'other', text: 'Read https://example.com/emergency-coffee' },
      { id: 'second', text: 'It’s time for emergency coffee. ☕️' },
      { id: 'third', text: 'emergency coffee 👩🏽‍💻' },
    ]);
    expect(result.phrases[0]).toEqual({ label: 'Emergency coffee', count: 3, firstId: 'first', secondId: 'second', latestId: 'third' });
    expect(result.emojis).toEqual([
      { label: '☕', count: 2, firstId: 'first', secondId: 'second', latestId: 'second' },
      { label: '👩🏽‍💻', count: 1, firstId: 'third', latestId: 'third' },
    ]);
  });

  it('preserves exact counts through the large-export candidate filter', () => {
    const unique = Array.from({ length: 10_001 }, (_, index) => ({ id: String(index), text: `Message ${index}` }));
    const result = chatPhrases([...unique, { id: 'a', text: 'चाय पार्टी' }, { id: 'b', text: 'चाय पार्टी!' }]);
    expect(result.phrases).toEqual([{ label: 'चाय पार्टी', count: 2, firstId: 'a', secondId: 'b', latestId: 'b' }]);
  });
});
