"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { User } from "@/types";

export function useCurrentUser() {
    const supabase = createClient();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        const fetchUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();

                if (profile) {
                    setCurrentUser(profile as User);
                    setIsAdmin(profile.role === 'Admin');
                }
            }
            setLoading(false);
        };

        fetchUser();
    }, [supabase]);

    return { currentUser, isAdmin, loading };
}
