import { useEffect, useState } from 'react';
import { generateCanonicalViaLocalDeepSeek } from '../../deepseek/local';

interface OutputState {
  raw?: string;
  error?: string;
}

const cardStyle: React.CSSProperties = {
  background: '#111827',
  border: '1px solid #1f2937',
  borderRadius: 12,
  padding: 20,
  boxShadow: '0 15px 50px rgba(0,0,0,0.35)'
};

const labelStyle: React.CSSProperties = {
  fontWeight: 600,
  fontSize: 14,
  color: '#cbd5e1',
  marginBottom: 8
};

const pillStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 10px',
  borderRadius: 999,
  background: '#1f2937',
  color: '#e2e8f0',
  fontSize: 12,
  border: '1px solid #27303f'
};

function App() {
  const [question, setQuestion] = useState<string>('Find employees earning more than 100000');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<OutputState>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setOutput({});
    try {
      const canonicalQuery = await generateCanonicalViaLocalDeepSeek({ question });
      setOutput({ raw: canonicalQuery ? JSON.stringify(canonicalQuery, null, 2) : 'No query generated' });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setOutput({ error: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: '#e2e8f0' }}>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 24px 64px' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>DeepSeek Local Bot</div>
            <div style={{ color: '#94a3b8', marginTop: 4 }}>Uses local FastAPI server at http://localhost:8000</div>
          </div>
          <div style={pillStyle}>Ready • Local</div>
        </header>

        <div style={{ display: 'grid', gap: 20 }}>
          <form onSubmit={handleSubmit} style={cardStyle}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label style={labelStyle} htmlFor="question">Ask a question</label>
              <textarea
                id="question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={3}
                style={{
                  width: '100%',
                  borderRadius: 10,
                  border: '1px solid #27303f',
                  background: '#0b1221',
                  color: '#e2e8f0',
                  padding: 12,
                  fontSize: 15,
                  resize: 'vertical'
                }}
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                style={{
                  alignSelf: 'flex-start',
                  background: loading ? '#1d4ed8' : '#2563eb',
                  color: '#e2e8f0',
                  border: 'none',
                  borderRadius: 10,
                  padding: '10px 16px',
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.85 : 1,
                  transition: 'transform 120ms ease, box-shadow 120ms ease',
                  boxShadow: loading ? 'none' : '0 8px 20px rgba(37,99,235,0.35)'
                }}
              >
                {loading ? 'Generating…' : 'Generate'}
              </button>
            </div>
          </form>

          {output.error && (
            <div style={{ ...cardStyle, border: '1px solid #dc2626', color: '#fecdd3' }}>
              <div style={{ ...labelStyle, color: '#fecdd3' }}>Error</div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{output.error}</div>
            </div>
          )}

          {output.raw && (
            <div style={cardStyle}>
              <div style={labelStyle}>SQL Result (from DeepSeek)</div>
              <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{output.raw}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
