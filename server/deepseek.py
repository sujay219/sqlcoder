"""
DeepSeek Coder - Text-to-SQL Query Generator
This module uses the DeepSeek Coder model to generate SQL queries from natural language prompts.
"""

import torch
from transformers import AutoTokenizer, AutoModelForCausalLM
import time

class DeepSeekCoderGenerator:
    """
    A class to generate SQL queries using the DeepSeek Coder model.
    """
    
    def __init__(self, model_name="deepseek-ai/deepseek-coder-1.3b-instruct", device=None):
        """
        Initialize the DeepSeek Coder model.
        
        Args:
            model_name (str): The HuggingFace model name
            device (str): Device to run on ('cuda', 'cpu', or None for auto-detect)
        """
        print(f"Loading model: {model_name}...")
        
        if device is None:
            if torch.cuda.is_available():
                self.device = "cuda"
            elif torch.backends.mps.is_available():
                self.device = "mps"
            else:
                self.device = "cpu"
        else:
            self.device = device
        
        print(f"Using device: {self.device}")
            
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.model = AutoModelForCausalLM.from_pretrained(
            model_name,
            torch_dtype=torch.float16,
            trust_remote_code=True,
            load_in_8bit=False  # 8-bit not supported on MPS
        )
        
        self.model = self.model.to(self.device)
        self.model.eval()  # Set to evaluation mode
            
        print(f"Model loaded successfully on {self.device}")
    
    def generate_sql(self, prompt, schema=None, max_new_tokens=200, temperature=0.1, initial_prompt=None):
        """
        Generate SQL query from a natural language prompt.
        
        Args:
            prompt (str): Natural language question
            schema (str): Database schema information (optional but recommended)
            max_new_tokens (int): Maximum tokens to generate
            temperature (float): Sampling temperature (lower = more deterministic)
            initial_prompt (str): Initial guidelines for SQL generation
            
        Returns:
            str: Generated SQL query
        """
        # Build the prompt with schema context for DeepSeek Coder
        if schema:
            full_prompt = f"""You are an expert SQL developer. Generate a SQL query to answer the question.

Database Schema:
{schema}

Guidelines:
{initial_prompt if initial_prompt else ""}

Question: {prompt}

Provide only the SQL query without any explanation:"""
        else:
            full_prompt = f"""You are an expert SQL developer. Generate a SQL query to answer the question.

Question: {prompt}

Provide only the SQL query without any explanation:"""
        
        # Tokenize and generate
        inputs = self.tokenizer(full_prompt, return_tensors="pt").to(self.device)
        
        with torch.no_grad():
            outputs = self.model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                temperature=temperature,
                do_sample=False,  # Greedy decoding is faster
                pad_token_id=self.tokenizer.eos_token_id,
                num_beams=1  # Disable beam search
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
        print(f"Warning: schema.sql or init_prompt.txt not found")
        print("Using a basic example schema instead.")
        # throw error
        raise FileNotFoundError("schema.sql or init_prompt.txt not found")
    
    # Initialize the generator
    generator = DeepSeekCoderGenerator()
    
    # Example prompts based on the users/employees schema
    prompts = [
        "Find all employees earning more than 100000",
        # "Get the full name and email of users who are also employees",
        # "List the top 5 highest paid employees with their designation and department",
        # "Count how many employees are in each department"
    ]
    
    print("\n" + "="*80)
    print("DeepSeek Coder - Text-to-SQL Query Generation")
    print("="*80 + "\n")
    
    for i, prompt in enumerate(prompts, 1):
        print(f"\n{'─'*80}")
        print(f"Query {i}: {prompt}")
        print(f"{'─'*80}")
        
        start_time = time.time()
        sql_query = generator.generate_sql(prompt, schema=schema, initial_prompt=initial_prompt)
        elapsed_time = time.time() - start_time
        
        print(f"\nGenerated SQL:\n{sql_query}")
        print(f"\nTime taken: {elapsed_time:.2f}s\n")
    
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
            start_time = time.time()
            sql_query = generator.generate_sql(user_prompt, schema=schema, initial_prompt=initial_prompt)
            elapsed_time = time.time() - start_time
            
            print(f"\nGenerated SQL:\n{sql_query}")
            print(f"\nTime taken: {elapsed_time:.2f}s\n")
        except Exception as e:
            print(f"Error generating SQL: {e}")


if __name__ == "__main__":
    main()
