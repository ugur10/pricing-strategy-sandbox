"""Bundle a rendered studio and its Go calculator into a single offline page."""

import argparse
import base64
import gzip
import hashlib
import subprocess
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


LOADING = """<section id="studio-loading" role="status" aria-live="polite">
  <p>Starting the calculator on this device…</p>
  <noscript>Enable JavaScript to run this calculator.</noscript>
</section>"""

LOADING_CSS = """
body[data-starting] > :not(#studio-loading) { display:none !important }
#studio-loading {
  position:fixed; inset:0; z-index:9999; display:grid; align-content:center;
  justify-items:center; padding:2rem; text-align:center; background:#faf9f5;
  color:#282924; font:1.1rem/1.5 system-ui,sans-serif;
}
#studio-loading[hidden] { display:none }
#studio-loading p { max-width:42ch; color:inherit; font:inherit; }
"""

# go.run() registers studio immediately, then waits for the program to exit.
# Awaiting it before calling the UI would leave the loading screen up forever.
BOOT = """
(() => {
  "use strict";
  const status = document.getElementById("studio-loading");
  const fail = error => {
    console.error(JSON.stringify({version:"1.4.0",operation:"start",code:"CALCULATOR_UNAVAILABLE"}));
    document.body.setAttribute("data-starting", "");
    status.hidden = false;
    status.setAttribute("role", "alert");
    status.querySelector("p").textContent =
      "The calculator could not start. Use a current browser with JavaScript and WebAssembly enabled, then reload this page.";
  };
  async function start() {
    __RUNTIME__
    const data = document.getElementById("studio-program");
    const bytes = Uint8Array.from(atob(data.textContent.trim()), c => c.charCodeAt(0));
    data.remove();
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const go = new Go();
    const { instance } = await WebAssembly.instantiate(
      await new Response(stream).arrayBuffer(), go.importObject
    );
    go.run(instance).then(() => fail(new Error("Calculator stopped")), fail);
    if (!globalThis.studio) throw new Error("The calculator did not register");
    document.body.removeAttribute("data-starting");
    status.hidden = true;
    await runUI();
  }
  async function runUI() {
    __APP__
  }
  start().catch(fail);
})();
"""


def inline(text, element):
    """Keep raw-text elements intact if source strings include closing tags."""
    return re.sub(r"</(?=" + element + r"\b)", r"<\\/", text, flags=re.I)


def replace_one(page, pattern, replacement):
    page, found = re.subn(pattern, replacement, page, flags=re.I)
    if found != 1:
        raise ValueError(f"Expected one match for {pattern!r}, found {found}")
    return page


def build(source, wasm, runtime, output):
    page = source.read_text(encoding="utf-8")
    css = Path("type.css").read_text(encoding="utf-8") + Path("style.css").read_text(encoding="utf-8")
    app = Path("analysis.js").read_text(encoding="utf-8") + "\n" + Path("app.js").read_text(encoding="utf-8")
    go_js = runtime.read_text(encoding="utf-8")
    program = wasm.read_bytes()
    if program[:8] != b"\x00asm\x01\x00\x00\x00":
        raise ValueError("Expected a WebAssembly module")
    encoded = base64.b64encode(gzip.compress(program, compresslevel=9, mtime=0)).decode()
    code = inline(BOOT.replace("__RUNTIME__", go_js).replace("__APP__", app), "script")
    digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
    policy = (
        "default-src 'none'; base-uri 'none'; form-action 'none'; "
        f"script-src 'sha256-{digest}' 'wasm-unsafe-eval'; "
        "style-src 'unsafe-inline'; img-src data: blob:; font-src data:"
    )
    page = replace_one(
        page, r"<head\b[^>]*>",
        lambda m: m[0] + f'<meta http-equiv="Content-Security-Policy" content="{policy}">',
    )
    page = replace_one(
        page, r"""<link\b[^>]*\bhref\s*=\s*["']/style\.css["'][^>]*>""",
        lambda _: "<style>" + inline(css, "style") + LOADING_CSS + "</style>",
    )
    for name in ("app",):
        tag = rf"""<script\b[^>]*\bsrc\s*=\s*["']/{name}\.js["'][^>]*>\s*</script\s*>"""
        page = replace_one(page, tag, "")
    page = replace_one(
        page, r"<body\b([^>]*)>",
        lambda m: f'<body{m[1]} data-starting>' + LOADING,
    )
    payload = (
        f'<script id="studio-program" type="application/octet-stream">{encoded}</script>'
        f'<script>{code}</script>'
    )
    page = replace_one(page, r"</body\s*>", lambda _: payload + "</body>")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(page.encode("utf-8"))
    # Include license notices for the Go runtime and linked modules.
    root = Path(subprocess.check_output(["go", "env", "GOROOT"], text=True).strip())
    licenses = [(root / "LICENSE").read_text()]
    modules = subprocess.check_output(
        ["go","list","-m","-f","{{if not .Main}}{{.Path}}|{{.Dir}}{{end}}","all"],
        text=True).splitlines()
    for entry in modules:
        module, _, directory = entry.partition("|")
        if not directory:
            continue
        files = sorted(Path(directory).glob("LICENSE*"))
        for item in files:
            if item.is_file():
                licenses.append(module+"\n"+item.read_text(errors="replace"))
    with ZipFile(output.with_suffix(".zip"), "w") as archive:
        archive.writestr(ZipInfo("NOTICES.txt"), "\n\n".join(licenses), ZIP_DEFLATED, 9)
        archive.writestr(ZipInfo(output.name), page.encode("utf-8"), ZIP_DEFLATED, 9)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("source", "wasm", "runtime", "output"):
        parser.add_argument(argument, type=Path)
    args = parser.parse_args()
    build(args.source, args.wasm, args.runtime, args.output)
