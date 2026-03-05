import Sidebar from "@/components/Sidebar";
import UserMenu from "@/components/UserMenu";
import NotificationBell from "@/components/NotificationBell";
import Image from "next/image";
import { createClient } from "@/utils/supabase/server";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default async function DashboardLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // Fetch the profile
    const { data: profile } = await supabase
        .from("profiles")
        .select("name, avatar, role")
        .eq("id", user?.id)
        .single();

    return (
        <div className="flex h-screen overflow-hidden">
            {/* Sidebar */}
            <Sidebar />

            <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
                {/* Header */}
                <header className="h-20 bg-background-light dark:bg-background-dark flex items-center justify-between px-4 md:px-8 py-4 shrink-0 z-10">
                    <div className="flex-1 max-w-lg hidden md:block">
                        <div className="relative group">
                            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                                <span className="material-icons-outlined text-xl">search</span>
                            </span>
                            <input className="block w-full pl-10 pr-12 py-2.5 border-none rounded-full bg-surface-light dark:bg-surface-dark text-sm placeholder-gray-400 text-gray-900 dark:text-white shadow-sm focus:ring-2 focus:ring-primary transition-shadow" placeholder="Search task" type="text" />
                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                <kbd className="inline-flex items-center border border-gray-200 dark:border-gray-600 rounded px-2 text-xs font-sans font-medium text-gray-400 dark:text-gray-500">⌘ F</kbd>
                            </div>
                        </div>
                    </div>
                    <div className="md:hidden flex items-center gap-2">
                        <img src="/logo.png" alt="Dashboard Logo" className="h-8 w-auto object-contain" />
                        <span className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">Project V</span>
                    </div>
                    <div className="flex items-center gap-4 ml-auto md:ml-6">
                        <NotificationBell />
                        <div className="h-8 w-[1px] bg-gray-300 dark:bg-gray-700 mx-1"></div>
                        <UserMenu profile={profile} email={user?.email} />
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto px-4 pb-24 md:px-8 md:pb-8 scroll-smooth">
                    <ErrorBoundary>
                        {children}
                    </ErrorBoundary>
                </div>
            </main>
        </div>
    );
}
