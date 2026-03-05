"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

import { TaskStatus, TaskPriority, UserRole, User, Task, Client } from "@/types";
import { useToast } from "@/hooks/useToast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import KanbanBoard from "@/components/KanbanBoard";

export default function TasksPage() {
    const supabase = createClient();
    const { currentUser } = useCurrentUser();
    const [teamMembers, setTeamMembers] = useState<User[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
    const [isAdding, setIsAdding] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [clients, setClients] = useState<Client[]>([]);

    // New Task Form State
    const [newTaskTitle, setNewTaskTitle] = useState("");
    const [newTaskDescription, setNewTaskDescription] = useState("");
    const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>("Medium");
    const [newTaskDueDate, setNewTaskDueDate] = useState("");
    const [newTaskAssigneeId, setNewTaskAssigneeId] = useState("");
    const [newTaskClientId, setNewTaskClientId] = useState("");
    const { notification, showMessage } = useToast();

    const loadData = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Fetch profiles
        const { data: profiles } = await supabase.from('profiles').select('*');
        if (profiles) {
            setTeamMembers(profiles as User[]);
        }

        // Fetch clients (gracefully handle failure if RLS blocks Member)
        try {
            const { data: clientList, error: clientError } = await supabase.from('clients').select('id, name');
            if (clientList) setClients(clientList as Client[]);
        } catch (e) {
            console.log("Could not fetch clients", e);
        }

        // Fetch tasks
        const { data: existingTasks } = await supabase.from('tasks').select(`
            *,
            profiles:assignee_id (name, avatar),
            clients:client_id (name)
        `).order('created_at', { ascending: false });

        if (existingTasks) {
            const todayStr = new Date().toISOString().split('T')[0];

            const mapped = existingTasks.map(t => {
                let currentStatus = t.status as TaskStatus;

                // If the task is pending and the due date is in the past, it's missed
                if (currentStatus === "Pending" && t.due_date && t.due_date < todayStr) {
                    currentStatus = "Missed";
                }

                return {
                    id: t.id,
                    title: t.title,
                    description: t.description || "",
                    due_date: t.due_date,
                    dueDate: t.due_date,
                    status: currentStatus,
                    priority: t.priority as TaskPriority,
                    assignee_id: t.assignee_id,
                    assigneeId: t.assignee_id,
                    assigneeName: (t.profiles as any)?.name || 'Unknown',
                    assigneeAvatar: (t.profiles as any)?.avatar || '',
                    client_id: t.client_id,
                    clientId: t.client_id,
                    clientName: (t.clients as any)?.name,
                    icon: currentStatus === "Missed" ? "warning" : "task",
                    colorClass: "bg-gray-50 text-gray-600"
                };
            });
            setTasks(mapped);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const getStatusColor = (status: TaskStatus) => {
        switch (status) {
            case "Completed": return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
            case "Missed": return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
            case "Pending":
            default: return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
        }
    };

    const getPriorityColor = (priority: TaskPriority) => {
        switch (priority) {
            case "High": return "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800";
            case "Medium": return "text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800";
            case "Low": return "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800";
        }
    }

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim() || !newTaskDueDate || !newTaskAssigneeId || isSubmitting) return;

        setIsSubmitting(true);

        const { data: taskData, error } = await supabase.from('tasks').insert({
            title: newTaskTitle,
            description: newTaskDescription,
            due_date: newTaskDueDate,
            priority: newTaskPriority,
            status: "Pending",
            assignee_id: newTaskAssigneeId,
            client_id: newTaskClientId || null
        }).select().single();

        if (!error && taskData) {
            // Create notification
            await supabase.from('notifications').insert({
                user_id: newTaskAssigneeId,
                title: 'New Task Assigned',
                message: `You have been assigned a new task: ${newTaskTitle}`,
                type: 'task_assigned'
            });

            showMessage("Task added successfully.", "success");
            await loadData();
            setNewTaskTitle("");
            setNewTaskDescription("");
            setNewTaskDueDate("");
            setNewTaskPriority("Medium");
            setNewTaskAssigneeId("");
            setNewTaskClientId("");
            setIsAdding(false);
        } else {
            showMessage("Error adding task: " + (error?.message || "Unknown error"), "error");
        }
        setIsSubmitting(false);
    };

    const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
        // Optimistic UI update
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        const oldTasks = [...tasks];
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));

        const { error } = await supabase
            .from('tasks')
            .update({ status: newStatus })
            .eq('id', taskId);

        if (error) {
            setTasks(oldTasks);
            showMessage("Error updating status: " + error.message, "error");
        } else {
            if (newStatus === 'Completed') {
                showMessage("Task marked as completed!", "success");
            }
            await loadData();
        }
    };

    const cycleStatus = async (id: string, currentStatus: TaskStatus) => {
        let nextStatus: 'Pending' | 'Completed' = "Pending";
        if (currentStatus === "Pending" || currentStatus === "Missed") nextStatus = "Completed";

        await handleStatusChange(id, nextStatus as TaskStatus);
    };

    const markAsCompleted = async (id: string, assigneeId: string, taskTitle: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();

        const { error } = await supabase.from('tasks').update({ status: 'Completed' }).eq('id', id);
        if (!error) {
            // Send notification to assignee
            if (currentUser?.id !== assigneeId) {
                await supabase.from('notifications').insert({
                    user_id: assigneeId,
                    title: 'Task Completed',
                    message: `Admin has marked your task as completed: ${taskTitle}`,
                    type: 'task_assigned' // Reusing task icon for simplicity
                });
            }
            await loadData();
        } else {
            showMessage("Error marking task complete: " + (error?.message || "Unknown error"), "error");
        }
    };

    const deleteTask = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const { error } = await supabase.from('tasks').delete().eq('id', id);
        if (!error) {
            showMessage("Task deleted successfully.", "success");
            setTasks(tasks.filter(t => t.id !== id));
        } else {
            showMessage("Error deleting task: " + error.message, "error");
        }
    };

    if (!currentUser) {
        return <div className="p-8 text-center text-gray-500">Loading tasks...</div>;
    }

    // Role-based filtering is actually handled roughly by RLS policies, 
    // but we can enforce it in the UI layout as well just in case.
    const activeTasks = tasks.filter(t => t.status !== 'Completed');
    const completedTasks = tasks.filter(t => t.status === 'Completed');

    return (
        <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Tasks</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">
                        {currentUser.role === 'Admin' ? 'Manage and assign project tasks.' : 'View and update your assignments.'}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="bg-gray-100 dark:bg-gray-800 p-1 rounded-2xl flex items-center shadow-inner">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-bold transition-all ${viewMode === 'list' ? 'bg-white dark:bg-gray-700 text-red-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                        >
                            <span className="material-icons-round text-lg">list</span>
                            List
                        </button>
                        <button
                            onClick={() => setViewMode('kanban')}
                            className={`px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-bold transition-all ${viewMode === 'kanban' ? 'bg-white dark:bg-gray-700 text-red-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                        >
                            <span className="material-icons-round text-lg">dashboard_customize</span>
                            Kanban
                        </button>
                    </div>
                    {currentUser.role === 'Admin' && (
                        <button
                            onClick={() => setIsAdding(!isAdding)}
                            className="w-full sm:w-auto justify-center px-5 py-2.5 bg-primary hover:bg-primary-light text-white rounded-full font-medium shadow-lg shadow-primary/30 flex items-center gap-2 transition-all"
                        >
                            <span className="material-icons-round text-lg">{isAdding ? 'close' : 'add'}</span>
                            {isAdding ? 'Cancel' : 'Add Task'}
                        </button>
                    )}
                </div>
            </div>

            {isAdding && currentUser.role === 'Admin' && (
                <form onSubmit={handleAddTask} className="mb-8 p-6 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-200 dark:border-gray-700 animate-in slide-in-from-top duration-300">
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-4">Create New Task</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
                        <div className="space-y-1.5 lg:col-span-2">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Task Title <span className="text-red-500">*</span></label>
                            <input
                                type="text"
                                placeholder="What needs to be done?"
                                value={newTaskTitle}
                                onChange={(e) => setNewTaskTitle(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                                required
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Assignee <span className="text-red-500">*</span></label>
                            <select
                                value={newTaskAssigneeId}
                                onChange={(e) => setNewTaskAssigneeId(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                                required
                            >
                                <option value="" disabled>Select team member</option>
                                {teamMembers.map(u => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Due Date <span className="text-red-500">*</span></label>
                            <input
                                type="date"
                                value={newTaskDueDate}
                                onChange={(e) => setNewTaskDueDate(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                                required
                            />
                        </div>
                        <div className="space-y-1.5 lg:col-span-2">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Description</label>
                            <input
                                type="text"
                                placeholder="Additional details..."
                                value={newTaskDescription}
                                onChange={(e) => setNewTaskDescription(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Priority</label>
                            <select
                                value={newTaskPriority}
                                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                                className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-red-600/50 text-gray-900 dark:text-white"
                            >
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">Client</label>
                            <select
                                value={newTaskClientId}
                                onChange={(e) => setNewTaskClientId(e.target.value)}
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
                        disabled={isSubmitting}
                        className="px-6 py-3 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-xl font-bold shadow-lg shadow-red-900/20 flex items-center justify-center gap-2 transition-all w-full md:w-auto ml-auto"
                    >
                        {isSubmitting ? (
                            <span className="material-icons-round text-sm animate-spin">refresh</span>
                        ) : (
                            <span className="material-icons-round text-sm">add_task</span>
                        )}
                        {isSubmitting ? 'Adding...' : 'Create Task'}
                    </button>
                </form>
            )}

            {viewMode === 'kanban' ? (
                <div className="mb-12 overflow-x-auto pb-4">
                    <KanbanBoard tasks={tasks} onStatusChange={handleStatusChange} />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        {/* Paste original content here */}
                        <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Active Tasks</h3>
                            </div>

                            <div className="space-y-4">
                                {activeTasks.length === 0 ? (
                                    <div className="text-center py-12 text-gray-500 text-sm">
                                        {currentUser.role === 'Admin' ? 'No active tasks found. Create one above!' : "You're all caught up! No active tasks assigned to you."}
                                    </div>
                                ) : (
                                    activeTasks.map(task => (
                                        <div key={task.id} className="flex flex-col sm:flex-row gap-4 p-4 border border-gray-100 dark:border-gray-800 rounded-2xl bg-white dark:bg-gray-900/40 hover:border-gray-300 dark:hover:border-gray-600 transition-all group relative">

                                            {/* Status Toggle Button */}
                                            <button
                                                onClick={() => cycleStatus(task.id, task.status)}
                                                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105 ${getStatusColor(task.status).replace('bg-', 'bg-opacity-20 bg-')}`}
                                                title="Click to cycle status"
                                            >
                                                <span className="material-icons-round text-2xl">{task.status === 'Completed' ? 'check_circle' : task.icon}</span>
                                            </button>

                                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-1">
                                                    <h4 className={`text-base font-bold truncate ${task.status === 'Completed' ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                                                        {task.title}
                                                    </h4>
                                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                        {task.clientName && (
                                                            <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
                                                                <span className="material-icons-round text-xs">business</span>
                                                                {task.clientName}
                                                            </span>
                                                        )}
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border ${getPriorityColor(task.priority)}`}>
                                                            {task.priority}
                                                        </span>
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${getStatusColor(task.status)}`}>
                                                            {task.status}
                                                        </span>
                                                    </div>
                                                </div>

                                                {task.description && (
                                                    <p className={`text-xs mb-3 line-clamp-2 ${task.status === 'Completed' ? 'text-gray-400/50' : 'text-gray-500 dark:text-gray-400'}`}>
                                                        {task.description}
                                                    </p>
                                                )}

                                                <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-100 dark:border-gray-800/50">
                                                    <div className="flex items-center gap-2">
                                                        <img src={task.assigneeAvatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"} alt={task.assigneeName} className="w-6 h-6 rounded-full object-cover border border-gray-200 dark:border-gray-700" title={`Assigned to ${task.assigneeName}`} />
                                                        <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">{task.assigneeName}</span>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        {currentUser?.role === 'Admin' && task.status !== 'Completed' && (
                                                            <button
                                                                onClick={(e) => markAsCompleted(task.id, task.assignee_id, task.title, e)}
                                                                className="text-[10px] font-bold text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 px-2 py-1 rounded transition-colors flex items-center gap-1 uppercase tracking-wider"
                                                            >
                                                                <span className="material-icons-round text-xs">done_all</span>
                                                                Mark Complete
                                                            </button>
                                                        )}
                                                        <div className="flex items-center gap-1.5 text-gray-400">
                                                            <span className="material-icons-round text-[14px]">event</span>
                                                            <span className="text-[11px] font-medium">{new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Admin Delete Button */}
                                            {currentUser?.role === 'Admin' && (
                                                <button
                                                    onClick={(e) => deleteTask(task.id, e)}
                                                    className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 p-1.5 bg-white dark:bg-gray-800 text-gray-400 hover:text-red-500 border border-gray-200 dark:border-gray-700 shadow-sm transition-all rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 z-10"
                                                    title="Delete task"
                                                >
                                                    <span className="material-icons-round text-sm">delete</span>
                                                </button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0">
                                        <span className="material-icons-round text-lg">check_circle</span>
                                    </div>
                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">Completed Tasks</h3>
                                </div>
                                <span className="text-xs font-bold px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-lg">
                                    {completedTasks.length}
                                </span>
                            </div>

                            <div className="space-y-4">
                                {completedTasks.length === 0 ? (
                                    <div className="text-center py-8 text-gray-500 text-sm">
                                        No completed tasks yet.
                                    </div>
                                ) : (
                                    completedTasks.map(task => (
                                        <div key={task.id} className="flex flex-col sm:flex-row gap-4 p-4 border border-gray-100 dark:border-gray-800 rounded-2xl bg-gray-50/50 dark:bg-gray-900/20 transition-all opacity-80">

                                            <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 bg-green-50 dark:bg-green-900/10 text-green-500 dark:text-green-400">
                                                <span className="material-icons-round text-2xl">check_circle</span>
                                            </div>

                                            <div className="flex-1 min-w-0 flex flex-col justify-center">
                                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-1">
                                                    <h4 className="text-base font-bold truncate text-gray-500 line-through dark:text-gray-400">
                                                        {task.title}
                                                    </h4>
                                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                        {task.clientName && (
                                                            <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 opacity-60">
                                                                <span className="material-icons-round text-xs">business</span>
                                                                {task.clientName}
                                                            </span>
                                                        )}
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border ${getPriorityColor(task.priority)} opacity-60`}>
                                                            {task.priority}
                                                        </span>
                                                    </div>
                                                </div>

                                                {task.description && (
                                                    <p className="text-xs mb-3 line-clamp-2 text-gray-400 dark:text-gray-500">
                                                        {task.description}
                                                    </p>
                                                )}

                                                <div className="flex items-center justify-between mt-auto pt-3 border-t border-gray-100 dark:border-gray-800/50 opacity-80">
                                                    <div className="flex items-center gap-2">
                                                        <img src={task.assigneeAvatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"} alt={task.assigneeName} className="w-6 h-6 rounded-full object-cover border border-gray-200 dark:border-gray-700 grayscale" title={`Assigned to ${task.assigneeName}`} />
                                                        <span className="text-[11px] font-medium text-gray-500">{task.assigneeName}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-gray-400">
                                                        <span className="material-icons-round text-[14px]">event</span>
                                                        <span className="text-[11px] font-medium">{new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <div className="bg-surface-light dark:bg-surface-dark rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 flex flex-col items-center justify-center">
                            <div className="w-full text-left mb-4">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Task Summary</h3>
                                {currentUser?.role !== 'Admin' && <p className="text-xs text-gray-500 mt-1">Showing your personal load</p>}
                            </div>

                            <div className="w-full space-y-4">
                                <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700">
                                    <span className="text-sm text-gray-600 dark:text-gray-400">Total Tasks</span>
                                    <span className="font-bold text-gray-900 dark:text-white">{tasks.length}</span>
                                </div>
                                <div className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-900/10 rounded-xl border border-green-100 dark:border-green-900/30">
                                    <span className="text-sm text-green-700 dark:text-green-400">Completed</span>
                                    <span className="font-bold text-green-700 dark:text-green-400">{completedTasks.length}</span>
                                </div>
                                <div className="flex justify-between items-center p-3 bg-red-50 dark:bg-red-900/10 rounded-xl border border-red-100 dark:border-red-900/30">
                                    <span className="text-sm text-red-700 dark:text-red-400">Missed</span>
                                    <span className="font-bold text-red-700 dark:text-red-400">{tasks.filter(t => t.status === 'Missed').length}</span>
                                </div>
                                <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700">
                                    <span className="text-sm text-gray-600 dark:text-gray-400">Pending</span>
                                    <span className="font-bold text-gray-900 dark:text-white">{tasks.filter(t => t.status === 'Pending').length}</span>
                                </div>
                            </div>

                            {tasks.length > 0 && (
                                <div className="w-full mt-6">
                                    <div className="flex justify-between text-xs mb-1.5 font-medium">
                                        <span className="text-gray-500">Completion Progress</span>
                                        <span className="text-primary">{Math.round((completedTasks.length / tasks.length) * 100)}%</span>
                                    </div>
                                    <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-primary transition-all duration-500"
                                            style={{ width: `${(completedTasks.length / tasks.length) * 100}%` }}
                                        ></div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
