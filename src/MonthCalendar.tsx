import { ArrowUp, Check, Notebook, Plus } from '@phosphor-icons/react';
import { useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { CalendarEvent } from '../shared/contracts';
import { dateKey } from '../shared/time';
import type { PlannerItem } from './PlannerDetail';
import { useMediaQuery } from './use-media-query';

const dateTitle = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const sourceLabels = {
  calendar: 'Google Calendar',
  program: 'Program',
  reminder: 'Reminder',
  routine: 'Routine',
};

export function MonthCalendar({
  days,
  selected,
  groups,
  loading,
  incomplete,
  searching,
  zone,
  onSelect,
  onOpen,
  onDay,
  onNotes,
  onAdd,
}: {
  days: string[];
  selected: string;
  groups: Map<string, { allDay: CalendarEvent[]; timed: CalendarEvent[] }>;
  loading: boolean;
  incomplete: boolean;
  searching: boolean;
  zone: string;
  onSelect: (day: string) => void;
  onOpen: (event: CalendarEvent) => void;
  onDay: () => void;
  onNotes: (day: string) => void;
  onAdd?: () => void;
}) {
  const today = dateKey(new Date(), zone);
  const month = selected.slice(0, 7);
  const narrow = useMediaQuery('(max-width: 760px)');
  const DayHeading = narrow ? 'h4' : 'h3';
  const gridRef = useRef<HTMLDivElement>(null);
  const agendaRef = useRef<HTMLElement>(null);
  const selectedHeading = useRef<HTMLHeadingElement>(null);
  const jumpToDay = useRef<string>(null);
  const formatter = useMemo(
    () => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' }),
    [zone],
  );
  const rows = useMemo(
    () =>
      days.map((day) => {
        const group = groups.get(day);
        const entries = [
          ...(group?.allDay ?? []).map((event) => ({ event, time: 'All day' })),
          ...(group?.timed ?? []).map((event) => {
            const start = new Date(event.start.dateTime!);
            return { event, time: dateKey(start, zone) < day ? 'Continues' : formatter.format(start) };
          }),
        ];
        return { day, entries };
      }),
    [days, groups, formatter, zone],
  );
  const revealDay = () => {
    const heading = selectedHeading.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  };
  useLayoutEffect(() => {
    if (jumpToDay.current !== selected) return;
    jumpToDay.current = null;
    revealDay();
  }, [selected]);
  const choose = (day: string) => {
    if (narrow) {
      if (day === selected) revealDay();
      else jumpToDay.current = day;
    }
    onSelect(day);
    if (!narrow) {
      requestAnimationFrame(() => {
        const node = agendaRef.current;
        if (node && node.getBoundingClientRect().top > innerHeight - 100)
          node.scrollIntoView({ block: 'start' });
      });
    }
  };
  const returnToDates = () => {
    gridRef.current
      ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
    gridRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="month-workspace" style={{ '--month-rows': days.length / 7 } as CSSProperties}>
      <div className="month-grid" role="group" aria-label="Month overview" ref={gridRef}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <div key={day} className="month-weekday">
            {day}
          </div>
        ))}
        {rows.map(({ day, entries }) => (
          <div
            key={day}
            className={
              'month-day' +
              (day.slice(0, 7) !== month ? ' outside-month' : '') +
              (selected === day ? ' selected-day' : '')
            }
          >
            <button
              className={'month-date' + (day === today ? ' today' : '')}
              aria-label={`Show ${day}, ${entries.length} ${entries.length === 1 ? 'item' : 'items'}`}
              aria-pressed={selected === day}
              aria-current={day === today ? 'date' : undefined}
              onClick={() => choose(day)}
            >
              <span>{Number(day.slice(-2))}</span>
              {entries.length > 0 && (
                <span className="month-date-count" aria-hidden="true">
                  {entries.length}
                </span>
              )}
            </button>
            {!narrow && (
              <div className="month-previews">
                {entries.slice(0, 2).map(({ event, time }) => (
                  <button
                    key={event.id}
                    className="month-event"
                    data-source={(event as PlannerItem).source ?? 'calendar'}
                    title={`${time} · ${event.summary}`}
                    onClick={() => onOpen(event)}
                  >
                    <time>{time}</time>
                    <span>{event.summary}</span>
                  </button>
                ))}
                {entries.length > 2 && (
                  <button
                    className="month-more"
                    aria-label={`Show all ${entries.length} items on ${day}`}
                    onClick={() => choose(day)}
                  >
                    +{entries.length - 2} more
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <section
        ref={agendaRef}
        className="month-day-agenda"
        aria-label={narrow ? 'Month schedule' : 'Selected day items'}
      >
        {narrow && <h3 className="month-schedule-title">Month schedule</h3>}
        {rows
          .filter(
            ({ day, entries }) => day === selected || (narrow && day.startsWith(month) && entries.length),
          )
          .map(({ day, entries }) => (
            <div className="month-agenda-day" data-selected={day === selected} key={day}>
              <header>
                <div>
                  <DayHeading
                    className="month-agenda-heading"
                    tabIndex={-1}
                    ref={day === selected ? selectedHeading : undefined}
                  >
                    {dateTitle.format(new Date(day + 'T12:00:00Z'))}
                  </DayHeading>
                  {!narrow && (
                    <span>
                      {entries.length} {entries.length === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>
                {day === selected && (
                  <div className="month-agenda-controls">
                    {narrow && (
                      <>
                        <button
                          className="icon-button"
                          aria-label="Back to month dates"
                          onClick={returnToDates}
                        >
                          <ArrowUp size={18} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Notes for ${day}`}
                          onClick={() => onNotes(day)}
                        >
                          <Notebook size={18} />
                        </button>
                      </>
                    )}
                    <button className="button subtle small" onClick={onDay}>
                      Open day
                    </button>
                  </div>
                )}
              </header>
              {entries.map(({ event, time }) => {
                const item = event as Partial<PlannerItem>;
                const source = item.source ?? 'calendar';
                return (
                  <button
                    key={event.id}
                    className="month-agenda-event"
                    data-source={source}
                    onClick={() => onOpen(event)}
                  >
                    <time>{time}</time>
                    <span>
                      <strong>{event.summary}</strong>
                      <small>
                        {sourceLabels[source]}
                        {event.location && <> · {event.location}</>}
                        {item.status === 'done' && (
                          <span className="month-event-done">
                            {' '}
                            · <Check size={13} aria-hidden="true" /> Done
                          </span>
                        )}
                      </small>
                    </span>
                  </button>
                );
              })}
              {!entries.length && (
                <div className="month-agenda-empty">
                  <p className="muted" role="status">
                    {loading
                      ? 'Loading this day…'
                      : incomplete
                        ? 'This day could not be fully loaded.'
                        : searching
                          ? 'No matching items on this day.'
                          : 'No items scheduled for this day.'}
                  </p>
                  {narrow && !loading && !incomplete && !searching && onAdd && (
                    <button className="button subtle" onClick={onAdd}>
                      <Plus size={16} aria-hidden="true" /> Add event on this day
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
      </section>
    </div>
  );
}
