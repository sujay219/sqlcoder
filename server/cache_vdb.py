import faiss
import numpy as np
import sqlite3
from sentence_transformers import SentenceTransformer

EMBED_MODEL = "sentence-transformers/all-MiniLM-L6-v2"  # 384 dims
model = SentenceTransformer(EMBED_MODEL)
DIM = 384
SIM_THRESHOLD = 0.85

_IDMAP_TYPES = tuple(
  getattr(faiss, name) for name in ("IndexIDMap", "IndexIDMap2") if hasattr(faiss, name)
)

def _create_index():
  # Use ID-mapped index so SQLite row IDs are stored as FAISS IDs
  return faiss.IndexIDMap(faiss.IndexFlatIP(DIM))


index = None
# if the index file exists, load it
try:
  index = faiss.read_index("sql_cache.index")
  if not isinstance(index, _IDMAP_TYPES):
    print("DEBUG: Existing FAISS index lacks explicit IDs; creating a fresh ID-mapped index")
    index = _create_index()
except Exception as exc:
  print(f"DEBUG: Could not read FAISS index; creating new. Error: {exc}")
  index = _create_index()

def embed(text: str) -> np.ndarray:
  vec = model.encode([text], convert_to_numpy=True)
  vec = vec / np.linalg.norm(vec, axis=1, keepdims=True)
  return vec.astype("float32")


conn = sqlite3.connect("sql_cache.db")
cursor_ = conn.cursor()

cursor_.execute("""
CREATE TABLE IF NOT EXISTS cache (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  schema_hash TEXT,
  question TEXT,
  sql TEXT
)
""")
conn.commit()

def insert_cache(schema_hash, question, sql):
  text = f"{schema_hash}\n{question}"
  vec = embed(text)

  cursor_.execute(
    "INSERT INTO cache (schema_hash, question, sql) VALUES (?, ?, ?)",
    (schema_hash, question, sql)
  )
  row_id = cursor_.lastrowid
  conn.commit()
  
  print(f"DEBUG insert_cache: row_id = {row_id}")

  if row_id is not None:
    faiss_ids = np.array([row_id], dtype=np.int64)
    index.add_with_ids(vec, faiss_ids)
    faiss.write_index(index, "sql_cache.index")
    print(f"DEBUG insert_cache: Added to FAISS with id {row_id}, index size = {index.ntotal}")
    return True
  else:
    print("Warning: Failed to insert into cache")

def query_cache(schema_hash, question):
  text = f"{schema_hash}\n{question}"
  vec = embed(text)

  if index is None or index.ntotal == 0:
    print("DEBUG: FAISS index is empty")
    return None

  scores, ids = index.search(vec, k=3)
  
  print(f"DEBUG: FAISS search results - ids: {ids}, scores: {scores}")

  top_id = int(ids[0][0])
  if top_id == -1:
    print("DEBUG: No results found in FAISS index")
    return None

  top_score = scores[0][0]
  print(f"DEBUG: Top similarity score: {top_score}, threshold: {SIM_THRESHOLD}")
  if top_score < SIM_THRESHOLD:
    print(f"DEBUG: Similarity below threshold")
    return None

  cache_id = top_id  # top_id is the SQLite row_id stored in FAISS
  print(f"DEBUG: Looking up cache_id: {cache_id}")

  # Create a completely new connection to ensure we see committed data
  new_conn = sqlite3.connect("sql_cache.db")
  new_cursor = new_conn.cursor()
  new_cursor.execute("SELECT sql FROM cache WHERE id=?", (cache_id,))
  row = new_cursor.fetchone()
  new_conn.close()
  
  print(f"DEBUG: row = {row}, type = {type(row)}")

  return row[0] if row else None

if __name__ == "__main__":
  # Example usage
  schema_hash = "example_schema_hash"
  question = "What is the total sales for last month?"
  sql_query = "SELECT SUM(sales) FROM orders WHERE order_date >= DATE('now', '-1 month');"

  insert_cache(schema_hash, question, sql_query)

  cached_sql = query_cache(schema_hash, question)
  print("Cached SQL:", cached_sql)