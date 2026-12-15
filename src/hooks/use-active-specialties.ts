"use client";

import { useEffect, useState } from "react";
import { getActiveSpecialties, type ActiveSpecialty } from "@/services/specialty.service";

export function useActiveSpecialties(enabled = true) {
    const [state, setState] = useState<{ items: ActiveSpecialty[]; error: boolean }>();
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        getActiveSpecialties(controller.signal).then(items => {
            if (!controller.signal.aborted) setState({ items, error: false });
        }).catch(() => {
            if (!controller.signal.aborted) setState({ items: [], error: true });
        });
        return () => controller.abort();
    }, [attempt, enabled]);

    return {
        items: state?.items ?? [],
        loading: enabled && !state,
        error: state?.error ?? false,
        retry: () => {
            setState(undefined);
            setAttempt(value => value + 1);
        },
    };
}
