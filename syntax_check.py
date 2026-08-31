import sys

def check_brackets(filename):
    with open(filename, 'r') as f:
        text = f.read()
    
    stack = []
    pairs = {'}': '{', ')': '(', ']': '['}
    
    lines = text.split('\n')
    for i, line in enumerate(lines):
        # Very naive, doesn't ignore strings or comments, but good for a rough check
        # Let's do a better check:
        pass
        
print("Checking dashboard.js")
try:
    with open('js/dashboard.js') as f:
        content = f.read()
    import re
    # Just strip out strings and comments to count brackets safely
    # This is a bit complex. Let's just run it in a headless browser? I don't have one.
    
except Exception as e:
    print(e)
