"use client";

import { useState } from "react";

export function useToast() {
    const [notification, setNotification] = useState<{ msg: string, type: 'error' | 'success' } | null>(null);

    const showMessage = (msg: string, type: 'error' | 'success') => {
        setNotification({ msg, type });
        setTimeout(() => setNotification(null), 4000);
    };

    return { notification, showMessage };
}
