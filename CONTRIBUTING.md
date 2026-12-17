# Contributing to Money Bot

Product changes belong in `MONEY_BOT/android` and `MONEY_BOT/backend/moneybot`.
See [feature ownership](docs/BRANCH_TASKS.md) and the
[frontend/backend boundary](docs/FRONTEND_BACKEND_BOUNDARY.md) before changing
shared interfaces.

1. Fetch the current branches. Continue on the existing feature branch or
   create a branch from `staging` for a new feature.
2. Keep changes focused, update relevant documentation, and verify them with
   temporary test data.
3. Open feature PRs against `staging`. Obtain independent review and verify the
   merge candidate against current staging.
4. Prepare a release PR from `staging` to `main` and get maintainer approval.
   Preserve shared branches and use normal merges to integrate their changes.

## Verification

Install the backend dependencies for Python 3.12 and set up JDK 17 and Android
SDK Platform 35 with Build Tools 34.0.0. See the
[installation guide](MONEY_BOT/README.md) for the SDK setup. On Linux or macOS,
run the following from the repository root with the project's Python
environment active.

```sh
export ANDROID_HOME=/path/to/android-sdk
export ANDROID_SDK_ROOT="$ANDROID_HOME"
python MONEY_BOT/scripts/verify.py --out /tmp/moneybot-verification
```

The verifier checks the backend, strict evaluation, and Android integration,
build, and lint. It records the revision, environment, and results in
`verification.json`. Use a clean checkout of the candidate and store evidence
outside the repository. GitHub Actions runs the same verifier. Report blocked
checks and preserve the expected results in held-out evaluation data.

For a focused backend check, run `python -m pytest -q` in `MONEY_BOT/backend`.
Keep credentials, runtime databases, and private inputs out of Git.
