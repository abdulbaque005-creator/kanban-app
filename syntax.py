with open('js/app.js') as f:
    s = f.read()

print("app.js - { count:", s.count("{"))
print("app.js - } count:", s.count("}"))
print("app.js - ( count:", s.count("("))
print("app.js - ) count:", s.count(")"))
