#!/usr/bin/env python3
"""Deploy BazarMap BD to Vercel production via the Muse Vercel connector.

Reads DATABASE_URL and ADMIN_KEY from ../.env (never prints them), creates the
Vercel project with env vars if needed, uploads source files inline, creates a
production deployment and polls until READY/ERROR. Prints only the live URL.
"""
import json, os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERCEL = "/opt/hatch/bin/vercel"
SKIP_DIRS = {"node_modules", ".next", ".git", "scripts"}
SKIP_FILES = {".env", "package-lock.json", "tsconfig.tsbuildinfo", "README.md", "render.yaml", ".gitignore"}

def env():
    out = {}
    for line in open(os.path.join(ROOT, ".env")):
        if "=" in line and not line.startswith("#"):
            k, v = line.strip().split("=", 1)
            out[k] = v
    return out

def call(name, args):
    r = subprocess.run([VERCEL, "call-tool", "--name", name, "--arguments-json", json.dumps(args)],
                       capture_output=True, text=True)
    try:
        d = json.loads(r.stdout)
    except Exception:
        print("unparseable response", r.stdout[:500], r.stderr[:500]); sys.exit(1)
    if d.get("isError"):
        err = (d.get("structuredContent") or {}).get("error", {})
        print("ERROR", name, err.get("code"), err.get("message", "")[:300])
        return None
    # unwrap MCP text content
    for c in d.get("content", []):
        if c.get("type") == "text":
            try:
                return json.loads(c["text"]).get("result")
            except Exception:
                return c["text"]
    return d

def source_files():
    files = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if fn in SKIP_FILES or fn.startswith(".env.") and fn != ".env.example":
                continue
            path = os.path.join(dirpath, fn)
            rel = os.path.relpath(path, ROOT)
            with open(path, encoding="utf-8") as f:
                files.append({"file": rel, "data": f.read(), "encoding": "utf-8"})
    return files

def main():
    e = env()
    assert e.get("DATABASE_URL") and e.get("ADMIN_KEY"), "missing env vars in .env"
    # 1. create project (ignore 'already exists' style errors, deployment still works by name)
    proj = call("create_project", {"requestBody": {
        "name": "bazarmap-bd", "framework": "nextjs",
        "environmentVariables": [
            {"key": "DATABASE_URL", "value": e["DATABASE_URL"], "target": ["production", "preview"], "type": "encrypted"},
            {"key": "ADMIN_KEY", "value": e["ADMIN_KEY"], "target": ["production", "preview"], "type": "encrypted"},
        ],
    }})
    print("project:", (proj or {}).get("id", "exists-or-created"))
    # 2. production deployment with inline source files
    files = source_files()
    print(f"uploading {len(files)} files")
    dep = call("create_deployment", {"requestBody": {
        "name": "bazarmap-bd", "target": "production", "files": files,
        "projectSettings": {"framework": "nextjs", "buildCommand": "next build", "installCommand": "npm install"},
    }})
    if not dep:
        sys.exit(2)
    dep_id = dep.get("id") or dep.get("uid")
    url = dep.get("url")
    print("deployment:", dep_id, url)
    # 3. poll
    for _ in range(60):
        time.sleep(10)
        d = call("get_deployment", {"idOrUrl": dep_id})
        if not d:
            continue
        state = d.get("readyState") or d.get("status")
        print("state:", state)
        if state == "READY":
            print("LIVE https://" + (d.get("url") or url))
            aliases = d.get("alias") or []
            for a in aliases:
                print("ALIAS https://" + a)
            return
        if state in ("ERROR", "CANCELED"):
            print("deployment failed"); sys.exit(3)
    print("timed out polling; check deployment", dep_id)

if __name__ == "__main__":
    main()
