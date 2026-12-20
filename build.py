"""Build the single-file app. Run: python3 build.py
Outputs index.html (the app) and test.html (offline test mode with a fake in-memory database)."""
import os
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, 'src')
css = open(os.path.join(src, 'style.css')).read()
js = '\n'.join(open(os.path.join(src, f)).read() for f in ['core.js', 'theme.js', 'games1.js', 'games2.js', 'games3.js', 'moves.gen.js', 'bots.js', 'extras.js'])
t = open(os.path.join(src, 'template.html')).read().replace('/*CSS*/', css).replace('/*JS*/', js)
open(os.path.join(here, 'index.html'), 'w').write(t.replace('<!--MOCK-->', ''))
open(os.path.join(here, 'test.html'), 'w').write(t.replace('<!--MOCK-->', '<script>window.FG_MOCK=true</script>').replace('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>', ''))
print('built index.html', len(t), 'bytes')
