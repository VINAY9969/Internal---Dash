"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/useToast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Client } from "@/types";

export default function ClientsPage() {
    const supabase = createClient();
    const router = useRouter();
    const { isAdmin, loading: userLoading } = useCurrentUser();
    const { notification, showMessage } = useToast();

    const [clients, setClients] = useState<Client[]>([]);
    const [isAdding, setIsAdding] = useState(false);
    const [loading, setLoading] = useState(true);

    const [newClientName, setNewClientName] = useState("");
    const [newClientEmail, setNewClientEmail] = useState("");
    const [newClientCompany, setNewClientCompany] = useState("");
    const [newClientPhone, setNewClientPhone] = useState("");
    const [newClientAddress, setNewClientAddress] = useState("");
    const [newClientDescription, setNewClientDescription] = useState("");

    const loadClients = async () => {
        setLoading(true);
        const { data } = await supabase
            .from('clients')
            .select('*')
            .order('name');

        if (data) setClients(data as Client[]);
        setLoading(false);
    };

    useEffect(() => {
        if (!userLoading) {
            if (!isAdmin) {
                router.replace('/');
            } else {
                loadClients();
            }
        }
    }, [isAdmin, userLoading, router]);

    const handleAddClient = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newClientName.trim()) return;

        const { error } = await supabase.from('clients').insert({
            name: newClientName,
            email: newClientEmail,
            company: newClientCompany,
            phone: newClientPhone,
            address: newClientAddress,
            description: newClientDescription
        });

        if (!error) {
            showMessage("Client added successfully.", "success");
            await loadClients();
            setNewClientName("");
            setNewClientEmail("");
            setNewClientCompany("");
            setNewClientPhone("");
            setNewClientAddress("");
            setNewClientDescription("");
            setIsAdding(false);
        } else {
            showMessage("Error adding client: " + error.message, "error");
        }
    };

    const handleDeleteClient = async (id: string) => {
        if (!confirm("Are you sure you want to delete this client?")) return;
        const { error } = await supabase.from('clients').delete().eq('id', id);
        if (!error) {
            showMessage("Client deleted successfully.", "success");
            await loadClients();
        } else {
            showMessage("Error deleting client: " + error.message, "error");
        }
    };

    if (userLoading || loading) {
        return <div className="p-8 text-center text-gray-500">Loading clients...</div>;
    }

    if (!isAdmin) return null;

    return (
        <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Clients</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Manage project clients for task assignment.</p>
                </div>
                <button
                    onClick={() => setIsAdding(true)}
                    className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-2xl transition-all shadow-lg shadow-red-900/20 font-semibold w-full md:w-auto mt-2 md:mt-0"
                >
                    <span className="material-icons-outlined">add</span>
                    Add Client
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

            {isAdding && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 rounded-3xl p-8 w-full max-w-md shadow-2xl border border-gray-100 dark:border-gray-700 animate-in zoom-in duration-300 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Add New Client</h2>
                            <button onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
                                <span className="material-icons-outlined">close</span>
                            </button>
                        </div>
                        <form onSubmit={handleAddClient} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Client Name*</label>
                                <input
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-600 outline-none transition-all"
                                    placeholder="e.g. Acme Corp"
                                    value={newClientName}
                                    onChange={(e) => setNewClientName(e.target.value)}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Email</label>
                                    <input
                                        type="email"
                                        className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-600 outline-none transition-all"
                                        placeholder="contact@email.com"
                                        value={newClientEmail}
                                        onChange={(e) => setNewClientEmail(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Phone</label>
                                    <input
                                        className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-600 outline-none transition-all"
                                        placeholder="+1 234 567 890"
                                        value={newClientPhone}
                                        onChange={(e) => setNewClientPhone(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Company</label>
                                <input
                                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-600 outline-none transition-all"
                                    placeholder="e.g. Acme Industries"
                                    value={newClientCompany}
                                    onChange={(e) => setNewClientCompany(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Address</label>
                                <input
                                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-600 outline-none transition-all"
                                    placeholder="123 Main St, City, Country"
                                    value={newClientAddress}
                                    onChange={(e) => setNewClientAddress(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5 ml-1">Description</label>
                                <textarea
                                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-600 outline-none transition-all"
                                    placeholder="Optional description about the client"
                                    value={newClientDescription}
                                    onChange={(e) => setNewClientDescription(e.target.value)}
                                    rows={2}
                                />
                            </div>
                            <button type="submit" className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-red-900/20 transition-all mt-4">
                                Save Client
                            </button>
                        </form>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {clients.map((client) => (
                    <div key={client.id} className="bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 group hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-red-600/10 dark:bg-red-600/20 flex items-center justify-center text-red-600">
                                <span className="material-icons-outlined text-2xl">business</span>
                            </div>
                            <button
                                onClick={() => handleDeleteClient(client.id)}
                                className="p-2 text-gray-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-red-50 dark:hover:bg-red-900/10"
                            >
                                <span className="material-icons-outlined text-sm">delete</span>
                            </button>
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">{client.name}</h3>
                        <p className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-4">{client.company || 'Private Individual'}</p>

                        {client.description && (
                            <p className="text-gray-600 dark:text-gray-300 text-sm mb-4 line-clamp-2 italic">
                                "{client.description}"
                            </p>
                        )}

                        <div className="space-y-3 border-t border-gray-50 dark:border-gray-700 pt-4">
                            {client.email && (
                                <div className="flex items-center gap-3 text-gray-500 dark:text-gray-400 text-sm">
                                    <span className="material-icons-outlined text-base">mail_outline</span>
                                    <span className="truncate">{client.email}</span>
                                </div>
                            )}
                            {client.phone && (
                                <div className="flex items-center gap-3 text-gray-500 dark:text-gray-400 text-sm">
                                    <span className="material-icons-outlined text-base">phone</span>
                                    <span>{client.phone}</span>
                                </div>
                            )}
                            {client.address && (
                                <div className="flex items-start gap-3 text-gray-500 dark:text-gray-400 text-sm">
                                    <span className="material-icons-outlined text-base shrink-0 mt-0.5">location_on</span>
                                    <span className="line-clamp-2">{client.address}</span>
                                </div>
                            )}
                            <div className="flex items-center gap-3 text-gray-400 dark:text-gray-500 text-[10px] font-medium pt-1">
                                <span className="material-icons-outlined text-sm">calendar_today</span>
                                <span>Added {new Date(client.created_at).toLocaleDateString()}</span>
                            </div>
                        </div>
                    </div>
                ))}

                {clients.length === 0 && (
                    <div className="col-span-full py-20 text-center bg-gray-50 dark:bg-gray-800/50 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-700">
                        <span className="material-icons-outlined text-6xl text-gray-300 dark:text-gray-600 mb-4">business</span>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">No clients added yet</h3>
                        <p className="text-gray-500 dark:text-gray-400">Add your first client to start assigning them to tasks.</p>
                    </div>
                )}
            </div>
        </>
    );
}
