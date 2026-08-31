import re
import os

with open('/Users/abdulbaque/Documents/Anti-gravity projects/beautiful-timetable/script.js', 'r') as f:
    js = f.read()

# Replace CATEGORIES and schedule with window variables
js = re.sub(r'const CATEGORIES = \{[\s\S]*?\};', 'const CATEGORIES = window.TIMETABLE_CATEGORIES;', js)
js = re.sub(r'const schedule = \{[\s\S]*?\};', 'const schedule = window.TIMETABLE_SCHEDULE;', js)

with open('/Users/abdulbaque/Documents/Anti-gravity projects/my-daily-life/js/timetable-view.js', 'w') as f:
    f.write(js)
