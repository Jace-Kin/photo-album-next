import os

# Scan all ts/tsx files for remaining mojibake
for root, dirs, filenames in os.walk("."):
    if "node_modules" in root or ".next" in root:
        continue
    for fn in filenames:
        if fn.endswith((".tsx", ".ts")):
            fp = os.path.join(root, fn)
            try:
                with open(fp, "rb") as f:
                    raw = f.read()
                text = raw.decode("utf-8")
                lines = text.split("\n")
                for i, line in enumerate(lines):
                    # Check for patterns that look like GBK mojibake
                    # These are chars in range U+0080-U+00FF mixed with Chinese
                    has_mojibake = False
                    for ch in line:
                        cp = ord(ch)
                        if 0x80 <= cp <= 0xFF:
                            has_mojibake = True
                            break
                        # Check for CJK Extension B/C chars that shouldn't be there
                        if 0x20000 <= cp <= 0x2FFFF:
                            has_mojibake = True
                            break
                    
                    if has_mojibake:
                        print(f"{fp}:{i+1}: {line[:100]}")
            except:
                pass
print("Scan complete")
