"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";

type MemberStatus = "Completed" | "In Progress" | "Pending";
type UserRole = "Admin" | "Member";

interface User {
    id: string;
    name: string;
    role: UserRole;
    avatar: string;
}

interface Member {
    id: string;
    userId: string;
    name: string;
    task: string;
    status: MemberStatus;
    avatar: string;
    clientName?: string;
}

interface Client {
    id: string;
    name: string;
}

export default function TeamPage() {
    const supabase = createClient();
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [teamMembers, setTeamMembers] = useState<User[]>([]);
    const [members, setMembers] = useState<Member[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [clients, setClients] = useState<Client[]>([]);

    const [newMemberId, setNewMemberId] = useState("");
    const [newMemberTask, setNewMemberTask] = useState("");
    const [newMemberClientId, setNewMemberClientId] = useState("");
    const [notification, setNotification] = useState<{ msg: string, type: 'error' | 'success' } | null>(null);

    const showMessage = (msg: string, type: 'error' | 'success') => {
        setNotification({ msg, type });
        setTimeout(() => setNotification(null), 4000);
    };

    const loadData = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Fetch profiles
        const { data: profiles } = await supabase.from('profiles').select('*');
        if (profiles) {
            const current = profiles.find(p => p.id === user.id);
            if (current?.role !== 'Admin') {
                router.replace('/');
                return;
            }
            setTeamMembers(profiles.filter((p: any) => p.role === 'Member') as User[]);
            setCurrentUser(current as User);
        }

        // Fetch clients
        const { data: clientList } = await supabase.from('clients').select('id, name');
        if (clientList) setClients(clientList as Client[]);

        // Fetch assignments (tasks)
        const { data: tasks } = await supabase.from('tasks').select(`
            id, assignee_id, title, status, client_id,
            profiles!inner (name, avatar, role),
            clients:client_id (name)
        `).eq('profiles.role', 'Member');
        if (tasks) {
            const mapped = tasks.map(t => ({
                id: t.id,
                userId: t.assignee_id,
                name: (t.profiles as any)?.name || 'Unknown',
                task: t.title,
                status: t.status as MemberStatus,
                avatar: (t.profiles as any)?.avatar || '',
                clientName: (t.clients as any)?.name
            }));
            setMembers(mapped);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const getStatusColor = (status: MemberStatus) => {
        switch (status) {
            case "Completed": return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
            case "In Progress": return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300";
            case "Pending":
            default: return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
        }
    };

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newMemberId || !newMemberTask.trim()) return;

        const { data: taskData, error } = await supabase.from('tasks').insert({
            title: newMemberTask,
            assignee_id: newMemberId,
            due_date: new Date().toISOString().split('T')[0], // Give a default due date today
            status: "Pending",
            priority: "Medium",
            client_id: newMemberClientId || null
        }).select().single();

        if (!error && taskData) {
            // Create notification
            await supabase.from('notifications').insert({
                user_id: newMemberId,
                title: 'New Task Assignment',
                message: `You have new assignment: ${newMemberTask} `,
                type: 'task_assigned'
            });

            showMessage("Task assigned successfully.", "success");
            await loadData(); // Reload
            setNewMemberId("");
            setNewMemberTask("");
            setNewMemberClientId("");
            setIsAdding(false);
        } else {
            showMessage("Error assigning task: " + (error?.message || "Unknown error"), "error");
        }
    };

    const deleteMember = async (id: string) => {
        const { error } = await supabase.from('tasks').delete().eq('id', id);
        if (!error) {
            showMessage("Task unassigned successfully.", "success");
            setMembers(members.filter(m => m.id !== id));
        } else {
            showMessage("Failed to unassign task: " + error.message, "error");
        }
    };

    if (!currentUser) {
        return <div className="p-8 text-center">Loading team data...</div>;
    }

    return (
        <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Team</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">
                        {currentUser.role === 'Admin' ? 'Manage team members and their assignments.' : 'View team directory.'}
                    </p>
                </div>
                {currentUser.role === 'Admin' && (
                    <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0">
                        <button
                            onClick={() => setIsAdding(!isAdding)}
                            className="w-full sm:w-auto justify-center px-5 py-2.5 bg-primary hover:bg-primary-light text-white rounded-full font-medium shadow-lg shadow-primary/30 flex items-center gap-2 transition-all"
                        >
                            <span className="material-icons-round text-lg">{isAdding ? 'close' : 'add'}</span>
                            {isAdding ? 'Cancel' : 'Add Member'}
                        </button>
                    </div>
                )}
            </div>

            {/* Notification Banner */}
            {notification && (
                <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 text-sm font-medium transition-all ${notification.type === 'error'
                    ? 'bg-red-50 text-red-600 border border-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/50'
                    : 'bg-green-50 text-green-600 border border-green-100 dark:bg-green-900/20 dark:text-green-400 dark:border-green-900/50'
                    }`}>
                    <span className="material-icons-round">
                        {notification.type === 'error' ? 'error_outline' : 'check_circle'}
                    </span>
                    {notification.msg}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Directory</h3>

                        {isAdding && currentUser.role === 'Admin' && (
                            <form onSubmit={handleAddMember} className="mb-8 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700">
                                <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Add Member to Directory</h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                    <select
                                        value={newMemberId}
                                        onChange={(e) => setNewMemberId(e.target.value)}
                                        className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-gray-900 dark:text-white"
                                        required
                                    >
                                        <option value="" disabled>Select a team member</option>
                                        {teamMembers.map(u => (
                                            <option key={u.id} value={u.id}>{u.name}</option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        placeholder="Assigned Task"
                                        value={newMemberTask}
                                        onChange={(e) => setNewMemberTask(e.target.value)}
                                        className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-gray-900 dark:text-white"
                                        required
                                    />
                                    <select
                                        value={newMemberClientId}
                                        onChange={(e) => setNewMemberClientId(e.target.value)}
                                        className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-gray-900 dark:text-white"
                                    >
                                        <option value="">No Client / Internal</option>
                                        {clients.map(client => (
                                            <option key={client.id} value={client.id}>{client.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-medium shadow-md flex items-center justify-center gap-1 transition-all text-sm w-full md:w-auto hover:scale-[1.02]"
                                >
                                    <span className="material-icons-round text-sm">person_add</span>
                                    Save Member Assignment
                                </button>
                            </form>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {members.length === 0 ? (
                                <div className="col-span-2 text-center py-8 text-gray-500 text-sm">No team members found.</div>
                            ) : (
                                members.map(member => (
                                    <div key={member.id} className="flex items-start gap-4 p-4 border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900/40 rounded-xl transition-all hover:border-gray-300 dark:hover:border-gray-600 group relative">
                                        {currentUser.role === 'Admin' && (
                                            <button
                                                onClick={() => deleteMember(member.id)}
                                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-500 transition-all rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                                                title="Remove member"
                                            >
                                                <span className="material-icons-round text-[14px]">close</span>
                                            </button>
                                        )}

                                        <img
                                            alt={member.name}
                                            className="w-12 h-12 rounded-full object-cover border border-gray-200 dark:border-gray-700 shadow-sm"
                                            src={member.avatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"}
                                        />
                                        <div className="flex-1 min-w-0 pr-6">
                                            <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate mb-1">{member.name}</h4>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed mb-2">
                                                Working on <span className="text-gray-700 dark:text-gray-300 font-medium">{member.task}</span>
                                            </p>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className={`inline - block text - [10px] px - 2 py - 0.5 rounded - full font - medium ${getStatusColor(member.status)} `}>
                                                    {member.status}
                                                </span>
                                                {member.clientName && (
                                                    <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
                                                        <span className="material-icons-round text-xs">business</span>
                                                        {member.clientName}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Department Load</h3>

                        <div className="space-y-4">
                            <div>
                                <div className="flex justify-between text-xs mb-1.5 font-medium">
                                    <span className="text-gray-600 dark:text-gray-300">Engineering</span>
                                    <span className="text-gray-900 dark:text-white">65%</span>
                                </div>
                                <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-red-600 w-[65%]"></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs mb-1.5 font-medium">
                                    <span className="text-gray-600 dark:text-gray-300">Design</span>
                                    <span className="text-gray-900 dark:text-white">40%</span>
                                </div>
                                <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-pink-500 w-[40%]"></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs mb-1.5 font-medium">
                                    <span className="text-gray-600 dark:text-gray-300">Marketing</span>
                                    <span className="text-gray-900 dark:text-white">20%</span>
                                </div>
                                <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-yellow-400 w-[20%]"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
