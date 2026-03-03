"use client";

import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface UserMenuProps {
    profile: {
        name: string | null;
        avatar: string | null;
        role: string | null;
    } | null;
    email?: string;
}

export default function UserMenu({ profile, email }: UserMenuProps) {
    const router = useRouter();
    const supabase = createClient();
    const [isOpen, setIsOpen] = useState(false);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.push("/login");
        router.refresh();
    };

    return (
        <div className="relative">
            <div
                className="flex items-center gap-3 cursor-pointer p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                onClick={() => setIsOpen(!isOpen)}
            >
                {profile?.avatar ? (
                    <img
                        alt="Profile"
                        className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-700 shadow-sm object-cover"
                        src={profile.avatar}
                    />
                ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 border-2 border-white dark:border-gray-800 flex items-center justify-center shadow-sm">
                        <span className="material-icons-round text-gray-500 text-xl">person</span>
                    </div>
                )}
                <div className="hidden lg:block text-sm">
                    <p className="font-bold text-gray-900 dark:text-white leading-tight">{profile?.name || email}</p>
                    <p className="text-gray-500 dark:text-gray-400 text-xs">{profile?.role || 'Member'}</p>
                </div>
                <span className={`material-icons-round text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}>expand_more</span>
            </div>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setIsOpen(false)}
                    ></div>
                    <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 py-2 z-20 animate-in fade-in zoom-in duration-200">
                        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700 mb-1 lg:hidden">
                            <p className="font-bold text-gray-900 dark:text-white text-sm truncate">{profile?.name || email}</p>
                            <p className="text-gray-500 dark:text-gray-400 text-xs">{profile?.role || 'Member'}</p>
                        </div>

                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        >
                            <span className="material-icons-outlined text-lg">logout</span>
                            Logout
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
