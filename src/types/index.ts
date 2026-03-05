export type TaskStatus = "Pending" | "Missed" | "Completed";
export type TaskPriority = "Low" | "Medium" | "High";
export type UserRole = "Admin" | "Member";

export interface User {
    id: string;
    name: string;
    role: UserRole;
    avatar: string | null;
}

export interface Profile extends User { }

export interface Task {
    id: string;
    title: string;
    description: string;
    due_date: string;
    dueDate?: string; // App UI uses camelCase in some places
    status: TaskStatus;
    priority: TaskPriority;
    assignee_id: string;
    assigneeId?: string; // App UI uses camelCase in some places
    assigneeName?: string;
    assigneeAvatar?: string;
    client_id: string | null;
    clientId?: string | null; // App UI uses camelCase in some places
    clientName?: string;
    icon?: string;
    colorClass?: string;
    profiles?: Profile;
    clients?: Client;
}

export interface Client {
    id: string;
    name: string;
    email: string | null;
    company: string | null;
    phone?: string | null;
    address?: string | null;
    description: string | null;
    created_at: string;
}

export interface Meeting {
    id: string;
    title: string;
    description: string | null;
    link: string;
    scheduled_at: string;
    created_by: string;
    created_at: string;
}

export interface Notification {
    id: string;
    user_id: string;
    title: string;
    message: string;
    type: string;
    is_read: boolean;
    created_at: string;
}
