#!/usr/bin/env python3
"""Fix TS7006 'Parameter X implicitly has an any type' by adding `: any` annotations."""
import re
import sys

# Parse errors from tsc output
errors = {}  # {filepath: [(line, col, param_name), ...]}
with open("/tmp/tsc_errors3.txt") as f:
    for line in f:
        m = re.match(r"^(.+?)\((\d+),(\d+)\): error TS7006: Parameter '(\w+)' implicitly has an 'any' type\.", line)
        if m:
            filepath, lineno, col, param = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4)
            errors.setdefault(filepath, []).append((lineno, col, param))

print(f"Found {sum(len(v) for v in errors.values())} TS7006 errors in {len(errors)} files")

fixed_total = 0
for filepath, errs in sorted(errors.items()):
    try:
        with open(filepath, "r") as f:
            lines = f.readlines()
        
        modified = False
        # Process errors in reverse order (bottom to top) to avoid line offset issues
        for lineno, col, param in sorted(errs, reverse=True):
            idx = lineno - 1
            if idx >= len(lines):
                continue
            line = lines[idx]
            
            # Find the parameter at the given column (1-indexed)
            col_idx = col - 1
            
            # Check if the parameter at this position already has a type annotation
            # Look for the pattern: param followed by optional ? then : or , or ) or =
            # We need to add `: any` after the parameter name
            
            # Find the exact parameter occurrence near the column
            # The parameter name starts at col_idx
            param_end = col_idx + len(param)
            if param_end <= len(line):
                after = line[param_end:]
                # Check what follows the parameter
                # If it's already typed (: something), skip
                stripped_after = after.lstrip()
                if stripped_after.startswith(':'):
                    continue  # Already has type annotation
                if stripped_after.startswith('?'):
                    # Optional parameter - check after the ?
                    rest = stripped_after[1:].lstrip()
                    if rest.startswith(':'):
                        continue  # Already has type annotation like param?: Type
                    # Add type after ?
                    # Replace param? with param?: any
                    line = line[:param_end] + after.replace('?', '?: any', 1)
                else:
                    # Add `: any` after the parameter name
                    line = line[:param_end] + ': any' + line[param_end:]
                
                lines[idx] = line
                modified = True
        
        if modified:
            with open(filepath, "w") as f:
                f.writelines(lines)
            count = len(errs)
            fixed_total += count
            print(f"  Fixed {count} in {filepath}")
    except Exception as e:
        print(f"  Error in {filepath}: {e}")

print(f"\nTotal fixes applied: {fixed_total}")
