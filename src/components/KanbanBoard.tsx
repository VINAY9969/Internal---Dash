"use client";

import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Task, TaskStatus } from "@/types";
import { format } from "date-fns";

interface KanbanBoardProps {
    tasks: Task[];
    onStatusChange: (taskId: string, newStatus: TaskStatus) => Promise<void>;
}

const COLUMNS: { id: TaskStatus; title: string; color: string; icon: string }[] = [
    { id: "Pending", title: "Pending", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", icon: "schedule" },
    { id: "Missed", title: "Missed", color: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300", icon: "warning" },
    { id: "Completed", title: "Completed", color: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300", icon: "check_circle" }
];

export default function KanbanBoard({ tasks, onStatusChange }: KanbanBoardProps) {
    const onDragEnd = (result: DropResult) => {
        const { destination, source, draggableId } = result;

        if (!destination) return;
        if (destination.droppableId === source.droppableId && destination.index === source.index) return;

        onStatusChange(draggableId, destination.droppableId as TaskStatus);
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case "High": return "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20";
            case "Medium": return "text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20";
            case "Low": return "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20";
            default: return "text-gray-600 bg-gray-50";
        }
    };

    return (
        <DragDropContext onDragEnd={onDragEnd}>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-[500px]">
                {COLUMNS.map((column) => (
                    <div key={column.id} className="flex flex-col bg-gray-50/50 dark:bg-gray-900/20 rounded-3xl p-4 border border-gray-100 dark:border-gray-800">
                        <div className="flex items-center justify-between mb-4 px-2">
                            <div className="flex items-center gap-2">
                                <span className={`material-icons-round text-lg ${column.id === 'Completed' ? 'text-green-500' : column.id === 'Missed' ? 'text-red-500' : 'text-gray-400'}`}>
                                    {column.icon}
                                </span>
                                <h3 className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-xs">{column.title}</h3>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700 text-gray-500">
                                {tasks.filter(t => t.status === column.id).length}
                            </span>
                        </div>

                        <Droppable droppableId={column.id}>
                            {(provided, snapshot) => (
                                <div
                                    {...provided.droppableProps}
                                    ref={provided.innerRef}
                                    className={`flex-1 space-y-3 min-h-[150px] transition-colors rounded-2xl ${snapshot.isDraggingOver ? 'bg-gray-100/50 dark:bg-gray-800/30' : ''}`}
                                >
                                    {tasks.filter(t => t.status === column.id).map((task, index) => (
                                        <Draggable key={task.id} draggableId={task.id} index={index}>
                                            {(provided, snapshot) => (
                                                <div
                                                    ref={provided.innerRef}
                                                    {...provided.draggableProps}
                                                    {...provided.dragHandleProps}
                                                    className={`bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm transition-all ${snapshot.isDragging ? 'shadow-xl ring-2 ring-primary scale-[1.02] z-50' : 'hover:shadow-md'}`}
                                                >
                                                    <div className="flex items-start justify-between gap-2 mb-2">
                                                        <h4 className={`text-sm font-bold leading-tight ${task.status === 'Completed' ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                                                            {task.title}
                                                        </h4>
                                                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${getPriorityColor(task.priority)}`}>
                                                            {task.priority}
                                                        </span>
                                                    </div>

                                                    {task.clientName && (
                                                        <div className="flex items-center gap-1 mb-3">
                                                            <span className="material-icons-round text-[12px] text-purple-500">business</span>
                                                            <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-tight">{task.clientName}</span>
                                                        </div>
                                                    )}

                                                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-50 dark:border-gray-700/50">
                                                        <div className="flex items-center gap-1.5">
                                                            <img
                                                                src={task.assigneeAvatar || "https://upload.wikimedia.org/wikipedia/commons/7/7c/Profile_avatar_placeholder_large.png"}
                                                                alt={task.assigneeName}
                                                                className="w-5 h-5 rounded-full border border-gray-100 dark:border-gray-700 object-cover"
                                                            />
                                                            <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">{task.assigneeName}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1 text-gray-400">
                                                            <span className="material-icons-round text-[12px]">calendar_today</span>
                                                            <span className="text-[10px] font-medium">
                                                                {task.due_date ? format(new Date(task.due_date), "MMM d") : 'No date'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </Draggable>
                                    ))}
                                    {provided.placeholder}
                                </div>
                            )}
                        </Droppable>
                    </div>
                ))}
            </div>
        </DragDropContext>
    );
}
