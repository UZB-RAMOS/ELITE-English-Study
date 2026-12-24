"""blender -b -P scripts/blender/run.py -- <module> [name …]: renders the pictures of one module, all of them without a name."""

import importlib
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
module, *names = sys.argv[sys.argv.index("--") + 1 :]
jobs = importlib.import_module(module).JOBS
for name in names or jobs:
    start = time.time()
    jobs[name]()
    print(f"  {time.time() - start:.1f} s", flush=True)
