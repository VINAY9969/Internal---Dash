"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";

// Define Types based on DB schema
type TaskStatus = "Pending" | "Missed" | "Completed";
type TaskPriority = "Low" | "Medium" | "High";

interface Profile {
    id: string;
    name: string;
    avatar: string;
    role: "Admin" | "Member";
}

interface Client {
    id: string;
    name: string;
    company: string;
}

interface Task {
    id: string;
    status: TaskStatus;
    priority: TaskPriority;
    due_date: string;
    assignee_id: string;
    client_id: string;
    profiles?: Profile;
    clients?: Client;
}

interface Meeting {
    id: string;
    scheduled_at: string;
}

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    created_at: string;
}

export default function AnalyticsPage() {
    const supabase = createClient();
    const router = useRouter();

    const [loading, setLoading] = useState(true);

    // Core Metrics
    const [totalTasks, setTotalTasks] = useState(0);
    const [completionRate, setCompletionRate] = useState(0);
    const [missedCount, setMissedCount] = useState(0);
    const [upcomingMeetings, setUpcomingMeetings] = useState(0);

    // Breakdowns
    const [statusBreakdown, setStatusBreakdown] = useState({ completed: 0, pending: 0, missed: 0 });
    const [priorityBreakdown, setPriorityBreakdown] = useState({ high: 0, medium: 0, low: 0 });

    // Summaries
    const [teamPerformance, setTeamPerformance] = useState<any[]>([]);
    const [clientSummary, setClientSummary] = useState<any[]>([]);
    const [recentActivity, setRecentActivity] = useState<Notification[]>([]);

    useEffect(() => {
        const fetchAnalytics = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
                if (profile?.role !== 'Admin') {
                    router.replace('/');
                    return;
                }
            } else {
                return;
            }

            const todayStr = new Date().toISOString().split('T')[0];
            const nowIso = new Date().toISOString();

            // 1. Fetch Tasks with Relations
            const { data: tasksData } = await supabase.from('tasks').select(`
                id, status, priority, due_date, assignee_id, client_id,
                profiles:assignee_id(id, name, avatar),
                clients:client_id(id, name, company)
            `);

            const tasks = (tasksData || []) as any as Task[];

            // 2. Fetch Meetings
            const { data: meetings } = await supabase.from('meetings').select('id, scheduled_at').gt('scheduled_at', nowIso);

            // 3. Fetch Recent Notifications
            const { data: notificationsData } = await supabase.from('notifications')
                .select('id, type, title, message, created_at')
                .order('created_at', { ascending: false })
                .limit(5);

            setRecentActivity(notificationsData || []);
            setUpcomingMeetings(meetings?.length || 0);

            // --- Process Tasks ---

            let completed = 0;
            let pending = 0;
            let missed = 0;

            let high = 0;
            let medium = 0;
            let low = 0;

            const teamMap: Record<string, { profile: Profile; assigned: number; completed: number; missed: number }> = {};
            const clientMap: Record<string, { client: Client; assigned: number; completed: number }> = {};

            tasks.forEach(t => {
                let currentStatus = t.status as TaskStatus;
                if (currentStatus === "Pending" && t.due_date && t.due_date < todayStr) {
                    currentStatus = "Missed";
                }

                // Status counts
                if (currentStatus === "Completed") completed++;
                else if (currentStatus === "Pending") pending++;
                else missed++;

                // Priority counts
                if (t.priority === "High") high++;
                else if (t.priority === "Medium") medium++;
                else low++;

                // Team Performance
                if (t.assignee_id && t.profiles) {
                    if (!teamMap[t.assignee_id]) {
                        teamMap[t.assignee_id] = { profile: t.profiles, assigned: 0, completed: 0, missed: 0 };
                    }
                    teamMap[t.assignee_id].assigned++;
                    if (currentStatus === "Completed") teamMap[t.assignee_id].completed++;
                    if (currentStatus === "Missed") teamMap[t.assignee_id].missed++;
                }

                // Client Summary
                if (t.client_id && t.clients) {
                    if (!clientMap[t.client_id]) {
                        clientMap[t.client_id] = { client: t.clients, assigned: 0, completed: 0 };
                    }
                    clientMap[t.client_id].assigned++;
                    if (currentStatus === "Completed") clientMap[t.client_id].completed++;
                }
            });

            const total = tasks.length;
            const rate = total === 0 ? 0 : Math.round((completed / total) * 100);

            setTotalTasks(total);
            setCompletionRate(rate);
            setMissedCount(missed);
            setStatusBreakdown({ completed, pending, missed });
            setPriorityBreakdown({ high, medium, low });

            // Convert maps to sorted arrays
            const teamArr = Object.values(teamMap).map(tm => ({
                ...tm,
                rate: tm.assigned === 0 ? 0 : Math.round((tm.completed / tm.assigned) * 100)
            })).sort((a, b) => b.completed - a.completed);
            setTeamPerformance(teamArr);

            const clientArr = Object.values(clientMap).sort((a, b) => b.assigned - a.assigned);
            setClientSummary(clientArr);

            setLoading(false);
        };

        fetchAnalytics();
    }, [router]);

    // Stroke dash calculations for circular progress (Task Completion Rate)
    const radius = 60;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (completionRate / 100) * circumference;

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case 'task_assigned': return { icon: 'assignment', color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' };
            case 'meeting_scheduled': return { icon: 'event', color: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20' };
            default: return { icon: 'notifications', color: 'text-gray-500 bg-gray-50 dark:bg-gray-800' };
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-500">Loading analytics...</div>;
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Analytics</h1>
                <p className="text-gray-500 dark:text-gray-400 mt-1">Real-time insights across your tasks, team, and clients.</p>
            </div>

            {/* Section 1 — Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
                    <div className="flex justify-between items-start mb-4">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                            <span className="material-icons-round text-xl">fact_check</span>
                        </div>
                    </div>
                    <div>
                        <h3 className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-1">Total Tasks Created</h3>
                        <div className="text-3xl font-bold text-gray-900 dark:text-white">{totalTasks}</div>
                    </div>
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
                    <div className="flex justify-between items-start mb-4">
                        <div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 flex items-center justify-center">
                            <span className="material-icons-round text-xl">done_all</span>
                        </div>
                    </div>
                    <div>
                        <h3 className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-1">Completion Rate</h3>
                        <div className="text-3xl font-bold text-gray-900 dark:text-white">{completionRate}%</div>
                    </div>
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
                    <div className="flex justify-between items-start mb-4">
                        <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex items-center justify-center">
                            <span className="material-icons-round text-xl">warning</span>
                        </div>
                    </div>
                    <div>
                        <h3 className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-1">Missed Deadlines</h3>
                        <div className="text-3xl font-bold text-gray-900 dark:text-white">{missedCount}</div>
                    </div>
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
                    <div className="flex justify-between items-start mb-4">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                            <span className="material-icons-round text-xl">event</span>
                        </div>
                    </div>
                    <div>
                        <h3 className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-1">Upcoming Meetings</h3>
                        <div className="text-3xl font-bold text-gray-900 dark:text-white">{upcomingMeetings}</div>
                    </div>
                </div>
            </div>

            {/* Section 2 — Task Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Task Status Distribution</h3>

                    {totalTasks === 0 ? (
                        <div className="text-sm text-gray-400">No tasks to display</div>
                    ) : (
                        <div className="space-y-6">
                            {/* Horizontal Stacked Bar */}
                            <div className="w-full h-6 rounded-full overflow-hidden flex shadow-inner border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800">
                                <div className="h-full bg-green-500 transition-all duration-1000" style={{ width: `${(statusBreakdown.completed / totalTasks) * 100}%` }}></div>
                                <div className="h-full bg-gray-400 dark:bg-gray-500 transition-all duration-1000" style={{ width: `${(statusBreakdown.pending / totalTasks) * 100}%` }}></div>
                                <div className="h-full bg-red-500 transition-all duration-1000" style={{ width: `${(statusBreakdown.missed / totalTasks) * 100}%` }}></div>
                            </div>

                            {/* Legend / Stats */}
                            <div className="grid grid-cols-3 gap-4">
                                <div className="text-center p-3 bg-green-50 dark:bg-green-900/10 rounded-xl border border-green-100 dark:border-green-900/30">
                                    <div className="text-xl font-bold text-green-700 dark:text-green-500">{statusBreakdown.completed}</div>
                                    <div className="text-xs font-medium text-green-600/80 dark:text-green-400/80 mt-1 uppercase tracking-wider">Completed</div>
                                </div>
                                <div className="text-center p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700">
                                    <div className="text-xl font-bold text-gray-700 dark:text-gray-300">{statusBreakdown.pending}</div>
                                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-wider">Pending</div>
                                </div>
                                <div className="text-center p-3 bg-red-50 dark:bg-red-900/10 rounded-xl border border-red-100 dark:border-red-900/30">
                                    <div className="text-xl font-bold text-red-700 dark:text-red-500">{statusBreakdown.missed}</div>
                                    <div className="text-xs font-medium text-red-600/80 dark:text-red-400/80 mt-1 uppercase tracking-wider">Missed</div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Tasks by Priority</h3>

                    {totalTasks === 0 ? (
                        <div className="text-sm text-gray-400">No tasks to display</div>
                    ) : (
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center justify-between p-4 rounded-xl border border-red-100 dark:border-red-900/30 bg-red-50/50 dark:bg-red-900/10">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center">
                                        <span className="material-icons-round text-sm">priority_high</span>
                                    </div>
                                    <span className="font-semibold text-gray-900 dark:text-white">High Priority</span>
                                </div>
                                <span className="text-xl font-bold text-red-600 dark:text-red-400">{priorityBreakdown.high}</span>
                            </div>

                            <div className="flex items-center justify-between p-4 rounded-xl border border-yellow-100 dark:border-yellow-900/30 bg-yellow-50/50 dark:bg-yellow-900/10">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400 flex items-center justify-center">
                                        <span className="material-icons-round text-sm">drag_handle</span>
                                    </div>
                                    <span className="font-semibold text-gray-900 dark:text-white">Medium Priority</span>
                                </div>
                                <span className="text-xl font-bold text-yellow-600 dark:text-yellow-400">{priorityBreakdown.medium}</span>
                            </div>

                            <div className="flex items-center justify-between p-4 rounded-xl border border-blue-100 dark:border-blue-900/30 bg-blue-50/50 dark:bg-blue-900/10">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                        <span className="material-icons-round text-sm">low_priority</span>
                                    </div>
                                    <span className="font-semibold text-gray-900 dark:text-white">Low Priority</span>
                                </div>
                                <span className="text-xl font-bold text-blue-600 dark:text-blue-400">{priorityBreakdown.low}</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Section 3 & 4 — Team & Clients */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Team Performance Table */}
                <div className="lg:col-span-2 bg-surface-light dark:bg-surface-dark rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col">
                    <div className="p-6 border-b border-gray-100 dark:border-gray-800">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Team Performance</h3>
                        <p className="text-xs text-gray-400 mt-1 md:hidden">← Swipe table to view more</p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50/50 dark:bg-gray-800/30 text-gray-500 dark:text-gray-400 uppercase tracking-wider text-[11px] font-semibold border-b border-gray-100 dark:border-gray-800">
                                <tr>
                                    <th className="px-6 py-4">Member</th>
                                    <th className="px-6 py-4 text-center">Assigned</th>
                                    <th className="px-6 py-4 text-center">Completed</th>
                                    <th className="px-6 py-4 text-center">Missed</th>
                                    <th className="px-6 py-4">Success Rate</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
                                {teamPerformance.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-8 text-center text-gray-400">No active team task data available.</td>
                                    </tr>
                                ) : (
                                    teamPerformance.map(tp => (
                                        <tr key={tp.profile.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <img src={tp.profile.avatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"} alt={tp.profile.name} className="w-8 h-8 rounded-full object-cover border border-gray-200 dark:border-gray-700" />
                                                    <span className="font-semibold text-gray-900 dark:text-white">{tp.profile.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center font-medium text-gray-600 dark:text-gray-300">{tp.assigned}</td>
                                            <td className="px-6 py-4 text-center font-bold text-green-600 dark:text-green-400">{tp.completed}</td>
                                            <td className="px-6 py-4 text-center font-bold text-red-600 dark:text-red-400">{tp.missed}</td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                                        <div className={`h-full ${tp.rate >= 80 ? 'bg-green-500' : tp.rate >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${tp.rate}%` }}></div>
                                                    </div>
                                                    <span className="font-bold text-gray-900 dark:text-white min-w-[32px]">{tp.rate}%</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Client Summary */}
                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Client Distribution</h3>

                    <div className="flex-1 space-y-4">
                        {clientSummary.length === 0 ? (
                            <div className="text-center py-8 text-gray-400 text-sm">No client task data available.</div>
                        ) : (
                            clientSummary.map(cs => (
                                <div key={cs.client.id} className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/20 flex flex-col gap-3">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <div className="font-bold text-gray-900 dark:text-white">{cs.client.name}</div>
                                            <div className="text-xs text-gray-500">{cs.client.company}</div>
                                        </div>
                                        <span className="text-xs font-bold px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-md">
                                            {cs.assigned} Tasks
                                        </span>
                                    </div>

                                    <div className="flex justify-between text-xs border-t border-gray-200 dark:border-gray-800 pt-2 mt-1">
                                        <span className="text-green-600 dark:text-green-400 font-medium">{cs.completed} Completed</span>
                                        <span className="text-gray-500">{cs.assigned - cs.completed} Remaining</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

            </div>

            {/* Section 5 — Recent Notifications Activity Feed */}
            <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2 mb-6">
                    <span className="material-icons-round text-primary">history</span>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">Recent Activity</h3>
                </div>

                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-200 dark:before:via-gray-800 before:to-transparent">
                    {recentActivity.length === 0 ? (
                        <div className="text-center text-sm text-gray-400 relative z-10 py-6">No recent activity found.</div>
                    ) : (
                        recentActivity.map((notification, idx) => {
                            const { icon, color } = getNotificationIcon(notification.type);
                            const date = new Date(notification.created_at);

                            return (
                                <div key={notification.id} className="relative flex items-start md:items-center gap-4 md:gap-0 md:justify-normal md:odd:flex-row-reverse group is-active">
                                    <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white dark:border-gray-900 bg-white dark:bg-gray-900 text-primary shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                                        <span className={`material-icons-round text-sm w-full h-full flex justify-center items-center rounded-full ${color}`}>{icon}</span>
                                    </div>
                                    <div className="flex-1 md:w-[calc(50%-2.5rem)] md:flex-none p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900/40 shadow-sm transition-transform hover:-translate-y-1">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                                            <h4 className="font-bold text-sm text-gray-900 dark:text-white">{notification.title}</h4>
                                            <time className="text-[10px] w-fit font-medium text-gray-500 bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded-full">{date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                                        </div>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{notification.message}</p>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>
            </div>

        </div>
    );
}
