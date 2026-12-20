# Ponytail (YAGNI) & Token-Efficiency Rules

## Decision Ladder (Before Writing Any Code)
1. **Does this need to exist at all?** If no, skip it. Core scope (01–06) before stretch.
2. **Already in the codebase?** Reuse existing helpers, components, and middleware.
3. **Does the stdlib cover it?** Prefer native JS/Node APIs over custom utilities.
4. **Does a native platform feature cover it?** Prefer HTML/CSS/browser APIs before extra libraries.
5. **Does an installed dependency cover it?** Do not add new npm packages without asking.
6. **Can it be written clearly in one line?** Keep it minimal.
7. **Only then:** Write the minimum clean code needed.

*Never cut corners on security (auth/RBAC/validation), integer-paise money math, data integrity, or WCAG 2.2 accessibility.*

## Token-Efficient Workflow
- Search with `rg -n` (or `graphify` if installed) before reading files.
- Read only the relevant line range (`StartLine`–`EndLine`); never scan `node_modules/` or `.next/`.
- Use concise terminal flags (`git diff --stat`, `npx jest --onlyFailures`).
- Keep diffs and explanations short; never paste entire unchanged files back into chat.

