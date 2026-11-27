import { timeInSeconds } from './message-content';
import type { Message } from './types';

const millisecondsPerDay = 86_400_000;
const secondsPerDay = 86_400;
const secondsPerHour = 3_600;
export const starterHours = 8;
export const reunionDays = 7;
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const dateAt = (day: number) => new Date(day * millisecondsPerDay);
export const dayAt = (date: Date) => date.getTime() / millisecondsPerDay;
export const dateLabel = (day: number) => longDate.format(dateAt(day));
export const monthOf = (day: number) => {
  const date = dateAt(day);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};
export function monthStart(month: number) {
  const date = new Date(0);
  date.setUTCFullYear(Math.floor(month / 12), month % 12, 1);
  return dayAt(date);
}
export const weekdayIndex = (day: number) => (dateAt(day).getUTCDay() + 6) % 7;

interface DayActivity { day: number; messages: number; firstId: string; firstSender: string }
interface Streak { first: DayActivity; days: number }
interface QuietGap { days: number; resumed: DayActivity }
interface Participant { name: string; messages: number; starts: number; latestStart?: string }
interface MonthActivity { messages: number; weeks: Map<number, WeekActivity> }
interface WeekActivity { first: number; last: number; messages: number; firstId: string }

export function chatActivity(messages: Message[]) {
  const dayNumbers = new Map<string, number>();
  const dated = messages.flatMap(message => {
    if (!message.sender || !message.dateKey) return [];
    let day = dayNumbers.get(message.dateKey);
    if (day === undefined) {
      day = dayAt(new Date(`${message.dateKey.padStart(10, '0')}T00:00:00Z`));
      dayNumbers.set(message.dateKey, day);
    }
    const seconds = timeInSeconds(message.time);
    return [{ id: message.id, sender: message.sender, day, seconds, timestamp: day * secondsPerDay + seconds, order: message.sourceIndex }];
  }).sort((a, b) => a.timestamp - b.timestamp || a.order - b.order);

  const days = new Map<number, DayActivity>();
  const months = new Map<number, MonthActivity>();
  const participants = new Map<string, Participant>();
  const hours = Array<number>(24).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let totalStarts = 0;
  let previous: number | undefined;
  for (const message of dated) {
    const activity = days.get(message.day);
    if (activity) activity.messages++;
    else days.set(message.day, { day: message.day, messages: 1, firstId: message.id, firstSender: message.sender });
    hours[Math.floor(message.seconds / secondsPerHour)]++;
    const participant = participants.get(message.sender) ?? { name: message.sender, messages: 0, starts: 0 };
    participant.messages++;
    if (previous === undefined || message.timestamp - previous >= starterHours * secondsPerHour) {
      participant.starts++;
      participant.latestStart = message.id;
      totalStarts++;
    }
    participants.set(message.sender, participant);
    previous = message.timestamp;
  }

  const reunions: QuietGap[] = [];
  let first: DayActivity | undefined;
  let last: DayActivity | undefined;
  let busiest: DayActivity | undefined;
  let longestStreak: Streak | undefined;
  let lastStreak: Streak | undefined;
  let longestGap: QuietGap | undefined;
  for (const activity of days.values()) {
    const { day } = activity;
    const weekday = weekdayIndex(day);
    weekdays[weekday] += activity.messages;
    first ??= activity;
    if (!busiest || activity.messages > busiest.messages) busiest = activity;
    const gap = last ? day - last.day - 1 : 0;
    lastStreak = lastStreak && !gap ? { ...lastStreak, days: lastStreak.days + 1 } : { first: activity, days: 1 };
    if (!longestStreak || lastStreak.days > longestStreak.days) longestStreak = lastStreak;
    if (gap) {
      const reunion = { days: gap, resumed: activity };
      if (!longestGap || gap > longestGap.days) longestGap = reunion;
      if (gap >= reunionDays) reunions.push(reunion);
    }
    last = activity;

    const month = monthOf(day);
    const monthActivity = months.get(month) ?? { messages: 0, weeks: new Map<number, WeekActivity>() };
    monthActivity.messages += activity.messages;
    const monday = day - weekday;
    const week = monthActivity.weeks.get(monday);
    if (week) week.messages += activity.messages;
    else monthActivity.weeks.set(monday, {
      first: Math.max(monday, monthStart(month)), last: Math.min(monday + 6, monthStart(month + 1) - 1),
      messages: activity.messages, firstId: activity.firstId,
    });
    months.set(month, monthActivity);
  }

  return {
    total: dated.length, first, last, days, months, busiest, longestStreak, lastStreak, longestGap, totalStarts,
    peakHour: hours.indexOf(Math.max(...hours)), peakWeekday: weekdays.indexOf(Math.max(...weekdays)),
    participants: [...participants.values()].sort((a, b) => b.starts - a.starts || b.messages - a.messages || a.name.localeCompare(b.name)),
    reunions: reunions.sort((a, b) => b.days - a.days || b.resumed.day - a.resumed.day),
  };
}

export type ChatActivity = ReturnType<typeof chatActivity>;

export const heatLevels = [
  { max: 0, label: '0' }, { max: 4, label: '1–4' }, { max: 14, label: '5–14' },
  { max: 39, label: '15–39' }, { max: Infinity, label: '40+' },
];
export const heatLevel = (count: number) => heatLevels.findIndex(level => count <= level.max);
