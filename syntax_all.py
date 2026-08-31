import os, glob

for file in glob.glob('js/*.js'):
    with open(file) as f:
        s = f.read()
    print(f"\n--- {file} ---")
    print("{ count:", s.count("{"), "} count:", s.count("}"))
    print("( count:", s.count("("), ") count:", s.count(")"))
    if s.count("{") != s.count("}") or s.count("(") != s.count(")"):
        print("MISMATCH DETECTED!")
