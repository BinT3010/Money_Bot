# Repository instructions

- Use `MONEY_BOT/android` and `MONEY_BOT/backend/moneybot` for product changes. `FE`, `CHAT`, and `Reminder` are reference implementations.
- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for staging, verification, and release approval. Preserve existing branches and teammates' changes.
- Keep money as integer VND, dates as `yyyy-MM-dd`, months as `yyyy-MM`, and the business timezone as `Asia/Ho_Chi_Minh`. Preserve the six category codes.
- Require confirmation before saving chat or OCR transactions. Preserve account isolation, transaction atomicity, idempotency, and pending requests across upgrades.
- Use isolated test data. Keep secrets, runtime databases, and private inputs out of Git. Preserve held-out evaluation data and report checks that were run.
- Coordinate breaking API, storage, dependency, and architecture changes with the team.
