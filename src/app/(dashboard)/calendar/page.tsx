"use client";

import React, { useState, useEffect, ReactNode } from "react";
import { createClient } from "@/utils/supabase/client";
import {
    format,
    addMonths,
    subMonths,
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    isSameMonth,
    isSameDay,
    addDays,
    eachDayOfInterval,
    isToday,
    parseISO
} from "date-fns";

interface CalendarEvent {
    id: string;
    title: string;
    date: Date;
    type: 'task' | 'meeting';
    status?: string;
    priority?: string;
    time?: string;
    link?: string;
}

export default function CalendarPage() {
    const supabase = createClient();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [loading, setLoading] = useState(true);

    const loadEvents = async () => {
        setLoading(true);

        // Fetch tasks
        const { data: tasks } = await supabase
            .from('tasks')
            .select('id, title, due_date, status, priority');

        // Fetch meetings
        const { data: meetings } = await supabase
            .from('meetings')
            .select('id, title, scheduled_at, link');

        const mappedEvents: CalendarEvent[] = [];

        if (tasks) {
            tasks.forEach(t => {
                if (t.due_date) {
                    mappedEvents.push({
                        id: t.id,
                        title: t.title,
                        date: parseISO(t.due_date),
                        type: 'task',
                        status: t.status,
                        priority: t.priority
                    });
                }
            });
        }

        if (meetings) {
            meetings.forEach(m => {
                if (m.scheduled_at) {
                    mappedEvents.push({
                        id: m.id,
                        title: m.title,
                        date: parseISO(m.scheduled_at),
                        type: 'meeting',
                        time: format(parseISO(m.scheduled_at), 'h:mm a'),
                        link: m.link
                    });
                }
            });
        }

        setEvents(mappedEvents);
        setLoading(false);
    };

    useEffect(() => {
        loadEvents();
    }, []);

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

    // Stats for the current visible month
    const currentMonthEvents = events.filter(e => isSameMonth(e.date, currentMonth));
    const statsTasksCount = currentMonthEvents.filter(e => e.type === 'task').length;
    const statsMeetingsCount = currentMonthEvents.filter(e => e.type === 'meeting').length;
    const statsCompletedCount = currentMonthEvents.filter(e => e.type === 'task' && e.status === 'Completed').length;

    const renderHeader = () => {
        return (
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white capitalize">
                        {format(currentMonth, "MMMM yyyy")}
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Manage your schedule and deadlines.</p>
                </div>

                <div className="flex flex-col items-start md:items-end gap-3 w-full md:w-auto">
                    {/* Month Stats Bar */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-lg border border-gray-200 dark:border-gray-700">
                            <span className="material-icons-outlined text-sm">task_alt</span>
                            Tasks: {statsTasksCount}
                        </span>
                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 rounded-lg border border-red-100 dark:border-red-900/30">
                            <span className="material-icons-outlined text-sm">videocam</span>
                            Meetings: {statsMeetingsCount}
                        </span>
                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 dark:bg-green-900/10 text-green-600 dark:text-green-400 rounded-lg border border-green-100 dark:border-green-900/30">
                            <span className="material-icons-outlined text-sm">check_circle</span>
                            Completed: {statsCompletedCount}
                        </span>
                    </div>

                    {/* Navigation */}
                    <div className="flex items-center justify-between sm:justify-start gap-2 bg-white dark:bg-gray-800 p-1.5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 w-full sm:w-fit">
                        <button
                            onClick={prevMonth}
                            className="p-2 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition-all text-gray-600 dark:text-gray-300"
                        >
                            <span className="material-icons-outlined">chevron_left</span>
                        </button>
                        <button
                            onClick={() => setCurrentMonth(new Date())}
                            className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition-all"
                        >
                            Today
                        </button>
                        <button
                            onClick={nextMonth}
                            className="p-2 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition-all text-gray-600 dark:text-gray-300"
                        >
                            <span className="material-icons-outlined">chevron_right</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const renderDays = () => {
        const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        return (
            <div className="grid grid-cols-7 mb-2">
                {days.map((day, index) => (
                    <div key={index} className="text-center text-xs font-bold text-gray-400 uppercase tracking-widest py-2">
                        {day}
                    </div>
                ))}
            </div>
        );
    };

    const renderCells = () => {
        const monthStart = startOfMonth(currentMonth);
        const monthEnd = endOfMonth(monthStart);
        const startDate = startOfWeek(monthStart);
        const endDate = endOfWeek(monthEnd);

        const calendarDays = eachDayOfInterval({
            start: startDate,
            end: endDate
        });

        const rows: ReactNode[] = [];
        let days: ReactNode[] = [];

        calendarDays.forEach((day: Date, i: number) => {
            const dayEvents = events.filter(event => isSameDay(event.date, day));

            days.push(
                <div
                    key={day.toString()}
                    className={`min-h-[120px] p-2 border-t border-r border-gray-100 dark:border-gray-800 transition-all ${!isSameMonth(day, monthStart) ? "bg-gray-50/30 dark:bg-gray-900/10 text-gray-300 dark:text-gray-600" : "text-gray-900 dark:text-white"
                        } ${isToday(day) ? "bg-red-50/10 dark:bg-red-900/5" : ""} ${isSameDay(day, selectedDate) ? "ring-2 ring-inset ring-primary/60 bg-primary/5 dark:bg-primary/10" : ""
                        } hover:bg-gray-50/80 dark:hover:bg-gray-800/50 cursor-pointer group`}
                    onClick={() => setSelectedDate(day)}
                >
                    <div className="flex justify-between items-start mb-2">
                        <span className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-lg transition-all ${isToday(day) ? "bg-primary text-white shadow-lg shadow-primary/20" : ""
                            }`}>
                            {format(day, "d")}
                        </span>
                        {dayEvents.length > 0 && (
                            <span className="text-[10px] font-bold text-gray-400 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded-md">
                                {dayEvents.length}
                            </span>
                        )}
                    </div>
                    <div className="space-y-1">
                        {dayEvents.slice(0, 3).map(event => {
                            // Determine styling based on event type and properties
                            let eventStyling = "";
                            if (event.type === 'meeting') {
                                eventStyling = "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-100 dark:border-red-900/30";
                            } else {
                                if (event.priority === 'High') {
                                    eventStyling = "bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-900/30";
                                } else if (event.priority === 'Medium') {
                                    eventStyling = "bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400 border-yellow-100 dark:border-yellow-900/30";
                                } else {
                                    eventStyling = "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30";
                                }
                            }

                            const isCompleted = event.status === 'Completed';

                            return (
                                <div
                                    key={event.id}
                                    className={`text-[10px] p-1.5 rounded-lg font-medium flex items-center justify-between border ${eventStyling} ${isCompleted ? 'opacity-40 grayscale' : ''}`}
                                >
                                    <div className="flex items-center gap-1.5 truncate">
                                        <span className="material-icons-outlined text-[12px] shrink-0">
                                            {event.type === 'meeting' ? 'videocam' : 'task_alt'}
                                        </span>
                                        <span className={`truncate ${isCompleted ? 'line-through' : ''}`}>
                                            {event.title}
                                        </span>
                                    </div>
                                    {event.time && (
                                        <span className="text-[9px] font-bold opacity-70 shrink-0 ml-1">
                                            {event.time}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                        {dayEvents.length > 3 && (
                            <div className="text-[10px] text-gray-400 pl-1 font-medium italic">
                                + {dayEvents.length - 3} more
                            </div>
                        )}
                    </div>
                </div>
            );

            if ((i + 1) % 7 === 0) {
                rows.push(
                    <div className="grid grid-cols-7 border-l border-gray-100 dark:border-gray-800 last:border-b" key={i}>
                        {days}
                    </div>
                );
                days = [];
            }
        });

        return <div className="bg-white dark:bg-gray-900 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-800 transition-all">{rows}</div>;
    };

    return (
        <div className="max-w-7xl mx-auto">
            {renderHeader()}
            <div className="relative">
                {loading && (
                    <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 backdrop-blur-[2px] z-10 flex items-center justify-center rounded-3xl">
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-10 h-10 border-4 border-red-600/20 border-t-red-600 rounded-full animate-spin"></div>
                            <span className="text-sm font-bold text-gray-500">Syncing...</span>
                        </div>
                    </div>
                )}
                <div className="overflow-x-auto pb-4 scrollbar-hide">
                    <div className="min-w-[768px] calendar-container">
                        {renderDays()}
                        {renderCells()}
                    </div>
                </div>
            </div>

            {/* Event List for selected date */}
            <div className="mt-8">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                    Events for {format(selectedDate, "MMMM d, yyyy")}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {events.filter(e => isSameDay(e.date, selectedDate)).length === 0 ? (
                        <div className="col-span-full py-16 text-center bg-surface-light dark:bg-surface-dark border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-3xl">
                            <span className="material-icons-outlined text-4xl text-gray-300 dark:text-gray-700 mb-3">event_busy</span>
                            <p className="text-gray-500 dark:text-gray-400 font-medium">No events scheduled for this day.</p>
                            <p className="text-xs text-gray-400 mt-1">Enjoy your free time!</p>
                        </div>
                    ) : (
                        events.filter(e => isSameDay(e.date, selectedDate)).map(event => (
                            <div key={event.id} className={`bg-surface-light dark:bg-surface-dark p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col group hover:shadow-md transition-all border-l-4 ${event.type === 'meeting' ? 'border-l-primary' : 'border-l-gray-400 dark:border-l-gray-600'
                                }`}>
                                <div className="flex items-start justify-between mb-4">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${event.type === 'meeting'
                                        ? "bg-primary/10 text-primary"
                                        : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                                        }`}>
                                        <span className="material-icons-outlined">
                                            {event.type === 'meeting' ? 'videocam' : 'task_alt'}
                                        </span>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        {event.type === 'task' && event.priority && (
                                            <span className={`text-[10px] px-2 py-0.5 mb-1.5 rounded-md font-bold uppercase tracking-wider border ${event.priority === 'High' ? 'text-orange-600 bg-orange-50 border-orange-200 dark:border-orange-800 dark:text-orange-400 dark:bg-orange-900/20' :
                                                event.priority === 'Medium' ? 'text-yellow-600 bg-yellow-50 border-yellow-200 dark:border-yellow-800 dark:text-yellow-400 dark:bg-yellow-900/20' :
                                                    'text-blue-600 bg-blue-50 border-blue-200 dark:border-blue-800 dark:text-blue-400 dark:bg-blue-900/20'
                                                }`}>
                                                {event.priority}
                                            </span>
                                        )}
                                        {event.type === 'task' && event.status && (
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${event.status === 'Completed' ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                                                : event.status === 'In Progress' ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300"
                                                    : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                                                }`}>
                                                {event.status}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex-1">
                                    <h4 className={`text-base font-bold mb-1 ${event.status === 'Completed' ? 'text-gray-400 dark:text-gray-500 line-through' : 'text-gray-900 dark:text-white'}`}>
                                        {event.title}
                                    </h4>

                                    {event.time && (
                                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5 mt-2">
                                            <span className="material-icons-outlined text-[14px]">schedule</span>
                                            {event.time}
                                        </p>
                                    )}
                                </div>

                                {event.type === 'meeting' && event.link && (
                                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                                        <a
                                            href={event.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs font-bold text-primary hover:text-primary-light transition-colors flex items-center justify-center gap-1.5 py-2 w-full bg-primary/5 hover:bg-primary/10 rounded-lg"
                                        >
                                            <span className="material-icons-round text-[14px]">videocam</span>
                                            Join Meeting
                                        </a>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
