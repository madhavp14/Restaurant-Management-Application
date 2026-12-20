# GIT_WORKFLOW.md — Simple 3-Branch Collaboration Guide

> **Team Size:** 5 Collaborators (2 Frontend, 3 Backend)  
> **Branches:** `main`, `frontend`, `backend`  
> **Rule:** **Never push directly to `main`.** Frontend pushes to `frontend`; Backend pushes to `backend`; both merge into `main` via Pull Request.

---

## 1. Branch Architecture

```text
main       (Protected — Demo / Production-ready code only)
 ├── backend   (Madhav P, Ramnath Bhat, Sandeep Raichur -> edits backend/ only)
 └── frontend  (Kavya K, Fajar Aziz -> edits frontend/ only)
```

---

## 2. Daily Workflow (Simple & Fast)

### Step 1: Clone & Switch to Your Track Branch
```bash
git clone <YOUR_GITHUB_REPO_URL>
cd "Restaurant Management Application"

# Backend team:
git checkout backend

# Frontend team:
git checkout frontend
```

### Step 2: Pull Before You Start (Every Session)
```bash
git pull origin backend    # or: git pull origin frontend
```

### Step 3: Commit Your Changes
Use clear commit messages:
- `feat(menu): add availability toggle`
- `fix(bills): enforce split total reconciliation`
- `docs: update API_DOCS.md`

```bash
git add .
git commit -m "feat(scope): short description"
```

### Step 4: Pull Again, Then Push
Because multiple teammates share `backend` (or `frontend`), **always pull before pushing**:
```bash
git pull --rebase origin backend   # or: frontend
git push origin backend            # or: frontend
```

### Step 5: Merge into `main`
Once `backend` and `frontend` are tested and ready:
1. Open a Pull Request: `backend` -> `main` (reviewed by Madhav P).
2. Open a Pull Request: `frontend` -> `main` (reviewed by Kavya K / Fajar Aziz).
3. Run end-to-end acceptance tests on `main` before deploying.

---

## 3. Conflict Prevention Rules

1. **Strict Folder & File Ownership:**
   - **Frontend team** only edits `frontend/`.
   - **Backend team** only edits `backend/`.
   - Within `backend/` and `frontend/`, each member only edits their assigned route/controller/page files (see `PROJECT_PLAN.md`).
2. **Never Commit Secrets:** `.gitignore` must exclude `.env`, `node_modules/`, `.next/`, and build artifacts.
3. **Pull Before Every Push:** Running `git pull --rebase` before `git push` keeps history clean and prevents accidental overwrites.
