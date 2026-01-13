import json
import re
from typing import TypedDict, List, Dict, Optional, Tuple
from pathlib import Path


class ColumnInfo(TypedDict, total=False):
    columns: List[str]
    primaryKey: Optional[List[str]]


class Relationship(TypedDict):
    from_: str  # table.column
    to: str  # table.column
    type: str  # 'one_to_one' | 'one_to_many' | 'many_to_one'


class SchemaKnowledge(TypedDict, total=False):
    tables: Dict[str, ColumnInfo]
    relationships: List[Relationship]
    columnToTable: Dict[str, List[str]]


def tokenize_sql(sql: str) -> List[str]:
    """
    Simple SQL tokenizer that splits on whitespace and punctuation.
    Preserves meaningful tokens.
    """
    # Replace newlines with spaces
    sql = sql.replace('\n', ' ')
    # Split on whitespace and punctuation, but preserve words
    tokens = re.findall(r'\w+|[(),;]', sql, re.IGNORECASE)
    return [t for t in tokens if t]


def extract_create_table_blocks(sql: str) -> List[str]:
    """
    Extract CREATE TABLE blocks from SQL string.
    Returns list of cleaned table blocks.
    """
    # Find all CREATE TABLE ... ); patterns
    pattern = r'CREATE\s+TABLE\s+.*?;'
    matches = re.findall(pattern, sql, re.IGNORECASE | re.DOTALL)
    return matches


def parse_table_definition(table_block: str) -> Tuple[str, List[str], Optional[List[str]], List[Tuple[str, str, str]]]:
    """
    Parse a single CREATE TABLE block.
    Returns: (table_name, column_names, primary_keys, foreign_keys)
    foreign_keys: list of (from_col, to_table, to_col)
    """
    lines = table_block.split('\n')
    
    # Extract table name from first line
    first_line_match = re.search(r'CREATE\s+TABLE\s+(\w+)\s*\(', lines[0], re.IGNORECASE)
    if not first_line_match:
        raise ValueError(f"Cannot parse table name from: {lines[0]}")
    
    table_name = first_line_match.group(1).lower()
    columns = []
    primary_key = None
    foreign_keys: List[Tuple[str, str, str]] = []
    
    # Track if we're in the table definition
    in_table_def = False
    table_def_content = []
    
    for line in lines[1:]:  # Skip CREATE TABLE line
        stripped = line.strip()
        
        if not stripped or stripped.startswith('--'):
            continue
        
        # Everything between ( and ) is part of table definition
        if '(' in line and 'CREATE TABLE' not in line.upper():
            in_table_def = True
        
        if in_table_def:
            table_def_content.append(stripped)
        
        if ');' in line:
            in_table_def = False
            break
    
    # Join all table definition lines and split by comma to get statements
    table_def = ' '.join(table_def_content)
    table_def = table_def.rstrip(');').strip()
    
    # Split by comma, but be careful about function calls like CHECK (...)
    statements = []
    current = []
    paren_depth = 0
    
    for char in table_def:
        if char == '(':
            paren_depth += 1
        elif char == ')':
            paren_depth -= 1
        elif char == ',' and paren_depth == 0:
            statements.append(''.join(current).strip())
            current = []
            continue
        current.append(char)
    
    if current:
        statements.append(''.join(current).strip())
    
    # Parse each statement
    for stmt in statements:
        stmt_upper = stmt.upper()
        
        # Check for PRIMARY KEY constraint
        if stmt_upper.startswith('PRIMARY KEY'):
            # Extract column name(s)
            match = re.search(r'PRIMARY\s+KEY\s*\(\s*(\w+)\s*\)', stmt, re.IGNORECASE)
            if match:
                primary_key = [match.group(1).lower()]
            continue
        
        # Check for FOREIGN KEY constraint
        if stmt_upper.startswith('CONSTRAINT') or stmt_upper.startswith('FOREIGN KEY'):
            # Pattern: FOREIGN KEY (col) REFERENCES table (col)
            fk_match = re.search(
                r'FOREIGN\s+KEY\s*\(\s*(\w+)\s*\)\s+REFERENCES\s+(\w+)\s*\(\s*(\w+)\s*\)',
                stmt, re.IGNORECASE
            )
            if fk_match:
                from_col = fk_match.group(1).lower()
                to_table = fk_match.group(2).lower()
                to_col = fk_match.group(3).lower()
                foreign_keys.append((from_col, to_table, to_col))
            continue
        
        # Column definition
        if stmt and not stmt_upper.startswith('CHECK'):
            # Extract column name (first word)
            col_match = re.match(r'(\w+)\s+', stmt)
            if col_match:
                col_name = col_match.group(1).lower()
                columns.append(col_name)
                
                # Check if this column has PRIMARY KEY inline
                if 'PRIMARY KEY' in stmt_upper:
                    primary_key = [col_name]
    
    return table_name, columns, primary_key, foreign_keys


def build_schema_knowledge(sql_path: str, out_path: str) -> None:
    """
    Parse SQL schema file and generate deterministic schema knowledge JSON.
    
    Args:
        sql_path: Path to schema.sql
        out_path: Path where schema_knowledge.json will be written
    """
    # Read SQL file
    with open(sql_path, 'r') as f:
        sql_content = f.read()
    
    # Extract CREATE TABLE blocks
    table_blocks = extract_create_table_blocks(sql_content)
    
    if not table_blocks:
        raise ValueError("No CREATE TABLE statements found in SQL file")
    
    # Initialize schema knowledge
    schema: SchemaKnowledge = {
        'tables': {},
        'relationships': [],
        'columnToTable': {}
    }
    
    # Parse each table
    table_fks: Dict[str, List[Tuple[str, str, str]]] = {}
    
    for block in table_blocks:
        table_name, columns, primary_key, foreign_keys = parse_table_definition(block)
        
        schema['tables'][table_name] = {
            'columns': columns,
        }
        
        if primary_key:
            schema['tables'][table_name]['primaryKey'] = primary_key
        
        table_fks[table_name] = foreign_keys
        
        # Build column to table map
        for col in columns:
            if col not in schema['columnToTable']:
                schema['columnToTable'][col] = []
            schema['columnToTable'][col].append(table_name)
    
    # Build relationships
    for table_name, fks in table_fks.items():
        for from_col, to_table, to_col in fks:
            # FK column → referenced PK = many_to_one
            relationship: Relationship = {
                'from_': f"{table_name}.{from_col}",
                'to': f"{to_table}.{to_col}",
                'type': 'many_to_one'
            }
            schema['relationships'].append(relationship)
    
    # Sort for deterministic output
    schema['tables'] = dict(sorted(schema['tables'].items()))
    schema['relationships'] = sorted(schema['relationships'], key=lambda r: (r['from_'], r['to']))
    schema['columnToTable'] = dict(sorted(schema['columnToTable'].items()))
    
    # Convert TypedDict to regular dict for JSON serialization
    schema_dict = {
        'tables': schema['tables'],
        'relationships': schema['relationships'],
        'columnToTable': schema['columnToTable']
    }
    
    # Write JSON
    with open(out_path, 'w') as f:
        json.dump(schema_dict, f, indent=2, sort_keys=True)
    
    print(f"Schema knowledge saved to {out_path}")


if __name__ == '__main__':
    import sys
    
    if len(sys.argv) < 3:
        print("Usage: python sch_km.py <schema.sql> <output.json>")
        sys.exit(1)
    
    sql_path = sys.argv[1]
    out_path = sys.argv[2]
    
    try:
        build_schema_knowledge(sql_path, out_path)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)
