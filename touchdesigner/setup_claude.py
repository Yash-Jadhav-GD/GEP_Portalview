# Run this script once inside TouchDesigner to install the Anthropic SDK.
# Paste into a Text DAT and execute via Script DAT, or run in the Textport.
#
# Steps:
#   1. Open TouchDesigner's Textport (Alt+T or Dialogs > Textport)
#   2. Type: run('path/to/setup_claude.py') or paste and execute this block directly

import subprocess
import sys

def install_anthropic():
    print(f"Python: {sys.executable}")
    print(f"Version: {sys.version}")
    print("Installing anthropic SDK into TouchDesigner's Python...")

    result = subprocess.run(
        [sys.executable, "-m", "pip", "install", "--upgrade", "anthropic"],
        capture_output=True,
        text=True,
    )

    if result.returncode == 0:
        print("anthropic installed successfully.")
        print(result.stdout)
    else:
        print("Installation failed:")
        print(result.stderr)
        print("\nTry running this command manually in a terminal:")
        print(f'  "{sys.executable}" -m pip install anthropic')

    # Verify
    try:
        import anthropic
        print(f"Verified: anthropic {anthropic.__version__} is importable.")
    except ImportError:
        print("Warning: anthropic is not yet importable. A TouchDesigner restart may be needed.")

install_anthropic()
