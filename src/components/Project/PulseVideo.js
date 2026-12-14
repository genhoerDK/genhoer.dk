'use client';

import { useEffect, useRef, useState } from 'react';

// <video> that pulses until the first frame is ready
export default function PulseVideo({ className = "", ...props }) {
    const ref = useRef(null);
    const [ready, setReady] = useState(false);

    // A video that got its first frame before React hydrated fires no onLoadedData, so check it on mount
    useEffect(() => {
        if (ref.current?.readyState >= 2) setReady(true);
    }, []);

    return (
        <div className={`relative size-full bg-soft ${ready ? "" : "animate-pulse"}`}>
            <video
                ref={ref}
                onLoadedData={() => setReady(true)}
                className={`${className} transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
                {...props}
            />
        </div>
    );
}
