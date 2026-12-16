"""Export only public game assets, with account requests disabled on static hosts."""
from pathlib import Path
from shutil import copyfile
import sys

from webapp import ARENA_FILES, ROOT, SHARED_FILES


def export_guest(destination):
    arena = destination / "arena"
    arena.mkdir(parents=True, exist_ok=False)
    for name in SHARED_FILES:
        copyfile(ROOT / "lab" / name, destination / name)
    for name in ARENA_FILES:
        copyfile(ROOT / "arena" / name, arena / name)
    page = (ROOT / "arena/index.html").read_text(encoding="utf-8")
    page = page.replace('<html lang="en">', '<html lang="en" data-guest>')
    page = page.replace('<p class="series">Magic Hand</p>',
                        '<p class="series"><a href="../" style="color:inherit">Magic Hand</a> · Guest demo</p>')
    page = page.replace('<p id="camera-status"', '<p>Guest runs are not saved. '
                        '<a style="color:#edc27c" href="../#history">Get the account build</a></p>'
                        '<p id="camera-status"')
    links = """      <nav aria-label="Project links" style="display:flex;flex-wrap:wrap;gap:.5rem 1rem;margin-top:1rem;font-size:.875rem;color:#edc27c">
        <a href="../" style="color:inherit">Portfolio</a>
        <a href="../../" style="color:inherit">Creative research</a>
        <a href="https://timothyson39-wq.github.io/career-research/" style="color:inherit">Career research</a>
      </nav>
"""
    page = page.replace('    </section>', links + '    </section>', 1)
    if 'data-guest' not in page or '../#history' not in page or links not in page:
        raise ValueError("Check the current arena entry markup before exporting")
    (arena / "index.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    export_guest(Path(sys.argv[1]))
