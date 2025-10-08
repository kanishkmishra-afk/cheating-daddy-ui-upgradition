// Dynamic bootstrap: try to import React from local node_modules (works when using Vite/bundler).
// If that fails (running under file:// without bundler), fall back to esm.sh CDN.
(async function bootstrap() {
    // Resolve React synchronously when possible (Electron with nodeIntegration=true).
    let React, ReactDOM, createRoot;

    // 1) Prefer window.require (synchronous) to avoid ESM resolution issues under file://
    try {
        if (typeof window !== 'undefined' && window.require) {
            React = window.require('react');
            ReactDOM = window.require('react-dom/client');
            createRoot = ReactDOM.createRoot;
        }
    } catch (e) {
        console.warn('[renderer] window.require for react failed:', e && e.message);
    }

    // 2) If not available, try dynamic ESM imports (works under Vite/node-powered dev)
    if (!React) {
        try {
            const ReactModule = await import('react');
            const ReactDOMModule = await import('react-dom/client');
            React = ReactModule.default || ReactModule;
            ReactDOM = ReactDOMModule;
            createRoot = ReactDOM.createRoot;
        } catch (err) {
            console.warn('[renderer] Dynamic import from node_modules failed:', err && err.message);
        }
    }

    // 3) As a last resort, attempt CDN only if CSP allows it. We'll check document CSP by trying to fetch a small script.
    if (!React) {
        try {
            // Quick probe to see if external scripts are allowed: attempt to fetch the CDN JS as text (no execution).
            const probe = await fetch('https://esm.sh/react@18.2.0', { method: 'GET', mode: 'cors' });
            if (probe.ok) {
                const ReactModule = await import('https://esm.sh/react@18.2.0');
                const ReactDOMModule = await import('https://esm.sh/react-dom@18.2.0/client');
                React = ReactModule.default || ReactModule;
                ReactDOM = ReactDOMModule;
                createRoot = ReactDOM.createRoot;
            } else {
                console.warn('[renderer] CDN probe failed with status', probe.status);
            }
        } catch (err) {
            console.warn('[renderer] CDN import blocked by CSP or network:', err && err.message);
        }
    }

    // Mount or show helpful overlay if React couldn't be loaded
    try {
        const mount = document.getElementById('react-root');
        if (!mount) throw new Error('react-root mount node not found');
        mount.style.pointerEvents = 'none';

        if (!React || !createRoot) {
            // Show visible overlay with actionable information
            const overlay = document.createElement('div');
            overlay.id = 'cheddar-error-overlay';
            overlay.style.position = 'absolute';
            overlay.style.right = '12px';
            overlay.style.bottom = '12px';
            overlay.style.zIndex = 100000;
            overlay.style.background = 'rgba(200,30,30,0.95)';
            overlay.style.color = 'white';
            overlay.style.padding = '12px';
            overlay.style.borderRadius = '8px';
            overlay.style.maxWidth = '360px';
            overlay.style.fontSize = '13px';
            overlay.innerHTML = `<div style="font-weight:700;margin-bottom:6px">UI failed to load</div>
                <div style="margin-bottom:6px">React could not be resolved in this environment.</div>
                <div style="margin-bottom:6px">Possible fixes:</div>
                <ul style="margin:0 0 8px 18px;padding:0;">
                    <li>Run <code>npm install</code> to install <code>react</code> and <code>react-dom</code>.</li>
                    <li>Use the dev flow: <code>npm run start:dev</code> (starts Vite + Electron).</li>
                    <li>Ensure Electron's Content-Security-Policy allows loading scripts from https: (dev only).</li>
                </ul>
                <div style="opacity:0.9;font-size:12px">Open the DevTools console for detailed errors.</div>`;
            // make overlay interactive
            overlay.style.pointerEvents = 'auto';
            document.body.appendChild(overlay);
            console.error('[renderer] React not available; overlay shown with instructions');
            return;
        }

        // Expose resolved React on window so components that read window.React succeed
        try {
            if (typeof window !== 'undefined') {
                window.React = React;
                window.ReactDOM = ReactDOM;
                // expose createRoot for any module that might want it
                window.__createRoot = createRoot;
            }
        } catch (e) {
            console.warn('[renderer] Could not set window.React:', e && e.message);
        }

        // Proceed to dynamically import and mount the app component
        try {
            const appModule = await import('./components/CheatingDaddyApp.js');
            const CheatingDaddyApp = appModule.default;

            const root = createRoot(mount);
            // Render the app inside an ErrorBoundary so runtime render errors don't leave the UI blank
            class ErrorBoundary extends React.Component {
                constructor(props) {
                    super(props);
                    this.state = { hasError: false, error: null };
                }

                static getDerivedStateFromError(error) {
                    return { hasError: true, error };
                }

                componentDidCatch(error, info) {
                    console.error('[ErrorBoundary] Caught error in React tree', error, info);
                    // Show overlay with error details
                    try {
                        let overlay = document.getElementById('cheddar-error-overlay');
                        if (!overlay) {
                            overlay = document.createElement('div');
                            overlay.id = 'cheddar-error-overlay';
                            overlay.style.position = 'absolute';
                            overlay.style.right = '12px';
                            overlay.style.bottom = '12px';
                            overlay.style.zIndex = 100000;
                            overlay.style.background = 'rgba(200,30,30,0.95)';
                            overlay.style.color = 'white';
                            overlay.style.padding = '12px';
                            overlay.style.borderRadius = '8px';
                            overlay.style.maxWidth = '480px';
                            overlay.style.fontSize = '13px';
                            overlay.style.pointerEvents = 'auto';
                            document.body.appendChild(overlay);
                        }
                        overlay.innerHTML = `<div style="font-weight:700;margin-bottom:6px">Application error</div>
                            <div style="margin-bottom:6px">An error occurred in the UI.</div>
                            <div style="margin-bottom:6px"><strong>Error:</strong></div>
                            <pre style="white-space:pre-wrap;max-height:240px;overflow:auto;margin-top:6px;border-radius:6px;padding:6px;background:rgba(0,0,0,0.6)">${String(error)}</pre>`;
                    } catch (e) {
                        console.warn('Could not show ErrorBoundary overlay', e);
                    }
                }

                render() {
                    if (this.state.hasError) {
                        return React.createElement('div', { style: { display: 'none' } });
                    }
                    return this.props.children;
                }
            }

            // The app may expose a global API by setting window.__cheddarReactApi when it mounts.
            root.render(React.createElement(ErrorBoundary, null, React.createElement(CheatingDaddyApp)));
            console.log('[renderer] React prototype mounted (bootstrap)');
        } catch (renderErr) {
            console.error('[renderer] Failed to import or render app:', renderErr);
            // Replace/append overlay with detailed message so developer can see syntax/runtime errors
            try {
                let overlay = document.getElementById('cheddar-error-overlay');
                if (!overlay) {
                    overlay = document.createElement('div');
                    overlay.id = 'cheddar-error-overlay';
                    overlay.style.position = 'absolute';
                    overlay.style.right = '12px';
                    overlay.style.bottom = '12px';
                    overlay.style.zIndex = 100000;
                    overlay.style.background = 'rgba(200,30,30,0.95)';
                    overlay.style.color = 'white';
                    overlay.style.padding = '12px';
                    overlay.style.borderRadius = '8px';
                    overlay.style.maxWidth = '480px';
                    overlay.style.fontSize = '13px';
                    overlay.style.pointerEvents = 'auto';
                    document.body.appendChild(overlay);
                }
                overlay.innerHTML = `<div style="font-weight:700;margin-bottom:6px">UI failed to render</div>
                    <div style="margin-bottom:6px">There was an error importing or rendering the React app.</div>
                    <div style="margin-bottom:6px"><strong>Error:</strong></div>
                    <pre style="white-space:pre-wrap;max-height:240px;overflow:auto;margin-top:6px;border-radius:6px;padding:6px;background:rgba(0,0,0,0.6)">${String(renderErr)}</pre>
                    <div style="opacity:0.9;font-size:12px;margin-top:8px">Check the source file for syntax errors (Illegal return statement often indicates a stray return in the top-level module).</div>`;
            } catch (e) {
                console.warn('[renderer] Could not show render overlay', e);
            }
            return;
        }

        // Register global handlers for legacy renderer.js calls
        try {
            // If the React app sets a global API object, prefer that
            const tryCallReactSetters = (textOrResponse, type) => {
                if (window.__cheddarReactApi) {
                    try {
                        if (type === 'status' && typeof window.__cheddarReactApi.setStatus === 'function') {
                            window.__cheddarReactApi.setStatus(textOrResponse);
                            return true;
                        }
                        if (type === 'response' && typeof window.__cheddarReactApi.setResponse === 'function') {
                            window.__cheddarReactApi.setResponse(textOrResponse);
                            return true;
                        }
                    } catch (e) { console.warn('Error calling __cheddarReactApi handler', e); }
                }
                return false;
            };

            window.__cheddarSetStatusHandler = text => {
                if (!tryCallReactSetters(text, 'status')) {
                    // Fallback: send IPC to the renderer React root if desired, or log
                    console.log('[renderer] status (no React handler):', text);
                }
            };

            window.__cheddarSetResponseHandler = response => {
                if (!tryCallReactSetters(response, 'response')) {
                    console.log('[renderer] response (no React handler):', response);
                }
            };
        } catch (e) {
            console.warn('[renderer] Could not register global cheddar handlers:', e && e.message);
        }
    } catch (err) {
        console.error('[renderer] Mount failed:', err);
    }

    // Ensure a minimal window.cheddar exists for UI testing
    if (!window.cheddar) {
        window.cheddar = {
            initializeGemini: async () => ({ success: true }),
            startCapture: () => {},
            stopCapture: () => {},
            sendTextMessage: async () => ({ success: true }),
            getContentProtection: () => false,
            handleShortcut: () => {},
            getCurrentView: () => 'main',
            getLayoutMode: () => 'normal',
        };
    }
})();
