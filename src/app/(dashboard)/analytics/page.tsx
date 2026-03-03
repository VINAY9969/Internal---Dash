"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";

export default function AnalyticsPage() {
    const supabase = createClient();
    const router = useRouter();
    const [stats, setStats] = useState({
        totalUsers: 0,
        tasksCompleted: 0,
        totalTasks: 0,
        completionRate: 0
    });

    useEffect(() => {
        const fetchStats = async () => {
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

            // Count users
            const { count: usersCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true });

            // Fetch tasks for stats
            const { data: tasks } = await supabase.from('tasks').select('status');

            const totalTasks = tasks?.length || 0;
            const completed = tasks?.filter(t => t.status === 'Completed').length || 0;
            const rate = totalTasks === 0 ? 0 : Math.round((completed / totalTasks) * 100);

            setStats({
                totalUsers: usersCount || 0,
                tasksCompleted: completed,
                totalTasks,
                completionRate: rate
            });
        };
        fetchStats();
    }, [router]);

    // Stroke dash calculations for circular progress
    const radius = 80;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (stats.completionRate / 100) * circumference;

    return (
        <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Analytics</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Deep dive into your project performance metrics.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="px-5 py-2.5 bg-surface-light dark:bg-surface-dark border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-full font-medium transition-all flex items-center gap-2">
                        <span className="material-icons-round text-sm">download</span>
                        Export Report
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-gradient-to-br from-red-600 to-red-800 text-white rounded-2xl p-6 shadow-lg shadow-red-900/20 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-50">
                        <span className="material-icons-round text-6xl">trending_up</span>
                    </div>
                    <h3 className="text-red-100 mb-2 font-medium relative z-10">Total Revenue</h3>
                    <div className="text-4xl font-bold mb-4 relative z-10">$84,000</div>
                    <div className="inline-flex items-center gap-1 bg-white/20 px-2 py-1 rounded-lg text-xs font-medium backdrop-blur-sm relative z-10">
                        <span className="material-icons-round text-[12px] text-green-300">arrow_upward</span>
                        <span>+12.5% from last month</span>
                    </div>
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
                    <h3 className="text-gray-500 dark:text-gray-400 mb-2 font-medium">Conversion Rate</h3>
                    <div className="text-4xl font-bold text-gray-900 dark:text-white mb-4">4.8%</div>
                    <div className="inline-flex items-center gap-1 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-2 py-1 rounded-lg text-xs font-medium">
                        <span className="material-icons-round text-[12px]">arrow_downward</span>
                        <span>-1.2% from last month</span>
                    </div>
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 relative overflow-hidden">
                    <h3 className="text-gray-500 dark:text-gray-400 mb-2 font-medium">Platform Users</h3>
                    <div className="text-4xl font-bold text-gray-900 dark:text-white mb-4">{stats.totalUsers}</div>
                    <div className="inline-flex items-center gap-1 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 px-2 py-1 rounded-lg text-xs font-medium">
                        <span className="material-icons-round text-[12px]">person</span>
                        <span>Currently Active</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                    <div className="flex items-center justify-between mb-8">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Monthly Traffic Overview</h3>
                        <select className="bg-gray-50 dark:bg-gray-800 border-none text-sm text-gray-600 dark:text-gray-300 rounded-lg py-1.5 focus:ring-0 cursor-pointer outline-none">
                            <option>Last 6 Months</option>
                            <option>This Year</option>
                        </select>
                    </div>

                    {/* Expanded Bar Chart from Dashboard */}
                    <div className="h-64 flex items-end justify-between gap-2 px-2">
                        <div className="w-full h-[40%] bg-pattern-lines rounded-t-xl relative group cursor-pointer transition-all hover:opacity-80">
                            <div className="text-xs text-center mt-3 absolute -bottom-8 w-full text-gray-400">Jan</div>
                        </div>
                        <div className="w-full h-[60%] bg-red-300 dark:bg-red-900 rounded-t-xl relative group cursor-pointer transition-all hover:opacity-80">
                            <div className="text-xs text-center mt-3 absolute -bottom-8 w-full text-gray-400">Feb</div>
                        </div>
                        <div className="w-full h-[30%] bg-pattern-lines rounded-t-xl relative group cursor-pointer transition-all hover:opacity-80">
                            <div className="text-xs text-center mt-3 absolute -bottom-8 w-full text-gray-400">Mar</div>
                        </div>
                        <div className="w-full h-[80%] bg-red-400 dark:bg-red-700 rounded-t-xl relative group cursor-pointer transition-all hover:opacity-80">
                            <div className="text-xs text-center mt-3 absolute -bottom-8 w-full text-gray-400">Apr</div>
                        </div>
                        <div className="w-full h-[95%] bg-primary rounded-t-xl relative group cursor-pointer transition-all hover:opacity-80">
                            <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 shadow-xl px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                                Peak Traffic
                                <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-gray-900 dark:bg-gray-100 rotate-45"></div>
                            </div>
                            <div className="text-xs text-center mt-3 absolute -bottom-8 w-full text-gray-900 dark:text-white font-bold">May</div>
                        </div>
                        <div className="w-full h-[70%] bg-red-500 rounded-t-xl relative group cursor-pointer transition-all hover:opacity-80">
                            <div className="text-xs text-center mt-3 absolute -bottom-8 w-full text-gray-400">Jun</div>
                        </div>
                    </div>
                    <div className="h-8"></div>
                </div>

                <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col items-center justify-center relative overflow-hidden">
                    {/* Radial decorative background */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full pt-[100%] rounded-full bg-gradient-radial from-red-50 dark:from-red-900/10 to-transparent pointer-events-none"></div>

                    <div className="w-full text-left mb-auto absolute top-6 left-6">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Task Completion</h3>
                    </div>

                    <div className="relative mt-12 mb-8">
                        <div className="relative w-64 h-64 overflow-hidden">
                            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 200 200">
                                <circle className="text-gray-100 dark:text-gray-800" strokeWidth="20" stroke="currentColor" fill="transparent" r="80" cx="100" cy="100"></circle>
                                <circle className="text-primary transition-all duration-1000 ease-in-out" strokeWidth="20" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round" stroke="currentColor" fill="transparent" r="80" cx="100" cy="100"></circle>
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-5xl font-bold text-gray-900 dark:text-white">{stats.completionRate}%</span>
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Completed</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 w-full mt-auto">
                        <div className="text-center p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-700">
                            <div className="text-xs text-gray-500 mb-1">Total Tasks</div>
                            <div className="text-lg font-bold text-gray-900 dark:text-white">{stats.totalTasks}</div>
                        </div>
                        <div className="text-center p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-700">
                            <div className="text-xs text-gray-500 mb-1">Finished</div>
                            <div className="text-lg font-bold text-primary">{stats.tasksCompleted}</div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
