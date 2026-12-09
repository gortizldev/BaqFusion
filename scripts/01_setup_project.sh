
#!/usr/bin/env bash

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

echo "====================================="
echo " BAQ FUSION 2.0 - Project Setup"
echo "====================================="

# Motor de inteligencia territorial

mkdir -p intelligence/{data_processing,geospatial,risk_engine}
mkdir -p intelligence/{simulation,optimization,monitoring,tests}

# Machine Learning
mkdir -p ml/{notebooks,pipelines,models,evaluation}

# Backend
mkdir -p backend/app/{api,core,schemas,services,repositories}
mkdir -p backend/tests

# Frontend
mkdir -p frontend

# Datos
mkdir -p data/{raw,processed,reports}

# Contratos compartidos
mkdir -p contracts/examples

# Documentación
mkdir -p docs/{requirements,architecture,decisions,reference}

# Configuración de agentes
mkdir -p .agents/profiles
mkdir -p .agents/skills

# Gestión de tareas
mkdir -p tasks/{pending,in-progress,review,completed}

# Automatización
mkdir -p scripts

# Pruebas de integración
mkdir -p tests/integration

# Configuración GitHub

# Archivos principales
touch README.md
touch AGENTS.md
touch .env.example

# Documentación
touch docs/PROJECT.md
touch docs/REQUIREMENTS.md
touch docs/ARCHITECTURE.md
touch docs/DATA_DICTIONARY.md
touch docs/RISK_MODEL.md
touch docs/DECISIONS.md
touch docs/PROGRESS.md

# Contratos y tareas
touch contracts/openapi.yaml
touch tasks/BACKLOG.md
touch tasks/TEMPLATE.md

# Paquetes Python
touch intelligence/__init__.py
touch backend/app/__init__.py

for dir in intelligence/* backend/app/*; do
    if [ -d "$dir" ]; then
        touch "$dir/__init__.py"
    fi
done

# Mantener carpetas vacías en Git
find intelligence ml backend frontend data contracts \
docs .agents tasks tests .github \
-type d -empty -exec touch {}/.gitkeep \;

echo ""
echo "Estructura creada correctamente."
