// Use global React provided by the bootstrap (index.js). This avoids CDN imports and CSP issues.
let React;
if (typeof window !== 'undefined' && window.React) {
    React = window.React;
} else {
    React = { createElement: () => { throw new Error('React not available - ensure bootstrap loaded React'); } };
}

export default function AssistantView({ responses = [], currentResponseIndex = -1, selectedProfile = 'interview', onSendText = async () => {}, shouldAnimateResponse = false }) {
    const [text, setText] = React.useState('');

    function handleSend() {
        if (text.trim()) {
            onSendText(text.trim());
            setText('');
        }
    }

    function handleKeydown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    }

    const current = responses.length > 0 && currentResponseIndex >= 0 ? responses[currentResponseIndex] : `Hey, I'm listening to your ${selectedProfile} session`;

    return React.createElement('div', { style: { height: '100%', display: 'flex', flexDirection: 'column' } },
        React.createElement('div', { style: { flex: 1, overflowY: 'auto', padding: 16, background: 'rgba(0,0,0,0.6)', borderRadius: 10 } },
            React.createElement('div', { dangerouslySetInnerHTML: { __html: current } })
        ),
        React.createElement('div', { style: { display: 'flex', gap: 10, marginTop: 10, alignItems: 'center' } },
            React.createElement('input', { value: text, onChange: e => setText(e.target.value), onKeyDown: handleKeydown, placeholder: 'Type a message to the AI...', style: { flex: 1, padding: 10, borderRadius: 8 } }),
            React.createElement('button', { onClick: handleSend, style: { padding: '8px 12px' } }, 'Send')
        )
    );
}
