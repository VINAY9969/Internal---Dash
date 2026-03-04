"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { useState, useEffect } from "react";

export default function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const [userRole, setUserRole] = useState<string | null>(null);

    useEffect(() => {
        const fetchRole = async () => {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
                if (profile) {
                    setUserRole(profile.role);
                }
            }
        };
        fetchRole();
    }, []);

    const handleLogout = async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push("/login");
        router.refresh();
    };

    return (
        <>
            {/* Desktop Sidebar (Hidden on Mobile) */}
            <aside className="w-64 bg-sidebar-bg text-white border-r border-gray-800 flex flex-col hidden md:flex z-50 transition-colors duration-200 h-full">
                <div className="p-6 flex flex-col h-full justify-between">
                    <div>
                        <div className="flex items-center gap-3 mb-10">
                            <img src="/logo.png" alt="Dashboard Logo" className="h-10 w-auto object-contain" />
                            <span className="text-2xl font-bold tracking-tight text-white">Project V</span>
                        </div>
                        <nav className="space-y-1">
                            <div className="px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Menu</div>
                            <Link
                                href="/"
                                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors group relative ${pathname === "/"
                                    ? "bg-red-600/20 text-red-500 font-semibold border border-red-900/30"
                                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                                    }`}
                            >
                                {pathname === "/" && (
                                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-red-600 rounded-r-full"></span>
                                )}
                                <span className={`material-icons-outlined ${pathname !== "/" && "group-hover:text-red-500 transition-colors"}`}>dashboard</span>
                                <span>Dashboard</span>
                            </Link>
                            <Link
                                href="/tasks"
                                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors group relative ${pathname === "/tasks"
                                    ? "bg-red-600/20 text-red-500 font-semibold border border-red-900/30"
                                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                                    }`}
                            >
                                {pathname === "/tasks" && (
                                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-red-600 rounded-r-full"></span>
                                )}
                                <span className={`material-icons-outlined ${pathname !== "/tasks" && "group-hover:text-red-500 transition-colors"}`}>check_circle</span>
                                <span>Tasks</span>
                            </Link>
                            <Link
                                href="/calendar"
                                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors group relative ${pathname === "/calendar"
                                    ? "bg-primary text-white shadow-lg shadow-primary/20"
                                    : "text-gray-400 hover:bg-white/5 hover:text-white"
                                    }`}
                            >
                                <span className={`material-icons-outlined transition-colors ${pathname === "/calendar" ? "text-white" : "group-hover:text-red-500"}`}>calendar_today</span>
                                <span>Calendar</span>
                                {pathname === "/calendar" && (
                                    <span className="absolute right-2 w-1.5 h-1.5 rounded-full bg-white opacity-50 animate-pulse"></span>
                                )}
                            </Link>
                            {userRole === 'Admin' && (
                                <>
                                    <Link
                                        href="/analytics"
                                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors group relative ${pathname === "/analytics"
                                            ? "bg-red-600/20 text-red-500 font-semibold border border-red-900/30"
                                            : "text-gray-400 hover:bg-white/5 hover:text-white"
                                            }`}
                                    >
                                        {pathname === "/analytics" && (
                                            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-red-600 rounded-r-full"></span>
                                        )}
                                        <span className={`material-icons-outlined ${pathname !== "/analytics" && "group-hover:text-red-500 transition-colors"}`}>bar_chart</span>
                                        <span>Analytics</span>
                                    </Link>
                                    <Link
                                        href="/team"
                                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors group relative ${pathname === "/team"
                                            ? "bg-red-600/20 text-red-500 font-semibold border border-red-900/30"
                                            : "text-gray-400 hover:bg-white/5 hover:text-white"
                                            }`}
                                    >
                                        {pathname === "/team" && (
                                            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-red-600 rounded-r-full"></span>
                                        )}
                                        <span className={`material-icons-outlined ${pathname !== "/team" && "group-hover:text-red-500 transition-colors"}`}>people</span>
                                        <span>Team</span>
                                    </Link>

                                    <Link
                                        href="/clients"
                                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors group relative ${pathname === "/clients"
                                            ? "bg-red-600/20 text-red-500 font-semibold border border-red-900/30"
                                            : "text-gray-400 hover:bg-white/5 hover:text-white"
                                            }`}
                                    >
                                        {pathname === "/clients" && (
                                            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-red-600 rounded-r-full"></span>
                                        )}
                                        <span className={`material-icons-outlined ${pathname !== "/clients" && "group-hover:text-red-500 transition-colors"}`}>business</span>
                                        <span>Clients</span>
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>
                    <nav className="mt-auto space-y-1">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-white/5 hover:text-white transition-colors group cursor-pointer"
                        >
                            <span className="material-icons-outlined group-hover:text-red-500 transition-colors">logout</span>
                            <span>Logout</span>
                        </button>
                    </nav>
                </div>
            </aside>

            {/* Mobile Bottom Navigation (Hidden on Desktop) */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-sidebar-bg border-t border-gray-800 z-50 pb-safe">
                <div className="flex items-center justify-around h-16 px-2">
                    <Link
                        href="/"
                        className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${pathname === "/" ? "text-red-500" : "text-gray-400 hover:text-white"}`}
                    >
                        <span className="material-icons-outlined text-xl">dashboard</span>
                        <span className="text-[10px] font-medium">Dash</span>
                    </Link>
                    <Link
                        href="/tasks"
                        className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${pathname === "/tasks" ? "text-red-500" : "text-gray-400 hover:text-white"}`}
                    >
                        <span className="material-icons-outlined text-xl">check_circle</span>
                        <span className="text-[10px] font-medium">Tasks</span>
                    </Link>
                    <Link
                        href="/calendar"
                        className={`flex flex-col items-center justify-center w-full h-full space-y-1 relative ${pathname === "/calendar" ? "text-primary" : "text-gray-400 hover:text-white"}`}
                    >
                        <span className="material-icons-outlined text-xl">calendar_today</span>
                        <span className="text-[10px] font-medium">Cal</span>
                        {pathname === "/calendar" && (
                            <span className="absolute top-2 right-1/4 w-1.5 h-1.5 rounded-full bg-primary opacity-80"></span>
                        )}
                    </Link>
                    {userRole === 'Admin' && (
                        <>
                            <Link
                                href="/analytics"
                                className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${pathname === "/analytics" ? "text-red-500" : "text-gray-400 hover:text-white"}`}
                            >
                                <span className="material-icons-outlined text-xl">bar_chart</span>
                                <span className="text-[10px] font-medium">Analytics</span>
                            </Link>
                            <Link
                                href="/team"
                                className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${pathname === "/team" ? "text-red-500" : "text-gray-400 hover:text-white"}`}
                            >
                                <span className="material-icons-outlined text-xl">people</span>
                                <span className="text-[10px] font-medium">Team</span>
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </>
    );

}
