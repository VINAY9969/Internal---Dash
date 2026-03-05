"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/useToast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { TaskStatus, User, Task, Client } from "@/types";

interface MemberAssignment {
    id: string;
    userId: string;
    name: string;
    task: string;
    status: TaskStatus;
    avatar: string;
    clientName?: string;
}

export default function TeamPage() {
    const supabase = createClient();
    const router = useRouter();
    const { currentUser, isAdmin, loading: userLoading } = useCurrentUser();
    const { notification, showMessage } = useToast();

    const [teamMembers, setTeamMembers] = useState<User[]>([]);
    const [members, setMembers] = useState<MemberAssignment[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);

    const [newMemberId, setNewMemberId] = useState("");
    const [newMemberTask, setNewMemberTask] = useState("");
    const [newMemberClientId, setNewMemberClientId] = useState("");

    const loadData = async () => {
        setLoading(true);
        // Fetch profiles
        const { data: profiles } = await supabase.from('profiles').select('*');
        if (profiles) {
            setTeamMembers(profiles.filter((p: any) => p.role === 'Member') as User[]);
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
                status: t.status as TaskStatus,
                avatar: (t.profiles as any)?.avatar || '',
                clientName: (t.clients as any)?.name
            }));
            setMembers(mapped);
        }
        setLoading(false);
    };

    useEffect(() => {
        if (!userLoading) {
            if (!isAdmin) {
                router.replace('/');
            } else {
                loadData();
            }
        }
    }, [isAdmin, userLoading, router]);

    const getStatusColor = (status: TaskStatus) => {
        switch (status) {
            case "Completed": return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
            case "Missed": return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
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
            due_date: new Date().toISOString().split('T')[0],
            status: "Pending",
            priority: "Medium",
            client_id: newMemberClientId || null
        }).select().single();

        if (!error && taskData) {
            await supabase.from('notifications').insert({
                user_id: newMemberId,
                title: 'New Task Assignment',
                message: `You have new assignment: ${newMemberTask}`,
                type: 'task_assigned'
            });

            showMessage("Task assigned successfully.", "success");
            await loadData();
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

    if (userLoading || loading) {
        return <div className="p-8 text-center text-gray-500">Loading team data...</div>;
    }

    if (!isAdmin) return null;

    return (
        <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Team</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Manage team members and their assignments.</p>
                </div>
                <button
                    onClick={() => setIsAdding(!isAdding)}
                    className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-2xl transition-all shadow-lg shadow-red-900/20 font-semibold w-full md:w-auto mt-2 md:mt-0"
                >
                    <span className="material-icons-round text-lg">{isAdding ? 'close' : 'person_add'}</span>
                    {isAdding ? 'Cancel' : 'Add Assignment'}
                </button>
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

                        {isAdding && (
                            <form onSubmit={handleAddMember} className="mb-8 p-6 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-200 dark:border-gray-700 animate-in slide-in-from-top duration-300">
                                <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-4">New Team Assignment</h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Member</label>
                                        <select
                                            value={newMemberId}
                                            onChange={(e) => setNewMemberId(e.target.value)}
                                            className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                                            required
                                        >
                                            <option value="" disabled>Select member</option>
                                            {teamMembers.map(u => (
                                                <option key={u.id} value={u.id}>{u.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Task Title</label>
                                        <input
                                            type="text"
                                            placeholder="What's the task?"
                                            value={newMemberTask}
                                            onChange={(e) => setNewMemberTask(e.target.value)}
                                            className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Client</label>
                                        <select
                                            value={newMemberClientId}
                                            onChange={(e) => setNewMemberClientId(e.target.value)}
                                            className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                                        >
                                            <option value="">Internal / None</option>
                                            {clients.map(client => (
                                                <option key={client.id} value={client.id}>{client.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold shadow-lg shadow-red-900/20 flex items-center justify-center gap-2 transition-all w-full md:w-auto ml-auto"
                                >
                                    <span className="material-icons-round text-sm">assignment_ind</span>
                                    Assign to Member
                                </button>
                            </form>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {members.length === 0 ? (
                                <div className="col-span-2 text-center py-12 text-gray-500 text-sm italic bg-gray-50/50 dark:bg-gray-800/20 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
                                    No active assignments found.
                                </div>
                            ) : (
                                members.map(member => (
                                    <div key={member.id} className="flex items-start gap-4 p-5 border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900/40 rounded-2xl transition-all hover:border-red-200 dark:hover:border-red-900/30 group relative hover:shadow-lg hover:-translate-y-0.5">
                                        <button
                                            onClick={() => deleteMember(member.id)}
                                            className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 transition-all rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 z-10"
                                            title="Unassign task"
                                        >
                                            <span className="material-icons-round text-sm">close</span>
                                        </button>

                                        <div className="relative">
                                            <img
                                                alt={member.name}
                                                className="w-14 h-14 rounded-2xl object-cover border-2 border-white dark:border-gray-800 shadow-sm"
                                                src={member.avatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"}
                                            />
                                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-white dark:border-gray-900"></span>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-base font-bold text-gray-900 dark:text-white truncate mb-0.5">{member.name}</h4>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1 mb-2">
                                                Working on <span className="text-gray-900 dark:text-gray-200 font-bold">{member.task}</span>
                                            </p>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className={`inline-flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tighter ${getStatusColor(member.status)}`}>
                                                    <span className="material-icons-round text-[10px]">
                                                        {member.status === 'Completed' ? 'check_circle' : 'schedule'}
                                                    </span>
                                                    {member.status}
                                                </span>
                                                {member.clientName && (
                                                    <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
                                                        <span className="material-icons-round text-[10px]">business</span>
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
                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                            <span className="material-icons-round text-red-600">pie_chart</span>
                            Department Load
                        </h3>

                        <div className="space-y-5">
                            <div>
                                <div className="flex justify-between text-xs mb-2 font-bold uppercase tracking-wider text-gray-500">
                                    <span>Engineering</span>
                                    <span className="text-gray-900 dark:text-white">65%</span>
                                </div>
                                <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-700/50 rounded-full overflow-hidden">
                                    <div className="h-full bg-red-600 rounded-full shadow-[0_0_10px_rgba(220,38,38,0.3)] w-[65%]"></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs mb-2 font-bold uppercase tracking-wider text-gray-500">
                                    <span>Design</span>
                                    <span className="text-gray-900 dark:text-white">40%</span>
                                </div>
                                <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-700/50 rounded-full overflow-hidden">
                                    <div className="h-full bg-pink-500 rounded-full shadow-[0_0_10px_rgba(236,72,153,0.3)] w-[40%]"></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-xs mb-2 font-bold uppercase tracking-wider text-gray-500">
                                    <span>Marketing</span>
                                    <span className="text-gray-900 dark:text-white">20%</span>
                                </div>
                                <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-700/50 rounded-full overflow-hidden">
                                    <div className="h-full bg-amber-400 rounded-full shadow-[0_0_10px_rgba(251,191,36,0.3)] w-[20%]"></div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-700">
                            <p className="text-[10px] text-gray-500 leading-relaxed italic">
                                * Load is calculated based on active task count and complexity per department.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
