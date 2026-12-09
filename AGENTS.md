# BAQ Fusion — Agent Instructions

## Mission

Build a modular, scalable and explainable territorial risk prevention platform supporting floods, landslides and vegetation fires.

## Required context

Before implementing a task, read:

- README.md
- docs/PROJECT.md
- docs/REQUIREMENTS.md
- docs/ARCHITECTURE.md
- The assigned agent profile.
- The assigned task.

If documentation is missing or incomplete, report it instead of inventing requirements.

## Agent ownership

### BAQ Intelligence

Allowed primary directories:

- intelligence/
- ml/
- data/processed/
- data/reports/

Responsible for data processing, geospatial analysis, risk assessment, simulation, optimization and experimental machine learning.

### BAQ Full Stack

Allowed primary directories:

- backend/
- frontend/

Responsible for API development, frontend, maps, visualization, authentication, authorization and application integration.

### Shared directories

Changes to contracts/, shared documentation and integration tests must be coordinated between both developers.

## Architecture rules

- Use a modular monolith initially.
- Keep the intelligence engine independent of FastAPI.
- Implement threat-specific risk strategies.
- Prefer composition over unnecessary inheritance.
- Keep business logic separate from HTTP handlers.
- Use typed and versioned data contracts.
- Avoid premature microservices.
- Keep configuration separate from business logic.
- Make risk weights and thresholds configurable.
- Design modules to support additional threats.
- Do not introduce infrastructure without a justified requirement.

## Data rules

- Never modify original datasets.
- Never fabricate columns, records or metrics.
- Validate primary and foreign keys.
- Validate geographic coordinate systems.
- Aggregate households before joining property records.
- Document missing values and uncertainty.
- Never confuse hazard with risk.
- Treat all sample data as synthetic.
- Document external data sources.

## Machine learning rules

- Establish a baseline.
- Prevent data leakage.
- Use reproducible experiments.
- Report actual evaluation metrics.
- Do not claim predictive accuracy without evidence.
- Keep experimental models independent of the mandatory risk engine.

## Simulation rules

- Document intervention assumptions.
- Recalculate risk consistently.
- Do not present hypothetical intervention effects as validated engineering results.
- Avoid duplicate beneficiaries.
- Validate budget and compatibility constraints.

## Privacy and security

- Never expose household-level data in public endpoints.
- Enforce authorization on the backend.
- Never commit secrets or credentials.
- Never use real personal data or phone numbers.
- External messaging integrations are deferred.

## Development workflow

1. Read the assigned task and relevant documentation.
2. Inspect existing code.
3. Present a concise implementation plan.
4. Implement only the assigned scope.
5. Run relevant tests.
6. Report results and blockers.
7. Commit changes to the assigned branch when authorized.

Do not merge into main automatically.

## Token efficiency

- Avoid scanning unrelated directories.
- Do not repeatedly read unchanged documentation.
- Keep explanations concise.
- Avoid unnecessary dependencies and refactoring.
- Do not spawn additional agents without authorization.
- Prefer targeted tests before full test suites.
- Stop when acceptance criteria are satisfied.

## Completion report

Every completed task must report:

- Implemented functionality.
- Modified files.
- Tests executed.
- Test results.
- Assumptions.
- Remaining issues.
- Integration requirements.

