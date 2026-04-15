#!/usr/bin/env python3
"""Fix broken arrow function parameter annotations where `param: any =>` should be `(param: any) =>`."""
import re
import os

# Find all .ts and .tsx files
for root, dirs, files in os.walk("/home/ubuntu/mortgage-automator"):
    # Skip node_modules and .git
    dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', 'dist', 'build')]
    for fname in files:
        if not (fname.endswith('.ts') or fname.endswith('.tsx')):
            continue
        filepath = os.path.join(root, fname)
        try:
            with open(filepath, 'r') as f:
                content = f.read()
            
            original = content
            
            # Fix pattern: identifier: any => (without parentheses)
            # This happens when the script added `: any` to an arrow function parameter
            # that wasn't wrapped in parentheses: .map(c => ...) became .map(c: any => ...)
            # Should be: .map((c: any) => ...)
            content = re.sub(
                r'(?<=[(\s,])(\w+): any\s*=>',
                r'(\1: any) =>',
                content
            )
            
            # Also fix the case where it's at the start of a line or after a dot
            content = re.sub(
                r'\.(\w+)\((\w+): any\s*=>',
                r'.\1((\2: any) =>',
                content
            )
            
            if content != original:
                with open(filepath, 'w') as f:
                    f.write(content)
                print(f"Fixed arrow params in {filepath}")
        except Exception as e:
            pass

print("Done fixing arrow function parameters")
