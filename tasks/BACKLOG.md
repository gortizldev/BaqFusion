# Backlog
| ID | Prioridad | Agente | Tarea | Dependencias |
|---|---|---|---|---|
| DATA-001 | P0 | Intelligence | Auditar sample y diccionario | Ninguna |
| ARCH-001 | P0 | Ambos | Acordar contratos API y schemas | DATA-001, DATA-002 |
| DATA-002 | P0 | Intelligence | Limpiar e integrar datos | DATA-001 |
| UI-001 | P0 | Fullstack | Shell responsive y diseño UX | Ninguna |
| API-001 | P0 | Fullstack | API y autorización por rol | ARCH-001 |
| RISK-001 | P0 | Intelligence | Riesgo explicable y ranking | DATA-002, ARCH-001 |
| UI-002 | P0 | Fullstack | Mapa, filtros, ranking y ficha | API-001, RISK-001 |
| PLAN-001 | P0 | Intelligence | Plan por zona y cobertura | RISK-001 |
| SIM-001 | P0 | Intelligence | Simulación y metas | PLAN-001 |
| UI-003 | P0 | Fullstack | Plan, indicadores y simulador | SIM-001 |
| QA-001 | P0 | Ambos | Integración, privacidad y exportaciones | UI-003 |
| OPT-001 | P1 | Intelligence | Optimización presupuestaria | SIM-001 |
| RAIN-001 | P1 | Intelligence | Replay lluvia y alertas | DATA-002 |
| UI-004 | P1 | Fullstack | Interfaces bonus y fichas | OPT-001, RAIN-001 |
| ML-001 | P2 | Intelligence | Comparar RF y MLP | DATA-002 |
| DOC-001 | P0 | Ambos | Entrega local, integración y pitch | QA-001 |

DATA-001 y DATA-002 están integradas en develop mediante PR #2. ARCH-001 está en revisión conjunta.
