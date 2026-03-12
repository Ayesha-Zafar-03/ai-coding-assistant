import ast
import re
from typing import List, Dict


def parse_file(file_path: str, language: str, content: str) -> List[Dict]:
    """
    Parse a source file and extract code chunks.
    Returns list of chunk dicts ready for MongoDB.
    """
    if language == "python":
        return _parse_python(content, file_path)
    elif language in ("javascript", "typescript"):
        return _parse_javascript(content, file_path)
    else:
        return _fallback_chunk(content, file_path, language)


# ── Python Parser ─────────────────────────────────────────────────────────────

def _parse_python(content: str, file_path: str) -> List[Dict]:
    chunks = []
    try:
        tree = ast.parse(content)
        lines = content.splitlines()

        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                continue

            start = node.lineno - 1
            end = node.end_lineno
            raw_code = "\n".join(lines[start:end])

            # Extract parameters
            params = []
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                params = [arg.arg for arg in node.args.args]
                chunk_type = "function"
            else:
                chunk_type = "class"

            # Extract docstring
            docstring = ast.get_docstring(node) or ""

            chunks.append({
                "chunk_type": chunk_type,
                "name": node.name,
                "parameters": params,
                "docstring": docstring[:300],
                "raw_code": raw_code[:2000],
                "start_line": node.lineno,
                "end_line": node.end_lineno,
                "language": "python",
                "file_path": file_path,
            })

    except SyntaxError:
        return _fallback_chunk(content, file_path, "python")

    return chunks if chunks else _fallback_chunk(content, file_path, "python")


# ── JavaScript / TypeScript Parser ───────────────────────────────────────────

def _parse_javascript(content: str, file_path: str) -> List[Dict]:
    chunks = []
    lines = content.splitlines()

    patterns = [
        # function foo() / async function foo()
        (r"(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)", "function"),
        # const foo = () => / const foo = async () =>
        (r"(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|\w+)\s*=>", "function"),
        # class Foo
        (r"class\s+(\w+)", "class"),
        # export default function
        (r"export\s+default\s+function\s+(\w+)\s*\(([^)]*)\)", "function"),
        # export function foo
        (r"export\s+(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)", "function"),
    ]

    for i, line in enumerate(lines):
        for pattern, chunk_type in patterns:
            match = re.search(pattern, line)
            if not match:
                continue

            name = match.group(1)
            params_str = match.group(2) if len(match.groups()) > 1 else ""
            params = [p.strip() for p in params_str.split(",") if p.strip()]

            # Grab up to 40 lines from match point
            end_line = min(i + 40, len(lines))
            raw_code = "\n".join(lines[i:end_line])

            chunks.append({
                "chunk_type": chunk_type,
                "name": name,
                "parameters": params,
                "docstring": "",
                "raw_code": raw_code[:2000],
                "start_line": i + 1,
                "end_line": end_line,
                "language": "javascript",
                "file_path": file_path,
            })
            break

    return chunks if chunks else _fallback_chunk(content, file_path, "javascript")


# ── Fallback ──────────────────────────────────────────────────────────────────

def _fallback_chunk(content: str, file_path: str, language: str) -> List[Dict]:
    """Use whole file as one chunk if no patterns matched."""
    return [{
        "chunk_type": "file",
        "name": file_path.split("/")[-1],
        "parameters": [],
        "docstring": "",
        "raw_code": content[:2000],
        "start_line": 1,
        "end_line": content.count("\n") + 1,
        "language": language,
        "file_path": file_path,
    }]