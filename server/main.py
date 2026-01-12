from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM
from fastapi.middleware.cors import CORSMiddleware


# Global model configuration (loaded once at import)
MODEL_NAME = "deepseek-ai/deepseek-coder-1.3b-instruct"


def _detect_device() -> str:
    if torch.cuda.is_available():
        return "cuda"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


device = _detect_device()

# Load tokenizer and model fully offline; must be available locally.
try:
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, local_files_only=True)
    model = AutoModelForCausalLM.from_pretrained(
        MODEL_NAME,
        torch_dtype=torch.float16,
        trust_remote_code=True,
        load_in_8bit=False,
        local_files_only=True,
    )
    model = model.to(device)
    model.eval()
except Exception as e:
    # If loading fails, expose clear error later on generation
    tokenizer = None
    model = None
    _model_load_error = e
else:
    _model_load_error = None


def _extract_sql(generated_text: str, original_prompt: str) -> str:
    # Remove the original prompt portion
    if generated_text.startswith(original_prompt):
        sql_query = generated_text[len(original_prompt):].strip()
    else:
        sql_query = generated_text.strip()

    # Strip common code fences
    if "```sql" in sql_query:
        try:
            sql_query = sql_query.split("```sql", 1)[1].split("```", 1)[0].strip()
        except Exception:
            pass
    elif "```" in sql_query:
        try:
            sql_query = sql_query.split("```", 1)[1].split("```", 1)[0].strip()
        except Exception:
            pass

    return sql_query


def generate_results(full_prompt: str, max_new_tokens: int = 200, temperature: float = 0.1) -> str:
    if tokenizer is None or model is None:
        raise RuntimeError(f"DeepSeek model not loaded: {_model_load_error}")

#     full_prompt = (
#         """You are an expert SQL developer. Generate a SQL query to answer the question.

# Question: {prompt}

# Provide only the SQL query without any explanation:""".format(prompt=prompt)
#     )

    print("Full prompt:", full_prompt)
    inputs = tokenizer(full_prompt, return_tensors="pt")
    inputs = {k: v.to(device) for k, v in inputs.items()}

    with torch.no_grad():
        outputs = model.generate(
            **inputs,
            max_new_tokens=max_new_tokens,
            temperature=temperature,
            do_sample=False,
            pad_token_id=tokenizer.eos_token_id,
            num_beams=1,
        )

    generated_text = tokenizer.decode(outputs[0], skip_special_tokens=True)
    return _extract_sql(generated_text, full_prompt)


class PromptRequest(BaseModel):
    prompt: str


app = FastAPI()

# CORS for local frontend (Vite on 5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/schema/summary")
def schema_summary():
    schema_path = os.path.join(os.path.dirname(__file__), "schema.sql")
    if not os.path.exists(schema_path):
        raise HTTPException(status_code=404, detail="schema.sql not found")
    try:
        with open(schema_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to read schema.sql")
    return {"schema": content}


@app.post("/prompt")
def prompt_endpoint(body: PromptRequest):
    prompt = body.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt must be a non-empty string")
    try:
        result = generate_results(prompt)
        print("Generated SQL:", result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    return {"result": result}
