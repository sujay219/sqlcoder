# SQLCoder - Text-to-SQL Query Generator

A Python implementation that uses the SQLCoder model to generate SQL queries from natural language prompts.

## Features

- 🤖 Uses the powerful SQLCoder-7B-2 model from Defog
- 📊 Supports database schema context for better query generation
- 🎯 Interactive mode for testing queries
- 🚀 Automatic device detection (CUDA/CPU)
- 🔧 Configurable generation parameters

## Installation

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. (Optional) For GPU support, ensure you have CUDA installed

## Usage

### Basic Usage

```python
from index import SQLCoderGenerator

# Initialize the generator
generator = SQLCoderGenerator()

# Define your database schema
schema = """
CREATE TABLE users (
    user_id INT PRIMARY KEY,
    username VARCHAR(50),
    email VARCHAR(100)
);
"""

# Generate SQL from a natural language prompt
prompt = "Find all users registered in 2024"
sql_query = generator.generate_sql(prompt, schema=schema)
print(sql_query)
```

### Run the Example

```bash
python index.py
```

This will:
1. Load the SQLCoder model
2. Run several example queries
3. Start an interactive mode where you can type your own questions

### Custom Model

You can use different SQLCoder models:

```python
# Use the larger model
generator = SQLCoderGenerator(model_name="defog/sqlcoder-34b")

# Or use a custom fine-tuned model
generator = SQLCoderGenerator(model_name="your-username/your-model")
```

## API Reference

### SQLCoderGenerator

#### `__init__(model_name="defog/sqlcoder-7b-2", device=None)`
Initialize the SQLCoder model.

- `model_name`: HuggingFace model identifier
- `device`: Device to run on ('cuda', 'cpu', or None for auto-detect)

#### `generate_sql(prompt, schema=None, max_new_tokens=500, temperature=0.1)`
Generate SQL query from natural language.

- `prompt`: Natural language question
- `schema`: Database schema (DDL statements)
- `max_new_tokens`: Maximum tokens to generate
- `temperature`: Sampling temperature (0.0 = deterministic)

Returns: Generated SQL query as a string

## Examples

```python
# Example 1: Simple query
sql = generator.generate_sql("Show me all users")

# Example 2: With schema context
schema = "CREATE TABLE orders (order_id INT, user_id INT, amount DECIMAL);"
sql = generator.generate_sql(
    "What is the total revenue per user?",
    schema=schema
)

# Example 3: More creative queries (higher temperature)
sql = generator.generate_sql(
    "Find unusual purchasing patterns",
    schema=schema,
    temperature=0.5
)
```

## Tips

1. **Always provide schema**: Schema information dramatically improves query quality
2. **Use descriptive table/column names**: Helps the model understand context
3. **Lower temperature for production**: Use 0.0-0.2 for deterministic, reliable queries
4. **Test generated queries**: Always validate SQL before executing on production databases

## Requirements

- Python 3.8+
- 8GB+ RAM (16GB+ recommended)
- GPU with 8GB+ VRAM for optimal performance (CPU works but slower)

## License

This project uses the SQLCoder model which is licensed under Apache 2.0.
