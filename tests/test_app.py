import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from app import add

def test_add():
    assert add(1, 2) == 3
