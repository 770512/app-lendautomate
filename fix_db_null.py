#!/usr/bin/env python3
"""Replace getDb() with requireDb() in files that have TS18047 'db' is possibly null errors."""
import re
import subprocess

# Get the list of files with 'db' is possibly null errors
result = subprocess.run(
    ["grep", "-l", "'db' is possibly", "/tmp/tsc_errors2.txt"],
    capture_output=True, text=True
)

# Parse the affected files from the error output
affected_files = set()
with open("/tmp/tsc_errors2.txt") as f:
    for line in f:
        if "'db' is possibly" in line:
            filepath = line.split("(")[0].strip()
            affected_files.add(filepath)

# Also handle 'dbConn' and 'db2' and 'db3'
db_variant_files = set()
with open("/tmp/tsc_errors2.txt") as f:
    for line in f:
        if "'dbConn' is possibly" in line or "'db2' is possibly" in line or "'db3' is possibly" in line:
            filepath = line.split("(")[0].strip()
            db_variant_files.add(filepath)

print(f"Found {len(affected_files)} files with 'db' possibly null")
print(f"Found {len(db_variant_files)} files with db variant possibly null")

fixed = 0
for filepath in sorted(affected_files):
    try:
        with open(filepath, "r") as f:
            content = f.read()
        
        original = content
        
        # Replace `const db = await getDb()` with `const db = await requireDb()`
        # But only if there's no null check after it
        content = re.sub(
            r'const db = await getDb\(\)',
            'const db = await requireDb()',
            content
        )
        
        # Also replace the import if needed
        if 'requireDb' in content and 'import' in content:
            # Check if getDb is imported from "./db" or "../db" etc
            if 'requireDb' not in content.split('import')[0] if 'import' in content else True:
                # Add requireDb to existing getDb import
                content = re.sub(
                    r'import\s*\{\s*getDb\s*\}',
                    'import { getDb, requireDb }',
                    content
                )
                # Handle case where getDb is among other imports
                content = re.sub(
                    r'import\s*\{([^}]*)\bgetDb\b([^}]*)\}',
                    lambda m: m.group(0).replace('getDb', 'getDb, requireDb') if 'requireDb' not in m.group(0) else m.group(0),
                    content
                )
        
        # If getDb is no longer used (all replaced with requireDb), keep the import anyway
        # Some files might use getDb in other ways
        
        if content != original:
            with open(filepath, "w") as f:
                f.write(content)
            fixed += 1
            print(f"  Fixed: {filepath}")
    except Exception as e:
        print(f"  Error in {filepath}: {e}")

# Handle db variant files - add non-null assertions
for filepath in sorted(db_variant_files):
    try:
        with open(filepath, "r") as f:
            content = f.read()
        
        original = content
        
        # Replace `const dbConn = await getDb()` with `const dbConn = await requireDb()`
        content = re.sub(
            r'const (dbConn|db2|db3) = await getDb\(\)',
            r'const \1 = await requireDb()',
            content
        )
        
        # Add requireDb to imports
        if 'requireDb' in content:
            content = re.sub(
                r'import\s*\{([^}]*)\bgetDb\b([^}]*)\}',
                lambda m: m.group(0).replace('getDb', 'getDb, requireDb') if 'requireDb' not in m.group(0) else m.group(0),
                content
            )
        
        if content != original:
            with open(filepath, "w") as f:
                f.write(content)
            fixed += 1
            print(f"  Fixed (variant): {filepath}")
    except Exception as e:
        print(f"  Error in {filepath}: {e}")

print(f"\nTotal files fixed: {fixed}")
