"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { formatDistanceToNow } from "date-fns";

interface Notification {
    id: string;
    title: string;
    message: string;
    created_at: string;
    is_read: boolean;
    type: string;
}

export default function NotificationBell() {
    const supabase = createClient();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [hasNew, setHasNew] = useState(false);

    const fetchNotifications = async (isRealtimeUpdate = false) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
            .from('notifications')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(10);

        if (data) {
            setNotifications(data as Notification[]);
            const newUnreadCount = data.filter(n => !n.is_read).length;

            // Trigger animation if unread count increases
            if (isRealtimeUpdate && newUnreadCount > unreadCount) {
                setHasNew(true);
                setTimeout(() => setHasNew(false), 2000); // 2 second animation
            }

            setUnreadCount(newUnreadCount);
        }
    };

    useEffect(() => {
        fetchNotifications();

        let channel: ReturnType<typeof supabase.channel> | null = null;

        const setupRealtime = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            channel = supabase
                .channel(`notifications:user_id=eq.${user.id}`)
                .on(
                    'postgres_changes',
                    {
                        event: 'INSERT',
                        schema: 'public',
                        table: 'notifications',
                        filter: `user_id=eq.${user.id}`
                    },
                    (payload) => {
                        fetchNotifications(true);
                    }
                )
                .subscribe();
        };

        setupRealtime();

        return () => {
            if (channel) {
                supabase.removeChannel(channel);
            }
        };
    }, []);

    const markAsRead = async (id: string) => {
        const { error } = await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('id', id);

        if (!error) {
            fetchNotifications();
        }
    };

    const markAllAsRead = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { error } = await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('user_id', user.id)
            .eq('is_read', false);

        if (!error) {
            fetchNotifications();
        }
    };

    const clearReadNotifications = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { error } = await supabase
            .from('notifications')
            .delete()
            .eq('user_id', user.id)
            .eq('is_read', true);

        if (!error) {
            fetchNotifications();
        }
    };

    const getIconForType = (type: string) => {
        switch (type) {
            case 'task_assigned': return 'assignment';
            case 'meeting_scheduled': return 'event';
            case 'deadline_reminder': return 'alarm';
            default: return 'notifications';
        }
    };

    const getIconColorForType = (type: string) => {
        switch (type) {
            case 'task_assigned': return 'text-blue-500 bg-blue-50 dark:bg-blue-900/20';
            case 'meeting_scheduled': return 'text-red-500 bg-red-50 dark:bg-red-900/20';
            case 'deadline_reminder': return 'text-amber-500 bg-amber-50 dark:bg-amber-900/20';
            default: return 'text-primary bg-primary/10';
        }
    };

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`p-2.5 rounded-full bg-surface-light dark:bg-surface-dark text-gray-500 hover:text-primary shadow-sm hover:shadow transition-all relative cursor-pointer ${hasNew ? 'animate-[shake_0.5s_ease-in-out_infinite]' : ''
                    }`}
            >
                <span className="material-icons-outlined text-xl">notifications_none</span>
                {unreadCount > 0 && (
                    <span className="absolute top-0 right-0 w-4 h-4 bg-red-600 rounded-full border-2 border-white dark:border-gray-800 flex items-center justify-center text-[10px] text-white font-bold">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)}></div>
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden z-20 animate-in fade-in zoom-in duration-200">
                        <div className="bg-gray-50 dark:bg-gray-900/50 px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                            <h3 className="font-bold text-gray-900 dark:text-white">Notifications</h3>
                            <div className="flex gap-3">
                                {unreadCount > 0 && (
                                    <button
                                        onClick={markAllAsRead}
                                        className="text-xs text-primary hover:text-primary-light font-medium transition-colors"
                                    >
                                        Mark all read
                                    </button>
                                )}
                                {notifications.filter(n => n.is_read).length > 0 && (
                                    <button
                                        onClick={clearReadNotifications}
                                        className="text-xs text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 font-medium transition-colors"
                                    >
                                        Clear read
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="max-h-[400px] overflow-y-auto w-full">
                            {notifications.length === 0 ? (
                                <div className="py-12 flex flex-col items-center justify-center text-center">
                                    <div className="w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-3">
                                        <span className="material-icons-outlined text-3xl text-gray-300 dark:text-gray-600">notifications_off</span>
                                    </div>
                                    <p className="text-gray-900 dark:text-white font-medium text-sm">All caught up!</p>
                                    <p className="text-gray-500 dark:text-gray-400 text-xs mt-1">No new notifications right now.</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-50 dark:divide-gray-800/50">
                                    {notifications.map((n) => (
                                        <div
                                            key={n.id}
                                            onClick={() => markAsRead(n.id)}
                                            className={`p-4 transition-colors cursor-pointer flex gap-4 ${n.is_read ? 'bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/50' : 'bg-red-50/50 dark:bg-red-900/10 hover:bg-red-50 dark:hover:bg-red-900/20'}`}
                                        >
                                            <div className="relative shrink-0">
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${getIconColorForType(n.type)}`}>
                                                    <span className="material-icons-outlined text-[20px]">{getIconForType(n.type)}</span>
                                                </div>
                                                {!n.is_read && (
                                                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full border-2 border-white dark:border-gray-800" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0 pt-0.5">
                                                <p className={`text-sm leading-tight mb-1 ${n.is_read ? 'text-gray-600 dark:text-gray-300' : 'font-bold text-gray-900 dark:text-white'}`}>
                                                    {n.title}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mb-1.5 leading-relaxed">
                                                    {n.message}
                                                </p>
                                                <p className="text-[10px] font-medium text-gray-400 dark:text-gray-500 flex items-center gap-1.5">
                                                    <span className="material-icons-outlined text-[10px]">schedule</span>
                                                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
