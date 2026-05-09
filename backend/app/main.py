import json
from pathlib import Path
from datetime import datetime

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

PROJECTS_DIR = Path("/app/projects")
PROJECTS_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="GanttEditor API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _safe_path(filename: str) -> Path:
    """Return the project path, appending .gantt if needed. Prevents traversal."""
    if not filename.endswith(".gantt"):
        filename = filename + ".gantt"
    safe_name = Path(filename).name
    return PROJECTS_DIR / safe_name


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/projects")
def list_projects():
    files = []
    for f in PROJECTS_DIR.glob("*.gantt"):
        stat = f.stat()
        files.append({
            "filename": f.name,
            "size": stat.st_size,
            "modified": datetime.fromtimestamp(stat.st_mtime).isoformat(),
        })
    files.sort(key=lambda x: x["modified"], reverse=True)
    return files


@app.get("/api/projects/{filename}")
def get_project(filename: str):
    path = _safe_path(filename)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return JSONResponse(content=data)
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="File is corrupted")


@app.post("/api/projects/{filename}")
async def save_project(filename: str, request: Request):
    path = _safe_path(filename)
    try:
        body = await request.body()
        data = json.loads(body)
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        return {"saved": True, "filename": path.name}
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON body")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/api/projects/{filename}")
def delete_project(filename: str):
    path = _safe_path(filename)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Project not found")
    path.unlink()
    return {"deleted": True, "filename": path.name}


# Serve the compiled React frontend (only present in the production Docker image)
_static_dir = Path(__file__).parent / "static"
if _static_dir.exists():
    app.mount("/", StaticFiles(directory=str(_static_dir), html=True), name="spa")
