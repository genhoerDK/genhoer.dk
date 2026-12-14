'use client';

import { useEffect, useRef, useState } from 'react';

const MAX_RETRIES = 3;

// <img> that asks again when the request fails. cdn.genhoer.dk (Azure Front Door) now and then
// drops a request without answering, and the browser then shows a broken image.
export default function RetryImage({ src, alt, ...props }) {
    const ref = useRef(null);
    const [attempt, setAttempt] = useState(0);

    const retry = () => {
        if (attempt >= MAX_RETRIES) return;
        // Wait a little longer each time, so a short hiccup has passed
        setTimeout(() => setAttempt(a => a + 1), 500 * (attempt + 1));
    };

    // An image that failed before React hydrated never fires onError, so check it on mount
    useEffect(() => {
        const img = ref.current;
        if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) retry();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const url = attempt ? `${src}${src.includes('?') ? '&' : '?'}retry=${attempt}` : src;
    return <img ref={ref} src={url} alt={alt} onError={retry} {...props} />;
}
