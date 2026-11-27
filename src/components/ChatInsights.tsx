import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { BarChart3, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Flame, MessageCircle, MessagesSquare, Quote, UsersRound } from 'lucide-react';
import { chatActivity, dateAt, dateLabel, heatLevel, heatLevels, monthOf, monthStart, reunionDays, starterHours, weekdayIndex } from '../lib/chat-insights';
import type { ChatActivity } from '../lib/chat-insights';
import type { ChatPhrases, PhraseMatch } from '../lib/chat-phrases';
import type { Message } from '../lib/types';
import InsightsWorker from '../workers/insights.worker?worker&inline';
import './ChatInsights.css';

const number = new Intl.NumberFormat();
const compactNumber = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const longMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const longWeekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const quantity = (count: number, unit: string) => `${number.format(count)} ${unit}${count === 1 ? '' : 's'}`;

type Jump = (messageId: string) => void;
type MonthProps = { activity: ChatActivity; month: number; minMonth: number; maxMonth: number; onMonth: (month: number) => void; onJump: Jump };

function CardHeading({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return <div className="insights-card-heading">
    <span className="insights-card-icon" aria-hidden="true">{icon}</span>
    <div className="insights-card-heading-copy"><h3>{title}</h3>{description && <p>{description}</p>}</div>
    {action}
  </div>;
}

function Stat({ label, value, detail, icon, onClick }: { label: string; value: string; detail?: string; icon: ReactNode; onClick?: () => void }) {
  const contents = <><span className="insights-stat-label"><span aria-hidden="true">{icon}</span>{label}{onClick && <ChevronRight size={14} aria-hidden="true" />}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</>;
  return onClick ? <button type="button" className="insights-stat" onClick={onClick}>{contents}</button> : <div className="insights-stat">{contents}</div>;
}

function ActivityTimeline({ activity, month, minMonth, maxMonth, onMonth, onJump }: MonthProps) {
  const year = Math.floor(month / 12);
  const firstYear = Math.floor(minMonth / 12);
  const years = Array.from({ length: Math.floor(maxMonth / 12) - firstYear + 1 }, (_, index) => firstYear + index);
  const months = Array.from({ length: 12 }, (_, index) => ({
    value: year * 12 + index, date: dateAt(monthStart(year * 12 + index)),
    count: activity.months.get(year * 12 + index)?.messages ?? 0,
  }));
  const peak = Math.max(1, ...months.map(entry => entry.count));
  const selected = activity.months.get(month);
  const weeks = [...(selected?.weeks.values() ?? [])];
  const peakWeek = Math.max(0, ...weeks.map(week => week.messages));

  return <section className="insights-card insights-timeline">
    <CardHeading icon={<BarChart3 size={19} />} title="Activity timeline" description="Select a month, then open a week in the chat." action={<label className="insights-year">
      <select aria-label="Activity year" value={year} onChange={event => onMonth(Math.max(minMonth, Math.min(maxMonth, Number(event.target.value) * 12 + month % 12)))}>
        {years.map(value => <option key={value}>{value}</option>)}
      </select><ChevronDown size={14} aria-hidden="true" />
    </label>} />
    <div className="insights-chart">
      <div className="insights-chart-guides" aria-hidden="true"><span>{compactNumber.format(peak)}</span><span>0</span></div>
      <div className="insights-chart-months" role="group" aria-label={`Messages by month in ${year}`}>
        {months.map(entry => <button type="button" key={entry.value} aria-pressed={entry.value === month}
          aria-label={`${longMonth.format(entry.date)}, ${quantity(entry.count, 'message')}`} title={`${longMonth.format(entry.date)} · ${quantity(entry.count, 'message')}`}
          disabled={entry.value < minMonth || entry.value > maxMonth} onClick={() => onMonth(entry.value)}>
          <span className="insights-chart-track"><span className="insights-chart-bar" style={{ '--bar-height': `${entry.count / peak * 100}%` } as CSSProperties} /></span>
          <span>{shortMonth.format(entry.date)}</span>
        </button>)}
      </div>
    </div>
    <div className="insights-weeks">
      <div className="insights-weeks-heading" aria-live="polite"><strong>{longMonth.format(dateAt(monthStart(month)))}</strong><span>{quantity(selected?.messages ?? 0, 'message')}</span></div>
      {weeks.length ? <div className="insights-week-list">{weeks.map(week => {
        const start = dateAt(week.first).getUTCDate();
        const end = dateAt(week.last).getUTCDate();
        const label = `${shortMonth.format(dateAt(week.first))} ${start}${start === end ? '' : `–${end}`}`;
        return <button type="button" key={week.first} className="insights-week" data-peak={week.messages === peakWeek}
          aria-label={`Open week ${label}, ${quantity(week.messages, 'message')}`} onClick={() => onJump(week.firstId)}>
          <strong>{label}</strong><span>{quantity(week.messages, 'message')}</span>
        </button>;
      })}</div> : <p className="insights-empty">No messages this month.</p>}
    </div>
  </section>;
}

function ConversationStarters({ activity, me, onJump }: { activity: ChatActivity; me: string; onJump: Jump }) {
  const peakHour = String(activity.peakHour).padStart(2, '0');
  return <section className="insights-card">
    <CardHeading icon={<UsersRound size={19} />} title="Conversation starters" description={`The first message in the export and the first after ${starterHours} hours of silence count as starts.`} />
    <div className="insights-starter-head"><span>{quantity(activity.totalStarts, 'start')} across the export</span><span>Starts / Messages</span></div>
    <ul className="insights-starters" tabIndex={activity.participants.length > 5 ? 0 : undefined} aria-label="Conversation starts and messages by participant">
      {activity.participants.map(person => {
        const name = person.name === me ? `${person.name}${me === 'You' ? '' : ' (you)'}` : person.name;
        const contents = <><span className="insights-starter-name">{name}</span><span className="insights-starter-count"><strong>{number.format(person.starts)}</strong> / {number.format(person.messages)}</span>
          <span className="insights-starter-track" aria-hidden="true"><span style={{ width: `${person.starts / activity.totalStarts * 100}%` }} /></span></>;
        return <li key={person.name}>{person.latestStart ? <button className="insights-starter" type="button"
          aria-label={`${name}, ${quantity(person.starts, 'start')}, ${quantity(person.messages, 'message')}. Open latest start`} onClick={() => onJump(person.latestStart!)}>{contents}</button>
          : <div className="insights-starter">{contents}</div>}</li>;
      })}
    </ul>
    <div className="insights-rhythm">
      <div><span>Busiest weekday</span><strong>{longWeekdays[activity.peakWeekday]}</strong></div>
      <div><span>Busiest hour</span><strong>{peakHour}:00–{peakHour}:59</strong></div>
    </div>
  </section>;
}

function ActivityCalendar({ activity, month, minMonth, maxMonth, onMonth, onJump }: MonthProps) {
  const start = monthStart(month);
  const end = monthStart(month + 1);
  const leading = weekdayIndex(start);
  const monthLabel = longMonth.format(dateAt(start));
  return <section className="insights-card">
    <CardHeading icon={<CalendarDays size={19} />} title="Activity calendar" description="Open any active day to revisit its messages." />
    <div className="insights-calendar-month">
      <button type="button" aria-label="Previous calendar month" disabled={month <= minMonth} onClick={() => onMonth(month - 1)}><ChevronLeft size={19} /></button>
      <strong aria-live="polite">{monthLabel}</strong>
      <button type="button" aria-label="Next calendar month" disabled={month >= maxMonth} onClick={() => onMonth(month + 1)}><ChevronRight size={19} /></button>
    </div>
    <table className="insights-calendar" aria-label={`${monthLabel} chat activity`}>
      <thead><tr>{weekdays.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
      <tbody>{Array.from({ length: Math.ceil((leading + end - start) / 7) }, (_, week) => <tr key={week}>
        {weekdays.map((weekday, index) => {
          const day = start - leading + week * 7 + index;
          if (day < start || day >= end) return <td key={weekday} />;
          const activityForDay = activity.days.get(day);
          const label = `${dateLabel(day)}, ${quantity(activityForDay?.messages ?? 0, 'message')}`;
          const dayNumber = day - start + 1;
          if (day < activity.first!.day || day > activity.last!.day) return <td key={weekday}><span className="insights-day" data-level="outside" title={`${dateLabel(day)}, outside export range`}>{dayNumber}</span></td>;
          return <td key={weekday}>{activityForDay ? <button type="button" className="insights-day" data-level={heatLevel(activityForDay.messages)} aria-label={`Open ${label}`} title={label} onClick={() => onJump(activityForDay.firstId)}>{dayNumber}</button>
            : <span className="insights-day" data-level="0" title={label}>{dayNumber}</span>}</td>;
        })}
      </tr>)}</tbody>
    </table>
    <div className="insights-legend" role="group" aria-label="Calendar colors by messages per day">
      <span>Messages per day</span>{heatLevels.map((level, index) => <span key={level.label}><i data-level={index} aria-hidden="true" />{level.label}</span>)}
    </div>
  </section>;
}

function StreaksAndReunions({ activity, onJump }: { activity: ChatActivity; onJump: Jump }) {
  return <section className="insights-card">
    <CardHeading icon={<Flame size={19} />} title="Streaks & reunions" description="A streak counts consecutive days with messages." />
    <div className="insights-streak-stats">
      {activity.lastStreak && <div><span>Latest streak</span><strong>{quantity(activity.lastStreak.days, 'day')}</strong></div>}
      <div><span>Longest quiet gap</span><strong>{quantity(activity.longestGap?.days ?? 0, 'day')}</strong></div>
    </div>
    <div className="insights-reunion-heading"><h4>Back in touch</h4><span>{reunionDays}+ full days of silence</span></div>
    {activity.reunions.length ? <ul className="insights-reunions">{activity.reunions.slice(0, 4).map(reunion => <li key={reunion.resumed.day}>
      <button type="button" onClick={() => onJump(reunion.resumed.firstId)}>
        <span><strong>{reunion.resumed.firstSender}</strong><small>{dateLabel(reunion.resumed.day)}</small></span>
        <span>{quantity(reunion.days, 'day')} quiet <ChevronRight size={15} aria-hidden="true" /></span>
      </button>
    </li>)}</ul> : <p className="insights-empty">No reunions after that long in this export.</p>}
  </section>;
}

function Phrases({ messages, onJump }: { messages: Message[]; onJump: Jump }) {
  const [result, setResult] = useState<ChatPhrases | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<PhraseMatch>();
  useEffect(() => {
    let worker: Worker | undefined;
    try {
      worker = new InsightsWorker();
      worker.onmessage = (event: MessageEvent<ChatPhrases>) => { worker?.terminate(); setResult(event.data); };
      worker.onerror = () => { worker?.terminate(); setFailed(true); };
      worker.postMessage(messages.flatMap(message => message.sender && message.text.trim() ? [{ id: message.id, text: message.text }] : []));
    } catch {
      worker?.terminate();
      setFailed(true);
    }
    return () => worker?.terminate();
  }, [messages]);
  const match = selected ?? result?.phrases[0] ?? result?.emojis[0];
  const examples = match ? [...new Set([match.firstId, match.secondId, match.latestId])].flatMap(id => {
    const message = id && messages.find(item => item.id === id);
    return message ? [message] : [];
  }) : [];

  return <section className="insights-card insights-phrases">
    <CardHeading icon={<Quote size={19} />} title="Phrases & inside jokes" description="Repeated phrases, nicknames and emojis from your messages." />
    {failed ? <p className="insights-empty" role="status">Phrase analysis couldn’t finish for this export.</p>
      : !result ? <p className="insights-empty" role="status">Looking for repeated phrases…</p>
      : !match ? <p className="insights-empty">No repeated phrases or emojis found in this export.</p>
      : <div className="insights-phrase-layout">
        <div className="insights-phrase-options">
          {result.phrases.length > 0 && <div className="insights-phrase-buttons" role="group" aria-label="Repeated phrases">{result.phrases.map(phrase => <button type="button" key={phrase.label} aria-pressed={match === phrase} onClick={() => setSelected(phrase)}><span>{phrase.label}</span><span aria-label={quantity(phrase.count, 'message')}>{number.format(phrase.count)}</span></button>)}</div>}
          {result.emojis.length > 0 && <div className="insights-emoji-buttons" role="group" aria-label="Frequently used emojis">{result.emojis.map(emoji => <button type="button" key={emoji.label} aria-pressed={match === emoji} onClick={() => setSelected(emoji)}><span>{emoji.label}</span><span aria-label={quantity(emoji.count, 'message')}>{number.format(emoji.count)}</span></button>)}</div>}
        </div>
        <div className="insights-phrase-examples" aria-live="polite">
          <h4>{match.label}</h4><p>Found in {quantity(match.count, 'message')}. Select an example to open it.</p>
          <ul>{examples.map(message => <li key={message.id}><button type="button" onClick={() => onJump(message.id)}>
            <span><strong>{message.sender}</strong> <small>{message.dateLabel}</small><span className="insights-excerpt">{message.text}</span></span><ChevronRight size={16} aria-hidden="true" />
          </button></li>)}</ul>
        </div>
      </div>}
  </section>;
}

export function ChatInsights({ messages, me, open, onJump }: { messages: Message[]; me: string; open: boolean; onJump: Jump }) {
  const activity = useMemo(() => chatActivity(messages), [messages]);
  const [selectedMonth, setSelectedMonth] = useState<number>();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (open) heading.current?.focus({ preventScroll: true }); }, [open]);

  const { first, last, longestStreak, busiest } = activity;
  const dates = first && last && (first.day === last.day ? dateLabel(first.day) : `${dateLabel(first.day)} – ${dateLabel(last.day)}`);
  const monthProps = first && last && {
    month: selectedMonth ?? monthOf(last.day), minMonth: monthOf(first.day), maxMonth: monthOf(last.day),
    activity, onMonth: setSelectedMonth, onJump,
  };
  return <div className="insights-view" id="chat-insights" hidden={!open}>
    <div className="insights-inner">
      <div className="insights-heading"><div><h2 ref={heading} tabIndex={-1}>Chat insights</h2><p>Explore patterns and revisit moments from this export.</p></div>{dates && <span><CalendarDays size={15} aria-hidden="true" />{dates}</span>}</div>
      {monthProps && longestStreak && busiest ? <>
        <div className="insights-summary">
          <Stat label="Messages" value={number.format(activity.total)} detail="In this export" icon={<MessagesSquare size={17} />} />
          <Stat label="Active days" value={number.format(activity.days.size)} detail="Days with messages" icon={<CalendarDays size={17} />} />
          <Stat label="Longest streak" value={quantity(longestStreak.days, 'day')} detail={`From ${dateLabel(longestStreak.first.day)}`} icon={<Flame size={17} />} onClick={() => onJump(longestStreak.first.firstId)} />
          <Stat label="Busiest day" value={quantity(busiest.messages, 'message')} detail={dateLabel(busiest.day)} icon={<MessageCircle size={17} />} onClick={() => onJump(busiest.firstId)} />
        </div>
        <div className="insights-layout">
          <ActivityTimeline {...monthProps} />
          <ConversationStarters activity={activity} me={me} onJump={onJump} />
          <ActivityCalendar {...monthProps} />
          <StreaksAndReunions activity={activity} onJump={onJump} />
          <Phrases messages={messages} onJump={onJump} />
        </div>
      </> : <div className="insights-card insights-empty">This export has no participant messages to analyze.</div>}
    </div>
  </div>;
}
