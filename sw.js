"use strict";

const CACHE_NAME = "pie-preview-v1.2.0-rc1";

const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.json",
    "./icons/icon-180.png",
    "./icons/icon-192.png",
    "./icons/icon-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(
                APP_FILES.map(file =>
                    new Request(file, {
                        cache: "reload"
                    })
                )
            ))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key =>
                        key.startsWith("pie-preview-") &&
                        key !== CACHE_NAME
                    )
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);

        if (event.request.mode === "navigate") {
            const page = await cache.match("./index.html");

            if (page) return page;
        }

        const cached = await cache.match(
            event.request,
            { ignoreSearch: true }
        );

        if (cached) return cached;

        try {
            return await fetch(event.request);
        } catch {
            return new Response(
                "Resource unavailable offline.",
                { status: 503 }
            );
        }
    })());
});
