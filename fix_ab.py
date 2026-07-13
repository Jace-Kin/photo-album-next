with open("components/header/ActionButtons.tsx", "r", encoding="utf-8") as f:
    lines = f.readlines()

# Fix line 114 (0-indexed: 113) - close the quote
lines[113] = '            title="筛选"\n'
# Remove duplicate line 116 (0-indexed: 115)
del lines[115]

with open("components/header/ActionButtons.tsx", "w", encoding="utf-8", newline="\n") as f:
    f.writelines(lines)
print("Fixed ActionButtons.tsx")
