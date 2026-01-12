import { useEffect, useState } from 'react';

interface OutputState {
  raw?: string;
  error?: string;
}

const BASE_URL = 'http://localhost:8000';
const SCHEMA_SUMMARY_URL = `${BASE_URL}/schema/summary`;
const PROMPT_URL = `${BASE_URL}/prompt`;

type JsonObject = Record<string, unknown>;

async function parseJsonResponse<T extends JsonObject>(
  response: Response,
  context: string
): Promise<T> {
  let data: unknown;
  try {
    data = await response.json();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`${context}: invalid JSON (${message})`);
  }

  if (data === null || typeof data !== 'object') {
    throw new Error(`${context}: response is not an object`);
  }

  return data as T;
}

async function fetchSchemaSummary(): Promise<string> {
  const response = await fetch(SCHEMA_SUMMARY_URL);
  if (!response.ok) {
    throw new Error(`Schema summary request failed with status ${response.status}`);
  }

  const data = await parseJsonResponse<{ schema?: unknown }>(
    response,
    'Schema summary'
  );

  if (typeof data.schema !== 'string') {
    throw new Error('Schema summary response missing schema');
  }

  return data.schema;
}

async function callDeepSeekLocal(prompt: string): Promise<string> {
  const response = await fetch(PROMPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt })
  });

  if (!response.ok) {
    throw new Error(`DeepSeek prompt request failed with status ${response.status}`);
  }

  const data = await parseJsonResponse<{ result?: unknown }>(
    response,
    'DeepSeek prompt'
  );

  if (typeof data.result !== 'string') {
    throw new Error('DeepSeek prompt response missing result');
  }

  return data.result.trimEnd();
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
  const [schema, setSchema] = useState<string>('');
  const [question, setQuestion] = useState<string>('Find employees earning more than 100000');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<OutputState>({});

  useEffect(() => {
    let active = true;
    fetchSchemaSummary()
      .then((res) => {
        if (active) setSchema(res);
      })
      .catch((err) => {
        if (active) setOutput({ error: err instanceof Error ? err.message : String(err) });
      });
    return () => {
        active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setOutput({});
    try {
      const raw = await callDeepSeekLocal(question);
      setOutput({ raw });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setOutput({ error: message });
    } finally {
      setLoading(false);
    }
  };

  const schemaPreview = schema ? `${schema.slice(0, 180)}...` : 'Loading schema...';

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
          <div style={cardStyle}>
            <div style={labelStyle}>Schema preview</div>
            <div style={{ whiteSpace: 'pre-wrap', color: '#cbd5e1', lineHeight: 1.5 }}>{schemaPreview}</div>
          </div>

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
