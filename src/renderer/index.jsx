// No-op renderer entry. Primary bootstrap is `src/renderer/index.js`.
// This file remains to avoid 404 references but intentionally avoids importing React or other CDNs.
if (typeof window !== 'undefined') {
    try { console.log('[renderer] index.jsx no-op loaded'); } catch (e) {}
}
