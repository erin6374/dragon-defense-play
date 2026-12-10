"""Serve the integration snapshot on an isolated loopback port with telemetry."""
import argparse
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlencode
import webbrowser

ROOT = Path(__file__).resolve().parents[1]


def create_server(port=0, root=ROOT, log_path=None):
    spec = spec_from_file_location("dd_preview_server", ROOT / "tools" / "windows-preview-server.py")
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.PreviewServer(("127.0.0.1", port), root=root, log_path=log_path)


def main():
    from runtime_package import verify_runtime

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--verify-only", action="store_true", help="Check an extracted archive without starting the server")
    parser.add_argument("--park13", action="store_true", help="Enable the experimental Park-to-13th expansion")
    parser.add_argument("--preview13", action="store_true", help="Launch the Preview 13 C02 combined build")
    parser.add_argument("--combined-c02", action="store_true", help="Enable expanded architecture and PERF01 in C02")
    parser.add_argument("--showcase-c02", action="store_true", help="Enable the private consolidated C02 showcase candidate")
    parser.add_argument("--r02-off", action="store_true", help="Diagnostic rollback to original architecture groups")
    args = parser.parse_args()
    try:
        manifest = verify_runtime(ROOT)
        if args.verify_only and manifest is None:
            raise ValueError("Run this check from an extracted Dragon Defense package")
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"Dragon Defense could not verify this installation.\nFolder: {ROOT}\n{error}\n"
                      "Extract the complete inner Dragon-Defense ZIP to a new folder and run the launcher there.\n")
    if manifest is not None:
        print(f"Verified {len(manifest['files'])} package files ({manifest['commit']}) in {ROOT}", flush=True)
    if args.verify_only:
        return
    with create_server(args.port) as server:
        default_game = not (args.preview13 or args.park13 or args.combined_c02 or args.showcase_c02)
        options = {"c02": 1, "a04Family": 0 if args.r02_off else 1}
        if default_game or args.park13:
            options["park13"] = 1
        if default_game or args.combined_c02 or args.showcase_c02:
            options.update(archExp=1, perf01=1)
        if default_game or args.showcase_c02:
            options["showcase"] = 1
        url = f"http://127.0.0.1:{server.server_port}/?{urlencode(options)}"
        print(f"Dragon Defense — Integration Preview\n{url}\nPerformance CSV: {server.log_path}\nKeep this window open while playing.", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
