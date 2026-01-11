"""
SQLCoder - Text-to-SQL Query Generator
This module uses the SQLCoder model to generate SQL queries from natural language prompts.
"""

import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, pipeline


class SQLCoderGenerator:
    """
    A class to generate SQL queries using the SQLCoder model.
    """
    
    def __init__(self, model_name="defog/sqlcoder-7b-2", device=None):
        """
        Initialize the SQLCoder model.
        
        Args:
            model_name (str): The HuggingFace model name
            device (str): Device to run on ('cuda', 'cpu', or None for auto-detect)
        """
        print(f"Loading model: {model_name}...")
        
        if device is None:
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
        else:
            self.device = device
            
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.model = AutoModelForCausalLM.from_pretrained(
            model_name,
            torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
            device_map="auto" if self.device == "cuda" else None,
            trust_remote_code=True
        )
        
        if self.device == "cpu":
            self.model = self.model.to(self.device)
            
        print(f"Model loaded successfully on {self.device}")
    
    def generate_sql(self, prompt, initial_prompt=None, schema=None, max_new_tokens=500, temperature=0.1):
        """
        Generate SQL query from a natural language prompt.
        
        Args:
            prompt (str): Natural language question
            schema (str): Database schema information (optional but recommended)
            max_new_tokens (int): Maximum tokens to generate
            temperature (float): Sampling temperature (lower = more deterministic)
            
        Returns:
            str: Generated SQL query
        """
        # Build the prompt with schema context
        if schema:
            full_prompt = f"""### Task
Generate a SQL query to answer the following question: `{prompt}`

### Database Schema
{schema}

### Guidelines
{initial_prompt}
### SQL Query
"""
        else:
            full_prompt = f"""### Task
Generate a SQL query to answer the following question: `{prompt}`

### SQL Query
"""
        
        # Tokenize and generate
        inputs = self.tokenizer(full_prompt, return_tensors="pt").to(self.device)
        
        with torch.no_grad():
            outputs = self.model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                temperature=temperature,
                do_sample=True if temperature > 0 else False,
                pad_token_id=self.tokenizer.eos_token_id
            )
        
        # Decode the output
        generated_text = self.tokenizer.decode(outputs[0], skip_special_tokens=True)
        
        # Extract SQL query from the generated text
        sql_query = self._extract_sql(generated_text, full_prompt)
        
        return sql_query
    
    def _extract_sql(self, generated_text, original_prompt):
        """
        Extract the SQL query from the generated text.
        
        Args:
            generated_text (str): Full generated text
            original_prompt (str): The original prompt
            
        Returns:
            str: Extracted SQL query
        """
        # Remove the prompt from the beginning
        if generated_text.startswith(original_prompt):
            sql_query = generated_text[len(original_prompt):].strip()
        else:
            sql_query = generated_text.strip()
        
        # Clean up common artifacts
        if "```sql" in sql_query:
            sql_query = sql_query.split("```sql")[1].split("```")[0].strip()
        elif "```" in sql_query:
            sql_query = sql_query.split("```")[1].split("```")[0].strip()
            
        return sql_query


def main():
    """
    Example usage of the SQLCoder generator.
    """
    # Load database schema from schema.sql file
    import os
    
    schema_path = os.path.join(os.path.dirname(__file__), 'schema.sql')
    init_prompt_path = os.path.join(os.path.dirname(__file__), 'init_prompt.txt')
    
    try:
      with open(init_prompt_path, 'r') as f:
        initial_prompt = f.read()

      with open(schema_path, 'r') as f:
        schema = f.read()
    except FileNotFoundError:
        print(f"Error: schema.sql not found at {schema_path} or init_prompt.txt not found at {init_prompt_path}.")

    # Initialize the generator
    generator = SQLCoderGenerator()
    
    # Example prompts based on the users/employees schema
    prompts = [
        "Find all employees earning more than 100000",
        "Get the full name and email of users who are also employees",
        "List the top 5 highest paid employees with their designation and department",
        "Count how many employees are in each department"
    ]
    
    print("\n" + "="*80)
    print("SQLCoder - Text-to-SQL Query Generation")
    print("="*80 + "\n")
    
    for i, prompt in enumerate(prompts, 1):
        print(f"\n{'─'*80}")
        print(f"Query {i}: {prompt}")
        print(f"{'─'*80}")
        
        sql_query = generator.generate_sql(prompt, initial_prompt=initial_prompt, schema=schema)
        print(f"\nGenerated SQL:\n{sql_query}\n")
    
    # Interactive mode
    print("\n" + "="*80)
    print("Interactive Mode - Enter your questions (type 'exit' to quit)")
    print("="*80 + "\n")
    
    while True:
        user_prompt = input("\nYour question: ").strip()
        
        if user_prompt.lower() in ['exit', 'quit', 'q']:
            print("Goodbye!")
            break
            
        if not user_prompt:
            continue
            
        try:
            sql_query = generator.generate_sql(user_prompt, schema=schema)
            print(f"\nGenerated SQL:\n{sql_query}\n")
        except Exception as e:
            print(f"Error generating SQL: {e}")


if __name__ == "__main__":
    main()
