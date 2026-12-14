'use client';

import { useEffect, useRef, useState } from 'react';

const MAX_RETRIES = 3;

// <img> that pulses until the image has loaded, and asks again when the request fails. cdn.genhoer.dk
// (Azure Front Door) now and then drops a request without answering, and the browser then shows a broken image.
export default function RetryImage({ src, alt, className = "", ...props }) {
    const ref = useRef(null);
    const [attempt, setAttempt] = useState(0);
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);

    const retry = () => {
        if (attempt >= MAX_RETRIES) return setFailed(true);
        // Wait a little longer each time, so a short hiccup has passed
        setTimeout(() => setAttempt(a => a + 1), 500 * (attempt + 1));
    };

    // An image that loaded or failed before React hydrated fires neither onLoad nor onError, so check it on mount
    useEffect(() => {
        const img = ref.current;
        if (!img || !img.complete) return;
        if (img.naturalWidth > 0) setLoaded(true);
        else if (img.currentSrc) retry();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const url = attempt ? `${src}${src.includes('?') ? '&' : '?'}retry=${attempt}` : src;
    return (
        <div className={`relative size-full bg-soft ${loaded || failed ? "" : "animate-pulse"}`}>
            <img
                ref={ref}
                src={url}
                alt={alt}
                onLoad={() => setLoaded(true)}
                onError={retry}
                className={`${className} transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
                {...props}
            />
        </div>
    );
}
